// U7 (LAUNCH-1): Plausible custom events. A spy replaces window.plausible, so this
// checks what the pages fire, not what Plausible receives. Props must be slug and
// order_type only, and a refresh must not fire the same event again.
import { test, expect } from '../fixtures/base'
import type { Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import {
  adminClient,
  wipeTestRestaurant,
  TEST_RESTAURANT_ID,
  TEST_RESTAURANT_SLUG,
  TEST_RESTAURANT_TABLE_QR_TOKEN,
} from '../fixtures/test-restaurant'
import { seedOrders, cleanupSeededOrderGuests } from '../fixtures/seed-orders'
import { enableDepositRule } from '../fixtures/deposit-fixtures'
import { walkToReviewNl } from '../fixtures/booking-wizard'

type Call = { name: string; props?: Record<string, string> }

async function spy(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __calls: unknown[]; plausible: (n: string, o?: unknown) => void }
    w.__calls = []
    w.plausible = (name, opts) => {
      w.__calls.push({ name, ...(opts as object) })
    }
  })
}
const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __calls: Call[] }).__calls)

test.describe.configure({ mode: 'serial' })

test.describe('analytics events', () => {
  test.afterEach(async () => {
    await wipeTestRestaurant()
  })

  test('qr_scanned fires once per table token, slug + order_type only', async ({ page }) => {
    await spy(page)
    const url = `/r/${TEST_RESTAURANT_SLUG}/qr/${TEST_RESTAURANT_TABLE_QR_TOKEN}/menu`
    await page.goto(url)
    await expect.poll(() => calls(page)).toEqual([
      { name: 'qr_scanned', props: { slug: TEST_RESTAURANT_SLUG, order_type: 'qr' } },
    ])
    await page.reload()
    await page.waitForTimeout(1000)
    expect(await calls(page)).toEqual([])
  })

  test('order_paid fires only for paid orders (takeaway + qr), once', async ({ page }) => {
    await wipeTestRestaurant()
    const seeded = await seedOrders({
      restaurantId: TEST_RESTAURANT_ID,
      orders: [
        { orderType: 'takeaway', status: 'confirmed', totalCents: 2500 },
        { orderType: 'qr', status: 'confirmed', totalCents: 1800 },
        { orderType: 'qr', status: 'pending', totalCents: 900, paymentStatus: 'pending' },
      ],
    })
    const admin = adminClient()
    const { error: mlErr } = await admin.from('magic_links').insert(
      seeded.orderIds.map((orderId, i) => ({
        token_hash: createHash('sha256').update(seeded.tokens[i]).digest('hex'),
        purpose: 'view_order',
        order_id: orderId,
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
        consume_count: 0,
      })),
    )
    if (mlErr) throw new Error(`magic_links seed failed: ${mlErr.message}`)
    try {
      await spy(page)
      await page.goto(`/r/${TEST_RESTAURANT_SLUG}/order/confirmed/${seeded.tokens[0]}`)
      await expect.poll(() => calls(page)).toEqual([
        { name: 'order_paid', props: { slug: TEST_RESTAURANT_SLUG, order_type: 'takeaway' } },
      ])
      await page.reload()
      await page.waitForTimeout(1000)
      expect(await calls(page)).toEqual([])

      await page.goto(`/r/${TEST_RESTAURANT_SLUG}/qr/order/${seeded.tokens[1]}`)
      await expect.poll(() => calls(page)).toEqual([
        { name: 'order_paid', props: { slug: TEST_RESTAURANT_SLUG, order_type: 'qr' } },
      ])

      await page.goto(`/r/${TEST_RESTAURANT_SLUG}/qr/order/${seeded.tokens[2]}`)
      await page.waitForTimeout(1500)
      expect(await calls(page)).toEqual([])
    } finally {
      await admin.from('magic_links').delete().in('order_id', seeded.orderIds)
      await cleanupSeededOrderGuests(seeded.guestIds)
    }
  })

  test('booking_created fires once on the confirmation page', async ({ page }) => {
    test.setTimeout(240_000)
    await wipeTestRestaurant()
    const restore = await enableDepositRule({ amountCentsPerGuest: 1000, threshold: 2 })
    try {
      await spy(page)
      await walkToReviewNl(page, { partySize: 2, email: `e2e-analytics-${Date.now()}@e2e.thetafel.invalid` })
      await page.locator('[data-testid="r6-pay-ideal"]').click()
      await page.waitForURL(/\/book\/confirmed\?ref=/, { timeout: 60_000 })
      await expect.poll(async () => (await calls(page)).filter((c) => c.name === 'booking_created')).toEqual([
        { name: 'booking_created', props: { slug: TEST_RESTAURANT_SLUG } },
      ])
      await page.reload()
      await page.waitForTimeout(1000)
      expect((await calls(page)).filter((c) => c.name === 'booking_created')).toEqual([])
    } finally {
      await restore()
    }
  })
})
