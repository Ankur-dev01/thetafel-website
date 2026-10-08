// ADMIN-1 U1: who can open /admin.
//   not signed in / normal owner → the same default 404 as any unknown URL (nothing reveals /admin)
//   admin without aal2           → /admin/mfa (enrol with a QR code, or verify)
//   admin with aal2              → the panel
import { test, expect } from '../fixtures/base'
import { signInAsTestOwner } from '../fixtures/dashboard-auth'
import { createTempAdmin, deleteTempAdmin, loginAs, totpCode, type TempAdmin } from '../fixtures/admin-fixtures'
import type { Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })

const ADMIN_PATHS = ['/admin', '/admin/mfa', '/admin/audit', '/admin/restaurants/00000000-0000-0000-0000-000000000000']

test.describe('admin gate: strangers get a plain 404', () => {
  const title = (html: string) => /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? ''
  const robots = (html: string) => [...html.matchAll(/<meta name="robots" content="([^"]*)"/g)].map((m) => m[1])
  const CHROME = /Audit log|Two-factor|authenticator|admin-home|admin-email/i

  test('signed out: every admin URL looks exactly like an unknown page', async ({ request }) => {
    const unknown = await request.get('/definitely-not-a-page-xyz', { maxRedirects: 0 })
    expect(unknown.status()).toBe(404)
    const unknownBody = await unknown.text()
    expect(unknownBody).toContain('This page could not be found')

    for (const path of ADMIN_PATHS) {
      const res = await request.get(path, { maxRedirects: 0 })
      expect(res.status(), path).toBe(404)
      const body = await res.text()
      expect(body, path).toContain('This page could not be found')
      // same title and same robots tags as any other 404: nothing admin-specific in the head
      expect(title(body), path).toBe(title(unknownBody))
      expect(robots(body), path).toEqual(robots(unknownBody))
      // no admin chrome leaks into the 404
      expect(body, path).not.toMatch(CHROME)
    }
  })

  test('a normal restaurant owner gets the same 404, pages and API alike', async ({ page }) => {
    await signInAsTestOwner(page)
    const unknownBody = await (await page.request.get('/definitely-not-a-page-xyz', { maxRedirects: 0 })).text()
    for (const path of ADMIN_PATHS) {
      const res = await page.request.get(path, { maxRedirects: 0 })
      expect(res.status(), path).toBe(404)
      const body = await res.text()
      expect(body, path).toContain('This page could not be found')
      expect(title(body), path).toBe(title(unknownBody))
      expect(robots(body), path).toEqual(robots(unknownBody))
      expect(body, path).not.toMatch(CHROME)
    }
    const api = await page.request.get('/api/admin/session')
    expect(api.status()).toBe(404)
  })

  test('/admin is kept out of search engines', async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text()
    expect(robots).toContain('Disallow: /admin')
    const sitemap = await (await request.get('/sitemap.xml')).text()
    expect(sitemap).not.toMatch(/\/admin/)
  })
})

test.describe('admin gate: two-factor login', () => {
  let admin: TempAdmin
  let secret = ''

  test.beforeAll(async () => {
    admin = await createTempAdmin()
  })
  test.afterAll(async () => {
    if (admin) await deleteTempAdmin(admin.id)
  })

  async function submitCode(page: Page, secretKey: string, preferOffsets: number[]) {
    // GoTrue accepts the current window ±1; try the preferred window first, then the others.
    for (const offset of [...preferOffsets, 0, 1, -1]) {
      await page.getByTestId('mfa-code').fill(totpCode(secretKey, offset))
      await page.getByTestId('mfa-verify').click()
      try {
        await page.waitForURL((u) => u.pathname === '/admin', { timeout: 8_000 })
        return
      } catch {
        // wrong window or reused code: try the next one
      }
    }
    throw new Error('no TOTP window was accepted')
  }

  test('admin without a second factor is sent to /admin/mfa, enrols, and then reaches the panel', async ({ page }) => {
    test.setTimeout(180_000)
    await loginAs(page, admin.email, admin.password)

    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/mfa$/)
    await expect(page.getByTestId('mfa-start')).toBeVisible()

    // aal1 is not enough for any admin page or API
    const apiAal1 = await page.request.get('/api/admin/session')
    expect(apiAal1.status()).toBe(403)
    expect((await apiAal1.json()).error).toBe('mfa_required')

    await page.getByTestId('mfa-start').click()
    await expect(page.getByTestId('mfa-qr')).toBeVisible({ timeout: 30_000 })
    secret = (await page.getByTestId('mfa-secret').textContent())!.trim()
    expect(secret).toMatch(/^[A-Z2-7]{16,}$/)

    await submitCode(page, secret, [0])
    await expect(page.getByTestId('admin-home')).toBeVisible()
    await expect(page.getByTestId('admin-email')).toHaveText(admin.email)
    const apiAal2 = await page.request.get('/api/admin/session')
    expect(apiAal2.status()).toBe(200)
    expect((await apiAal2.json()).email).toBe(admin.email)
    // already aal2: /admin/mfa has nothing left to do
    await page.goto('/admin/mfa')
    await expect(page).toHaveURL(/\/admin$/)
  })

  test('an enrolled admin signing in again is challenged, rejects a wrong code, accepts the right one', async ({ page }) => {
    test.setTimeout(180_000)
    expect(secret).not.toBe('')
    await loginAs(page, admin.email, admin.password)

    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/mfa$/)
    await expect(page.getByTestId('mfa-start')).toHaveCount(0) // already enrolled: challenge, no QR
    await expect(page.getByTestId('mfa-code')).toBeVisible()

    await page.getByTestId('mfa-code').fill('000000')
    await page.getByTestId('mfa-verify').click()
    await expect(page.getByTestId('mfa-error')).toBeVisible({ timeout: 15_000 })
    await expect(page).toHaveURL(/\/admin\/mfa$/)

    await submitCode(page, secret, [1])
    await expect(page.getByTestId('admin-home')).toBeVisible()
  })

  test('a user who is NOT in platform_admins stays at 404 even with a verified authenticator', async ({ page }) => {
    // The admin's own session, but with the platform_admins row removed: the gate re-checks every request.
    await loginAs(page, admin.email, admin.password)
    await page.goto('/admin')
    await submitCode(page, secret, [1, 0])
    await expect(page.getByTestId('admin-home')).toBeVisible()

    const { adminClient } = await import('../fixtures/test-restaurant')
    await adminClient().from('platform_admins').delete().eq('user_id', admin.id)
    try {
      const res = await page.request.get('/admin', { maxRedirects: 0 })
      expect(res.status()).toBe(404)
    } finally {
      await adminClient().from('platform_admins').insert({ user_id: admin.id, note: 'e2e temp admin' })
    }
  })
})
