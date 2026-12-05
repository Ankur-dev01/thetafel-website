import type { Page } from '@playwright/test'
import { adminClient, TEST_RESTAURANT_OWNER_ID } from './test-restaurant'

/**
 * The e2e owner fixture has no password of its own (it was created via the Auth
 * admin API). Credentials come from the environment — never from source:
 *
 *   E2E_DASHBOARD_EMAIL     login email of the `_e2e_test_restaurant` owner
 *   E2E_DASHBOARD_PASSWORD  the password to (re)stamp on that user
 *
 * Put both in .env.local (gitignored; playwright.config.ts loads it). A run
 * signs in with that password, stamps it via the admin client only if the
 * sign-in fails, and drives the app's own
 * /api/auth/login route from the page's request context so the resulting
 * session cookies land in the same browser context as `page`.
 */
function readE2eCredentials(): { email: string; password: string } {
  const email = process.env.E2E_DASHBOARD_EMAIL
  const password = process.env.E2E_DASHBOARD_PASSWORD
  const missing = [
    !email && 'E2E_DASHBOARD_EMAIL',
    !password && 'E2E_DASHBOARD_PASSWORD',
  ].filter(Boolean)
  if (!email || !password) {
    throw new Error(
      `[signInAsTestOwner] missing env var(s): ${missing.join(', ')}. ` +
        'Add them to .env.local (see tests/e2e/README.md).',
    )
  }
  return { email, password }
}

export async function signInAsTestOwner(page: Page): Promise<void> {
  const { email, password } = readE2eCredentials()

  // Try the known password first. Stamping a password through the admin API ends
  // every open session of this account, so doing it on each test signs out anyone
  // using the test restaurant's dashboard in a browser at the same time.
  let res = await page.request.post('/api/auth/login', { data: { email, password } })
  if (!res.ok()) {
    const admin = adminClient()
    const { error } = await admin.auth.admin.updateUserById(TEST_RESTAURANT_OWNER_ID, {
      password,
    })
    if (error) {
      throw new Error(`[signInAsTestOwner] failed to set test owner password: ${error.message}`)
    }
    res = await page.request.post('/api/auth/login', { data: { email, password } })
  }
  if (!res.ok()) {
    throw new Error(`[signInAsTestOwner] login failed: ${res.status()} ${await res.text()}`)
  }
}
