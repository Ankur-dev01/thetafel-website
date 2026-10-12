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

// ── a throwaway restaurant with its own owner (never a real one) ─────────────

export type TempRestaurant = {
  id: string
  slug: string
  name: string
  city: string | null
  owner: { id: string; email: string }
  cleanup: () => Promise<void>
}

/**
 * A complete throwaway restaurant: auth user (owner, `@e2e.thetafel.invalid`, so every email to it is
 * stubbed), restaurant row, owner staff row (with a language), a pending review task, a trialing
 * subscription and optionally a signed contract. cleanup() removes all of it, in FK-safe order.
 */
export async function createTempRestaurant(opts: {
  status: 'pending_review' | 'onboarding' | 'live'
  step?: number
  language?: 'nl' | 'en'
  withContract?: boolean
  name?: string
  /** null = no city at all (a missing-data case). */
  city?: string | null
  /** Only the restaurant row and the owner staff row: no review task, subscription or contract. */
  minimal?: boolean
  /** Delete the owner's profiles row (some real owners have none): the auth account is all that is left. */
  noProfile?: boolean
  /** Soft-deleted: restaurants.deleted_at is set. */
  deleted?: boolean
}): Promise<TempRestaurant> {
  const db = adminClient()
  const stamp = `${Date.now()}-${randomUUID().slice(0, 5)}`
  const email = `e2e-owner-${stamp}@e2e.thetafel.invalid`
  const { data: created, error: userErr } = await db.auth.admin.createUser({
    email,
    password: `Aa1!${randomBytes(12).toString('base64url')}`,
    email_confirm: true,
  })
  if (userErr || !created.user) throw new Error(`temp owner create failed: ${userErr?.message}`)
  const ownerId = created.user.id

  const name = opts.name ?? 'E2E Approve Temp'
  const city = opts.city === null ? null : (opts.city ?? 'Testdam')
  const slug = `draft-e2e${randomBytes(6).toString('hex')}`
  const now = new Date().toISOString()

  const must = (label: string, error: { message: string } | null) => {
    if (error) throw new Error(`temp restaurant ${label} failed: ${error.message}`)
  }

  const { data: restaurant, error: rErr } = await db
    .from('restaurants')
    .insert({
      user_id: ownerId,
      status: opts.status,
      name,
      display_name: name,
      slug,
      legal_address_city: city,
      current_onboarding_step: opts.step ?? (opts.status === 'onboarding' ? 5 : 15),
      contact_email: email,
      submitted_at: opts.status === 'pending_review' ? now : null,
      ...(opts.deleted ? { deleted_at: now } : {}),
    })
    .select('id')
    .single()
  if (rErr || !restaurant) throw new Error(`temp restaurant insert failed: ${rErr?.message}`)
  const id = restaurant.id as string

  const tempRestaurant: TempRestaurant = {
    id,
    slug,
    name,
    city,
    owner: { id: ownerId, email },
    async cleanup() {
      for (const table of [
        'consumer_audit_logs',
        'dashboard_audit_logs',
        'admin_audit_logs',
        'contracts',
        'subscriptions',
        'review_tasks',
        'restaurant_staff',
        'restaurant_slug_history',
      ]) {
        await db.from(table).delete().eq('restaurant_id', id)
      }
      await db.from('restaurants').delete().eq('id', id)
      const { error } = await db.auth.admin.deleteUser(ownerId)
      if (error) console.error('[admin-fixtures] temp owner delete failed', error.message)
    },
  }

  try {
    must('staff', (await db.from('restaurant_staff').insert({ restaurant_id: id, user_id: ownerId, role: 'owner', display_name: 'E2E Temp Owner', language: opts.language ?? 'nl' })).error)
    if (opts.noProfile) must('profile delete', (await db.from('profiles').delete().eq('id', ownerId)).error)
    if (opts.minimal) return tempRestaurant
    must('review task', (await db.from('review_tasks').insert({ restaurant_id: id, status: 'pending' })).error)
    must(
      'subscription',
      (
        await db.from('subscriptions').insert({
          restaurant_id: id,
          tier: 'premium',
          status: 'trialing',
          trial_started_at: now,
          trial_ends_at: new Date(Date.now() + 84 * 86_400_000).toISOString(),
          monthly_amount_cents: 9700,
        })
      ).error,
    )
    if (opts.withContract) {
      must('contract', (await db.from('contracts').insert({
          restaurant_id: id,
          version: '1.0',
          signed_at: now,
          signed_name: 'E2E Temp Owner',
          signed_ip: '127.0.0.1',
          signed_user_agent: 'e2e',
          signature_image_path: 'e2e/none.png',
          locale_signed: 'nl',
          document_hash: 'e2e',
          authority_confirmed: true,
          terms_version_accepted: '1.0',
          dpa_version_accepted: '1.0',
        })).error)
    }
  } catch (err) {
    await tempRestaurant.cleanup()
    throw err
  }
  return tempRestaurant
}
