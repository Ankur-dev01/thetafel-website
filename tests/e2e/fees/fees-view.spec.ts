import { mkdirSync } from 'node:fs'
import { test, expect } from '../fixtures/base'
import { playwrightBaseUrl } from '../fixtures/baseUrl'
import { adminClient, wipeTestRestaurant, TEST_RESTAURANT_ID } from '../fixtures/test-restaurant'
import { signInAsTestOwner } from '../fixtures/dashboard-auth'
import { ensureRoleAccounts, signInAs, TEST_ROLES } from '../fixtures/role-accounts'
import { seedOrders, cleanupSeededOrderGuests } from '../fixtures/seed-orders'
import { openAdminSession } from '../fixtures/admin-fixtures'
import { addMonths, amsterdamMonthOf } from '../../../lib/fees/summary'
import { strFromU8, unzipSync } from 'fflate'

// FEE-1 U3: the owner-only "Transactiekosten" section, the Excel export and the admin fee card.
// Ledger rows are seeded directly (no Mollie involved).

const SHOTS = 'test-results/fee1'
mkdirSync(SHOTS, { recursive: true })

const db = adminClient()
let guestIds: string[] = []

test.describe('transaction fees view', () => {
  test.describe.configure({ mode: 'serial' })

  test.beforeAll(async ({ playwright }) => {
    test.setTimeout(360_000)
    const seeded = await seedOrders({
      restaurantId: TEST_RESTAURANT_ID,
      orders: [
        { orderType: 'takeaway', status: 'completed', totalCents: 4000, paymentStatus: 'paid' },
        { orderType: 'takeaway', status: 'refunded', totalCents: 3700, paymentStatus: 'refunded' },
      ],
    })
    guestIds = seeded.guestIds
    const now = new Date().toISOString()
    const intents = await db.from('orders').select('id, payment_intent_id').in('id', seeded.orderIds)
    const byOrder = new Map((intents.data ?? []).map((o) => [o.id as string, o.payment_intent_id as string | null]))
    // Order 1: collected 2.00. Order 2: collected 1.85 then credited back in full.
    const rows = [
      { oi: 0, base: 4000, fee: 200, status: 'collected', reversed: 0 },
      { oi: 1, base: 3700, fee: 185, status: 'owed_to_restaurant', reversed: 185 },
    ]
    for (const r of rows) {
      const orderId = seeded.orderIds[r.oi]
      let intentId = byOrder.get(orderId) ?? null
      if (!intentId) {
        // refunded seed has no intent (paymentStatus != 'paid'): create a refunded one for the FK
        const { data: i } = await db
          .from('payment_intents')
          .insert({
            restaurant_id: TEST_RESTAURANT_ID, purpose: 'takeaway_order', amount_cents: r.base, currency: 'EUR',
            status: 'refunded', provider: 'mollie', provider_payment_id: `tr_e2estub_ok_${crypto.randomUUID()}`,
          })
          .select('id')
          .single()
        intentId = i!.id as string
      }
      const { error } = await db.from('platform_fees').insert({
        restaurant_id: TEST_RESTAURANT_ID,
        payment_intent_id: intentId,
        order_id: orderId,
        base_cents: r.base,
        fee_cents: r.fee,
        vat_cents: 0,
        total_fee_cents: r.fee,
        status: r.status,
        reversed_cents: r.reversed,
        collected_at: now,
        reversed_at: r.reversed ? now : null,
      })
      if (error) throw new Error(`ledger seed failed: ${error.message}`)
    }
    const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
    try {
      await ensureRoleAccounts(ctx)
    } finally {
      await ctx.dispose()
    }
  })

  test.afterAll(async () => {
    test.setTimeout(360_000)
    await db.from('platform_fees').delete().eq('restaurant_id', TEST_RESTAURANT_ID)
    await wipeTestRestaurant()
    await cleanupSeededOrderGuests(guestIds)
  })

  test('owner sees rows and totals for the month', async ({ page }) => {
    await signInAsTestOwner(page)
    await page.goto('/dashboard/settings/billing')
    const card = page.getByTestId('billing-fees-card')
    await expect(card).toBeVisible()
    await expect(card.getByRole('heading', { name: 'Transactiekosten' })).toBeVisible()
    await expect(card.getByTestId('fees-row')).toHaveCount(2)
    await expect(card.locator('[data-status="collected"]')).toHaveCount(1)
    await expect(card.locator('[data-status="owed_to_restaurant"]')).toHaveCount(1)
    await expect(card.getByTestId('fees-total-collected')).toContainText('3,85')
    await expect(card.getByTestId('fees-total-reversed')).toContainText('1,85')
    await expect(card.getByTestId('fees-total-net')).toContainText('2,00')
    await card.scrollIntoViewIfNeeded()
    await card.screenshot({ path: `${SHOTS}/billing-fees-section.png` })
  })

  test('an empty month shows the empty state (nl and en)', async ({ page }) => {
    const empty = addMonths(amsterdamMonthOf(new Date()), -3)
    await signInAsTestOwner(page)
    await page.goto(`/dashboard/settings/billing?fees=${empty}`)
    await expect(page.getByTestId('fees-empty')).toHaveText('Nog geen transactiekosten deze maand.')
    await page.goto(`/en/dashboard/settings/billing?fees=${empty}`)
    await expect(page.getByTestId('fees-empty')).toHaveText('No transaction fees this month yet.')
  })

  test('Excel export: real columns, both rows, audited', async ({ page }) => {
    await signInAsTestOwner(page)
    const month = amsterdamMonthOf(new Date())
    const res = await page.request.get(`/api/dashboard/billing/fees/export?month=${month}&locale=nl`)
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('spreadsheetml')
    expect(res.headers()['content-disposition']).toContain('.xlsx')
    const files = unzipSync(new Uint8Array(await res.body()))
    const xml = strFromU8(files['xl/worksheets/sheet1.xml'])
    for (const h of ['Datum', 'Bestelling', 'Bestelbedrag', 'Kosten', 'Gecrediteerd', 'Status']) expect(xml).toContain(`>${h}<`)
    expect(xml).toContain('>Ingehouden<')
    expect(xml).toContain('>Gecrediteerd<')
    expect(xml).toContain('<v>40</v>')
    expect(xml).toContain('<v>1.85</v>')
    expect(xml).toContain('>Totaal<')
    const bad = await page.request.get('/api/dashboard/billing/fees/export?month=2026-13')
    expect(bad.status()).toBe(400)
  })

  for (const role of TEST_ROLES) {
    test(`${role} cannot see or export transaction fees`, async ({ page }) => {
      await signInAs(page, role)
      const api = await page.request.get(`/api/dashboard/billing/fees/export?month=${amsterdamMonthOf(new Date())}`)
      expect(api.status()).toBe(403)
      await page.goto('/dashboard/settings/billing')
      await expect(page).not.toHaveURL(/settings\/billing/)
      await expect(page.getByTestId('billing-fees-card')).toHaveCount(0)
    })
  }

  test('admin card shows this month and last month', async ({ browser }) => {
    test.setTimeout(240_000)
    const s: Awaited<ReturnType<typeof openAdminSession>> = await openAdminSession(browser)
    try {
      await s.page.goto(`/admin/restaurants/${TEST_RESTAURANT_ID}`)
      const card = s.page.getByTestId('card-fees')
      await expect(card).toBeVisible()
      await expect(card).toContainText('this month')
      await expect(card).toContainText('last month')
      await expect(card).toContainText('3,85')
      await card.scrollIntoViewIfNeeded()
      await card.screenshot({ path: `${SHOTS}/admin-fee-card.png` })
    } finally {
      await s.cleanup()
    }
  })
})

