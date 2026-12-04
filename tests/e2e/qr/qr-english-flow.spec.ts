import { test, expect } from '../fixtures/base'
import {
  wipeTestRestaurant,
  TEST_RESTAURANT_SLUG,
  TEST_RESTAURANT_TABLE_QR_TOKEN,
} from '../fixtures/test-restaurant'

// APP-11: a guest who picks EN on the QR menu must stay in English through checkout,
// pay and the order status page. Before the fix the checkout gateway redirected with
// next/navigation's redirect() to an unprefixed /r/.../pay URL, and because the proxy
// runs next-intl with localeDetection: false, an unprefixed URL is always Dutch.
//
// The fixture restaurant has no working Mollie connection, so pay-at-table is the only
// mode and the checkout skips the chooser (the exact path that lost the locale).

test.describe('QR ordering keeps the chosen language', () => {
  test.afterEach(async () => {
    await wipeTestRestaurant()
  })

  test('EN chosen on the menu stays EN through checkout, pay and order status', async ({ page }) => {
    await page.goto(`/r/${TEST_RESTAURANT_SLUG}/qr/${TEST_RESTAURANT_TABLE_QR_TOKEN}/menu`)
    await expect(page.getByRole('heading', { name: 'Hoofdgerechten' })).toBeVisible()

    // The guest switches language with the consumer toggle on the menu page.
    await page.getByRole('button', { name: 'EN', exact: true }).first().click()
    await page.waitForURL(/\/en\/r\//)
    await expect(page.getByRole('button', { name: 'Add', exact: true }).first()).toBeVisible()

    await page.getByRole('button', { name: 'Add', exact: true }).first().click()

    await page.getByRole('button', { name: /View order/ }).click()
    await page.getByRole('button', { name: 'Continue to checkout' }).click()

    // Checkout → pay (server redirect). Must keep the /en prefix and render English.
    await expect(page).toHaveURL(/\/en\/r\/[^/]+\/qr\/[^/]+\/pay\?mode=pay_at_table$/, { timeout: 60_000 })
    await expect(page.getByRole('heading', { name: 'Pay at the table' })).toBeVisible()
    await expect(page.getByText('Betalen aan tafel')).toHaveCount(0)

    await page.getByRole('button', { name: 'Place order' }).click()

    // Order status page (the same URL Mollie returns to for pay-now orders).
    await page.waitForURL(/\/en\/r\/[^/]+\/qr\/order\//)
    await expect(page.getByText('Need help? Ask a staff member.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to the restaurant' })).toHaveAttribute('href', /^\/en\/r\//)
  })

  test('without a choice the flow stays Dutch (default)', async ({ page }) => {
    await page.goto(`/r/${TEST_RESTAURANT_SLUG}/qr/${TEST_RESTAURANT_TABLE_QR_TOKEN}/checkout`)
    await expect(page).toHaveURL(/^[^?]*\/r\/[^/]+\/qr\/[^/]+\/pay\?mode=pay_at_table$/, { timeout: 60_000 })
    expect(new URL(page.url()).pathname.startsWith('/en/')).toBe(false)
    await expect(page.getByRole('heading', { name: 'Betalen aan tafel' })).toBeVisible()
  })
})
