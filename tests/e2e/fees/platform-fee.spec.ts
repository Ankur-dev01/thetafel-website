import type { APIRequestContext } from '@playwright/test'
import { test, expect } from '../fixtures/base'
import {
  adminClient,
  TEST_RESTAURANT_ID,
  TEST_RESTAURANT_SLUG,
  TEST_RESTAURANT_TABLE_ID,
} from '../fixtures/test-restaurant'
import { signInAsTestOwner } from '../fixtures/dashboard-auth'
import { E2E_STUB_ACCESS_TOKEN } from '@/lib/mollie/e2eStub'

// FEE-1: the 5% platform fee, end to end against the Mollie STUB (no real Mollie call).
// Orders are placed through the real public API; the webhook is posted the way Mollie does.

const COLS =
  'mollie_status, mollie_access_token, mollie_refresh_token, mollie_token_expires_at, mollie_organization_id, service_takeaway_enabled, takeaway_accepting_orders, qr_pay_now_enabled, qr_pay_at_table_enabled'
let restore: Record<string, unknown> | null = null
let insertedHoursId: string | null = null
let menuItemId = '' // Biefstuk, 18.50
const ITEM_PRICE = 1850

async function stubConnect() {
  const db = adminClient()
  const { data } = await db.from('restaurants').select(COLS).eq('id', TEST_RESTAURANT_ID).single()
  restore = data as Record<string, unknown>
  // A killed earlier run can leave the stub token behind; never "restore" to that. The fixture's real state is unconnected.
  if (restore.mollie_access_token === E2E_STUB_ACCESS_TOKEN) {
    restore = {
      ...restore,
      mollie_status: 'not_started',
      mollie_access_token: null,
      mollie_refresh_token: null,
      mollie_token_expires_at: null,
      mollie_organization_id: null,
    }
  }
  await db
    .from('restaurants')
    .update({
      mollie_status: 'verified',
      mollie_access_token: E2E_STUB_ACCESS_TOKEN,
      mollie_refresh_token: 'e2e_stub_refresh',
      mollie_token_expires_at: new Date(Date.now() + 365 * 86_400_000).toISOString(),
      mollie_organization_id: 'org_e2e_stub',
      service_takeaway_enabled: true,
      takeaway_accepting_orders: true,
      qr_pay_now_enabled: true,
      qr_pay_at_table_enabled: true,
    })
    .eq('id', TEST_RESTAURANT_ID)

  const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', weekday: 'short' }).format(new Date())
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(weekday) + 1
  const { data: hrs } = await db
    .from('availability')
    .insert({
      restaurant_id: TEST_RESTAURANT_ID,
      day_of_week: dow,
      service_scope: 'all',
      open_time: '00:00:00',
      close_time: '23:59:00',
      closes_next_day: false,
      is_active: true,
    })
    .select('id')
    .single()
  insertedHoursId = (hrs?.id as string) ?? null

  const { data: item } = await db
    .from('menu_items')
    .select('id')
    .eq('restaurant_id', TEST_RESTAURANT_ID)
    .eq('price_cents', ITEM_PRICE)
    .limit(1)
    .single()
  menuItemId = item!.id as string
}

async function stubDisconnect() {
  const db = adminClient()
  if (insertedHoursId) await db.from('availability').delete().eq('id', insertedHoursId)
  insertedHoursId = null
  // Targeted cleanup (the full wipe anonymises every leftover guest and takes minutes).
  const { data: orders } = await db.from('orders').select('id').eq('restaurant_id', TEST_RESTAURANT_ID)
  const orderIds = (orders ?? []).map((o) => o.id as string)
  if (orderIds.length > 0) await db.from('order_items').delete().in('order_id', orderIds)
  await db.from('orders').delete().eq('restaurant_id', TEST_RESTAURANT_ID)
  await db.from('tabs').delete().eq('restaurant_id', TEST_RESTAURANT_ID)
  await db.from('platform_fees').delete().eq('restaurant_id', TEST_RESTAURANT_ID)
  await db.from('payment_intents').delete().eq('restaurant_id', TEST_RESTAURANT_ID)
  await db.from('magic_links').delete().eq('restaurant_id', TEST_RESTAURANT_ID)
  if (restore) await db.from('restaurants').update(restore).eq('id', TEST_RESTAURANT_ID)
  restore = null
}

async function ledgerFor(orderId: string) {
  const { data } = await adminClient().from('platform_fees').select('*').eq('order_id', orderId)
  return data ?? []
}

async function placeTakeaway(request: APIRequestContext, qty: number, paymentMethod: 'ideal' | 'card' = 'ideal') {
  const res = await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/takeaway-order`, {
    data: {
      slug: TEST_RESTAURANT_SLUG,
      locale: 'nl',
      pickupInstant: new Date(Date.now() + 75 * 60_000).toISOString(),
      lines: [{ menuItemId, quantity: qty }],
      guestName: 'E2E Fee',
      guestPhone: '+31612345678',
      guestEmail: `e2e-fee-${crypto.randomUUID()}@e2e.thetafel.invalid`,
      paymentMethod,
      idempotencyKey: crypto.randomUUID(),
      turnstileToken: 'dev-bypass-token',
    },
  })
  return { res, body: await res.json() }
}

async function placeQr(request: APIRequestContext, payMode: 'pay_now' | 'pay_at_table') {
  const res = await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/order`, {
    data: {
      slug: TEST_RESTAURANT_SLUG,
      tableId: TEST_RESTAURANT_TABLE_ID,
      payMode,
      locale: 'nl',
      lines: [{ menuItemId, quantity: 2 }],
      paymentMethod: 'ideal',
      idempotencyKey: crypto.randomUUID(),
      turnstileToken: 'dev-bypass-token',
    },
  })
  return { res, body: await res.json() }
}

async function webhook(request: APIRequestContext, orderId: string) {
  const { data: order } = await adminClient().from('orders').select('payment_intent_id').eq('id', orderId).single()
  const { data: intent } = await adminClient()
    .from('payment_intents')
    .select('provider_payment_id')
    .eq('id', order!.payment_intent_id)
    .single()
  const r = await request.post('/api/webhooks/mollie/consumer', {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    data: `id=${intent!.provider_payment_id}`,
  })
  expect(r.status()).toBe(200)
}

test.describe('platform fee ledger (stubbed Mollie)', () => {
  test.describe.configure({ timeout: 360_000 }) // base.ts beforeAll wipe is slow (guest anonymisation)
  test.beforeEach(async () => {
    await stubConnect()
  })
  test.afterEach(async () => {
    await stubDisconnect()
  })

  test('takeaway paid: applicationFee 5% sent, ledger pending -> collected, webhook repeat is a no-op', async ({ request }) => {
    test.setTimeout(360_000) // the shared beforeAll wipe in base.ts counts against the first test
    const { res, body } = await placeTakeaway(request, 2) // 2 x 18.50 = 37.00 -> fee 1.85
    expect(res.status(), JSON.stringify(body)).toBe(200)

    let rows = await ledgerFor(body.orderId)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'pending', base_cents: 3700, rate_bps: 500, fee_cents: 185, vat_cents: 0, total_fee_cents: 185 })
    expect(rows[0].details.application_fee_sent).toMatchObject({ value: '1.85', currency: 'EUR' })
    expect(rows[0].details.application_fee_sent.description).toContain(body.orderRef)

    await webhook(request, body.orderId)
    rows = await ledgerFor(body.orderId)
    expect(rows[0].status).toBe('collected')
    const collectedAt = rows[0].collected_at
    expect(collectedAt).toBeTruthy()

    await webhook(request, body.orderId) // the same webhook twice
    rows = await ledgerFor(body.orderId)
    expect(rows).toHaveLength(1)
    expect(rows[0].status).toBe('collected')
    expect(rows[0].collected_at).toBe(collectedAt)
  })

  test('QR pay-now: same fee and ledger', async ({ request }) => {
    test.setTimeout(360_000) // the shared beforeAll wipe in base.ts counts against the first test
    const { res, body } = await placeQr(request, 'pay_now') // 2 x 18.50 = 37.00
    expect(res.status(), JSON.stringify(body)).toBe(200)
    const rows = await ledgerFor(body.orderId)
    expect(rows).toHaveLength(1)
    expect(rows[0].details.application_fee_sent).toMatchObject({ value: '1.85', currency: 'EUR' })
    await webhook(request, body.orderId)
    expect((await ledgerFor(body.orderId))[0].status).toBe('collected')
  })

  test('QR pay-at-table: no applicationFee, no ledger row', async ({ request }) => {
    test.setTimeout(360_000) // the shared beforeAll wipe in base.ts counts against the first test
    const { res, body } = await placeQr(request, 'pay_at_table')
    expect(res.status(), JSON.stringify(body)).toBe(200)
    expect(await ledgerFor(body.orderId)).toHaveLength(0)
  })

  test('deposit intents never get a ledger row', async () => {
    test.setTimeout(360_000) // the shared beforeAll wipe in base.ts counts against the first test
    const { data } = await adminClient()
      .from('platform_fees')
      .select('id, payment_intents!inner(purpose)')
      .eq('payment_intents.purpose', 'deposit')
    expect(data ?? []).toHaveLength(0)
  })

  test('full refund: ledger owed_to_restaurant, audit fee.reversed; refunding twice changes nothing', async ({ page, request }) => {
    test.setTimeout(360_000) // the shared beforeAll wipe in base.ts counts against the first test
    const { res, body } = await placeTakeaway(request, 1)
    expect(res.status(), JSON.stringify(body)).toBe(200)
    await webhook(request, body.orderId)
    await adminClient().from('orders').update({ status: 'completed' }).eq('id', body.orderId)

    await signInAsTestOwner(page)
    const r1 = await page.request.post(`/api/dashboard/orders/${body.orderId}/refund`, { data: { reason: 'fee test' } })
    expect(r1.status(), await r1.text()).toBe(200)

    const rows = await ledgerFor(body.orderId)
    expect(rows[0]).toMatchObject({ status: 'owed_to_restaurant' })
    expect(rows[0].reversed_cents).toBe(rows[0].total_fee_cents)
    expect(rows[0].reversed_at).toBeTruthy()
    const { data: audit } = await adminClient()
      .from('dashboard_audit_logs')
      .select('event_data')
      .eq('order_id', body.orderId)
      .eq('event_type', 'fee.reversed')
    expect(audit).toHaveLength(1)

    const r2 = await page.request.post(`/api/dashboard/orders/${body.orderId}/refund`, { data: {} })
    expect(r2.status()).toBe(409)
    expect((await ledgerFor(body.orderId))[0].status).toBe('owed_to_restaurant')
  })

  test('abandoned checkout: the webhook marks the ledger failed', async ({ request }) => {
    test.setTimeout(360_000) // the shared beforeAll wipe in base.ts counts against the first test
    const { res, body } = await placeTakeaway(request, 1, 'card') // stub: card -> canceled
    expect(res.status(), JSON.stringify(body)).toBe(200)
    await webhook(request, body.orderId)
    expect((await ledgerFor(body.orderId))[0].status).toBe('failed')
  })
})
