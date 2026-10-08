// Fixtures for the /admin specs: a throwaway platform admin (real auth user + platform_admins row),
// a TOTP code generator (RFC 6238) so a spec can really complete the authenticator step, and
// cleanup. Everything created here is removed again by deleteTempAdmin().
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { adminClient } from './test-restaurant'

export type TempAdmin = { id: string; email: string; password: string }

export async function createTempAdmin(): Promise<TempAdmin> {
  const admin = adminClient()
  const email = `e2e-admin-${Date.now()}-${randomUUID().slice(0, 6)}@e2e.thetafel.invalid`
  const password = `Aa1!${randomBytes(12).toString('base64url')}`
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error || !data.user) throw new Error(`temp admin create failed: ${error?.message}`)
  const { error: insErr } = await admin.from('platform_admins').insert({ user_id: data.user.id, note: 'e2e temp admin' })
  if (insErr) throw new Error(`platform_admins insert failed: ${insErr.message}`)
  return { id: data.user.id, email, password }
}

/** Removes the admin's audit rows, the admin row and the auth user (factors go with the user). */
export async function deleteTempAdmin(id: string): Promise<void> {
  const admin = adminClient()
  await admin.from('admin_audit_logs').delete().eq('admin_user_id', id)
  await admin.from('platform_admins').delete().eq('user_id', id)
  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) console.error('[admin-fixtures] deleteUser failed', error.message)
}

export async function loginAs(page: Page, email: string, password: string): Promise<void> {
  const res = await page.request.post('/api/auth/login', { data: { email, password } })
  if (!res.ok()) throw new Error(`login failed for temp user: ${res.status()}`)
}

// ── TOTP (RFC 6238, SHA-1, 6 digits, 30 s) ───────────────────────────────────
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function base32Decode(input: string): Buffer {
  const clean = input.replace(/=+$/g, '').replace(/\s+/g, '').toUpperCase()
  let bits = ''
  for (const ch of clean) {
    const v = B32.indexOf(ch)
    if (v < 0) throw new Error('bad base32 secret')
    bits += v.toString(2).padStart(5, '0')
  }
  const bytes: number[] = []
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2))
  return Buffer.from(bytes)
}

/** `stepOffset` 0 = now, +1 = the next 30 s window, -1 = the previous one. */
export function totpCode(secret: string, stepOffset = 0, nowMs = Date.now()): string {
  const counter = Math.floor(nowMs / 30_000) + stepOffset
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(counter))
  const hmac = createHmac('sha1', base32Decode(secret)).update(buf).digest()
  const offset = hmac[hmac.length - 1] & 0xf
  const bin =
    ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3]
  return String(bin % 1_000_000).padStart(6, '0')
}

// ── a ready-to-use aal2 admin browser session ────────────────────────────────

/**
 * Creates a temp admin, signs in and completes the authenticator step through the real UI, and returns
 * a page that is aal2. `cleanup()` removes the admin (and all its audit rows). Used once per spec file.
 */
export async function openAdminSession(browser: import('@playwright/test').Browser) {
  const admin = await createTempAdmin()
  const { playwrightBaseUrl } = await import('./baseUrl')
  const context = await browser.newContext({ baseURL: playwrightBaseUrl(), locale: 'nl-NL', timezoneId: 'Europe/Amsterdam' })
  const page = await context.newPage()
  await loginAs(page, admin.email, admin.password)
  await page.goto('/admin')
  await page.waitForURL(/\/admin\/mfa$/)
  await page.getByTestId('mfa-start').click()
  await page.getByTestId('mfa-qr').waitFor({ timeout: 30_000 })
  const secret = ((await page.getByTestId('mfa-secret').textContent()) ?? '').trim()
  let done = false
  for (const offset of [0, 1, -1]) {
    await page.getByTestId('mfa-code').fill(totpCode(secret, offset))
    await page.getByTestId('mfa-verify').click()
    try {
      await page.waitForURL((u) => u.pathname === '/admin', { timeout: 8_000 })
      done = true
      break
    } catch {
      // try the next window
    }
  }
  if (!done) {
    await context.close()
    await deleteTempAdmin(admin.id)
    throw new Error('admin session: no TOTP window was accepted')
  }
  return {
    admin,
    page,
    context,
    secret,
    async cleanup() {
      await context.close()
      await deleteTempAdmin(admin.id)
    },
  }
}
