// ADMIN-1 U5: no hydration errors on the dashboard pages. Sentry showed "Hydration failed because the
// server rendered text didn't match the client" on /[locale]/dashboard/bookings: the date strip decided
// "today / tomorrow / yesterday" in the VIEWER's time zone while the server rendered in its own, so
// whenever the two disagreed about the date, the text differed. The pages are opened in browsers set to
// time zones far from Amsterdam and from the server, in both languages, and must log no hydration error.
import { test, expect } from '../fixtures/base'
import { playwrightBaseUrl } from '../fixtures/baseUrl'
import { signInAsTestOwner } from '../fixtures/dashboard-auth'
import type { ConsoleMessage, Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })

// UTC-11 is "yesterday" and UTC+14 is "tomorrow" for most of the day relative to Amsterdam; UTC is the server.
const ZONES = ['Pacific/Pago_Pago', 'Pacific/Kiritimati', 'UTC', 'Europe/Amsterdam'] as const
const PATHS = ['/dashboard/bookings', '/en/dashboard/bookings', '/dashboard', '/dashboard/orders']

const HYDRATION = /hydrat|server rendered (text|html)|did(n't| not) match|text content does not match/i

function watch(page: Page) {
  const problems: string[] = []
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error' && HYDRATION.test(m.text())) problems.push(m.text().slice(0, 300))
  })
  page.on('pageerror', (err) => {
    if (HYDRATION.test(err.message)) problems.push(err.message.slice(0, 300))
  })
  return problems
}

for (const timezoneId of ZONES) {
  test(`no hydration errors on bookings, today and orders (browser time zone ${timezoneId})`, async ({ browser }) => {
    test.setTimeout(240_000)
    const context = await browser.newContext({ baseURL: playwrightBaseUrl(), timezoneId, locale: 'nl-NL' })
    const page = await context.newPage()
    const problems = watch(page)
    try {
      await signInAsTestOwner(page)
      for (const path of PATHS) {
        await page.goto(path)
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(1500) // hydration happens right after load
        expect(problems, `${path} in ${timezoneId}`).toEqual([])
      }
    } finally {
      await context.close()
    }
  })
}

test('the bookings date strip says "vandaag" for Amsterdam today, whatever the browser time zone is', async ({ browser }) => {
  test.setTimeout(240_000)
  for (const timezoneId of ['Pacific/Pago_Pago', 'Pacific/Kiritimati']) {
    const context = await browser.newContext({ baseURL: playwrightBaseUrl(), timezoneId, locale: 'nl-NL' })
    const page = await context.newPage()
    try {
      await signInAsTestOwner(page)
      await page.goto('/dashboard/bookings')
      await page.waitForLoadState('networkidle')
      await expect(page.getByText('vandaag', { exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Vandaag' })).toHaveCount(0) // already on today
    } finally {
      await context.close()
    }
  }
})
