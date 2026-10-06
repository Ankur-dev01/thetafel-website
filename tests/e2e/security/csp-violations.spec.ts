import { test, expect } from '../fixtures/base'
import { mkdirSync, writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import {
  TEST_RESTAURANT_SLUG,
  TEST_RESTAURANT_TABLE_QR_TOKEN,
  wipeTestRestaurant,
} from '../fixtures/test-restaurant'
import { signInAsTestOwner } from '../fixtures/dashboard-auth'
import { enableDepositRule } from '../fixtures/deposit-fixtures'
import { walkToReviewNl } from '../fixtures/booking-wizard'

// LAUNCH-1 U2 — click through the main pages and collect every Content-Security-Policy
// violation the browser reports (works for both the Report-Only and the enforcing header:
// the browser fires `securitypolicyviolation` either way). The test fails on ANY violation,
// so it doubles as a regression guard for the policy in lib/security/headers.ts.

const OUT = 'test-results/launch1'
mkdirSync(OUT, { recursive: true })

type Violation = { page: string; directive: string; blocked: string; sample: string }
const violations: Violation[] = []

async function arm(page: Page) {
  await page.addInitScript(() => {
    ;(window as unknown as { __csp: unknown[] }).__csp = []
    window.addEventListener('securitypolicyviolation', (e) => {
      ;(window as unknown as { __csp: unknown[] }).__csp.push({
        directive: e.effectiveDirective,
        blocked: e.blockedURI,
        sample: (e.sample || '').slice(0, 80),
      })
    })
  })
}

async function collect(page: Page, label: string) {
  const found = (await page.evaluate(() => (window as unknown as { __csp?: Violation[] }).__csp ?? []).catch(() => [])) as Omit<Violation, 'page'>[]
  for (const v of found) violations.push({ page: label, ...v })
}

async function visit(page: Page, path: string, label = path) {
  await page.goto(path, { waitUntil: 'load' })
  await page.waitForTimeout(1500)
  await collect(page, label)
}

test.describe.configure({ mode: 'serial' })

test.describe('CSP violations', () => {
  test.afterAll(() => {
    writeFileSync(`${OUT}/csp-violations.json`, JSON.stringify(violations, null, 2))
  })

  test('public pages + consumer flows', async ({ page }) => {
    test.setTimeout(420_000)
    await arm(page)
    await wipeTestRestaurant()
    const restore = await enableDepositRule({ amountCentsPerGuest: 1000, threshold: 2 })
    try {
      await visit(page, '/', 'home')
      await visit(page, '/en', 'home-en')
      await visit(page, '/login', 'login')
      await visit(page, '/privacybeleid', 'privacy')
      await visit(page, `/r/${TEST_RESTAURANT_SLUG}/order`, 'takeaway')
      await visit(page, `/r/${TEST_RESTAURANT_SLUG}/qr/${TEST_RESTAURANT_TABLE_QR_TOKEN}/menu`, 'qr-menu')
      await visit(page, `/r/${TEST_RESTAURANT_SLUG}/book?embed=1`, 'book-embed')

      // booking flow up to the review step, then the (stubbed) payment hand-off + return page
      await walkToReviewNl(page, { partySize: 2, email: `e2e-csp-${Date.now()}@e2e.thetafel.invalid` })
      await page.waitForTimeout(1000)
      await collect(page, 'booking-review')
      // The Mollie stub is (deliberately) disabled in production builds, so a run against
      // `next start` sets CSP_SKIP_PAYMENT=1 and stops at the review step.
      if (!process.env.CSP_SKIP_PAYMENT) {
        await page.locator('[data-testid="r6-pay-ideal"]').click()
        await page.waitForURL(/\/book\/confirmed\?ref=/, { timeout: 60_000 })
        await page.waitForTimeout(1500)
        await collect(page, 'booking-confirmed')
      }
    } finally {
      await restore()
      await wipeTestRestaurant()
    }
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
  })

  test('dashboard pages', async ({ page }) => {
    test.setTimeout(300_000)
    await arm(page)
    await signInAsTestOwner(page)
    for (const path of [
      '/dashboard',
      '/dashboard/bookings',
      '/dashboard/orders',
      '/dashboard/menu',
      '/dashboard/settings',
      '/dashboard/settings/booking',
      '/dashboard/settings/floor',
      '/dashboard/share',
    ]) {
      await visit(page, path)
    }
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
  })
})
