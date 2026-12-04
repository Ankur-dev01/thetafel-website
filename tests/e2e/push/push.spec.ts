// LAUNCH-2 U2: push notifications, server side, end to end against the dev server.
// The Expo API is never called: lib/push/e2eStub.ts answers for `ExponentPushToken[e2e-...]`
// tokens and writes what it would have sent to dashboard_audit_logs as `push.e2e_stub`.
import { randomUUID } from 'node:crypto'
import { test, expect } from '../fixtures/base'
import { playwrightBaseUrl } from '../fixtures/baseUrl'
import { adminClient, TEST_RESTAURANT_ID, wipeTestRestaurant } from '../fixtures/test-restaurant'
import { ensureRoleAccounts, bearerFor, bearerForOwner, roleCredentials, type TestRole } from '../fixtures/role-accounts'
import { seedOrders, cleanupSeededOrderGuests } from '../fixtures/seed-orders'
import { enableDepositRule } from '../fixtures/deposit-fixtures'
import { walkToReviewNl } from '../fixtures/booking-wizard'
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test'

type Role = 'owner' | TestRole
const ROLES: Role[] = ['owner', 'manager', 'service', 'kitchen']
// Last 8 characters of each stub token identify the recipient in the audit rows.
const TAIL: Record<Role, string> = { owner: 'own1234]', manager: 'mgr1234]', service: 'svc1234]', kitchen: 'ktc1234]' }
const stubToken = (role: Role) => `ExponentPushToken[e2e-${role}-${TAIL[role]}`

const admin = adminClient()

async function userIdFor(role: Role): Promise<string> {
  if (role === 'owner') return '113f34e6-2e49-47f2-85b5-b435934feb39'
  const { data: profile } = await admin.from('profiles').select('id').eq('email', roleCredentials(role).email).maybeSingle()
  if (!profile?.id) throw new Error(`no account for ${role}`)
  return profile.id as string
}

async function bearer(role: Role) {
  return role === 'owner' ? bearerForOwner() : bearerFor(role)
}

async function clearStubData() {
  await admin.from('staff_push_tokens').delete().eq('restaurant_id', TEST_RESTAURANT_ID).like('expo_token', 'ExponentPushToken[e2e-%')
  await admin.from('dashboard_audit_logs').delete().eq('restaurant_id', TEST_RESTAURANT_ID).eq('event_type', 'push.e2e_stub')
}

async function registerStubTokens(roles: Role[], custom: Partial<Record<Role, string>> = {}) {
  const rows = await Promise.all(
    roles.map(async (role) => ({
      user_id: await userIdFor(role),
      restaurant_id: TEST_RESTAURANT_ID,
      expo_token: custom[role] ?? stubToken(role),
      platform: 'ios',
    })),
  )
  const { error } = await admin.from('staff_push_tokens').insert(rows)
  if (error) throw new Error(`stub token insert failed: ${error.message}`)
}

async function stubPushes(sinceIso: string) {
  const { data } = await admin
    .from('dashboard_audit_logs')
    .select('event_data, created_at')
    .eq('restaurant_id', TEST_RESTAURANT_ID)
    .eq('event_type', 'push.e2e_stub')
    .gte('created_at', sinceIso)
    .order('created_at', { ascending: true })
  return (data ?? []).map((r) => r.event_data as { title: string; body: string; data: { type: string; id: string }; channelId: string | null; token_tail: string })
}

async function provision(playwright: PlaywrightWorkerArgs['playwright']) {
  const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
  try {
    await ensureRoleAccounts(ctx)
  } finally {
    await ctx.dispose()
  }
}

test.describe.configure({ mode: 'serial' })

test.describe('push token endpoints', () => {
  test.beforeAll(async ({ playwright }) => {
    test.setTimeout(240_000)
    await provision(playwright)
    await clearStubData()
  })
  test.afterAll(clearStubData)

  const newToken = () => `ExponentPushToken[e2e-reg-${randomUUID().slice(0, 8)}]`

  for (const role of ROLES) {
    test(`${role}: register → upsert → unregister with a Bearer token`, async ({ playwright }) => {
      const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
      try {
        const headers = { Authorization: `Bearer ${await bearer(role)}` }
        const token = newToken()

        const post = await ctx.post('/api/dashboard/push-token', { headers, data: { expo_token: token, platform: 'android' } })
        expect(post.status()).toBe(200)
        expect(await post.json()).toEqual({ ok: true })
        const { data: rows } = await admin.from('staff_push_tokens').select('user_id, restaurant_id, platform').eq('expo_token', token)
        expect(rows).toEqual([{ user_id: await userIdFor(role), restaurant_id: TEST_RESTAURANT_ID, platform: 'android' }])

        // same token again (app start / token refresh): upsert, still one row
        const again = await ctx.post('/api/dashboard/push-token', { headers, data: { expo_token: token, platform: 'ios' } })
        expect(again.status()).toBe(200)
        const { data: after } = await admin.from('staff_push_tokens').select('platform').eq('expo_token', token)
        expect(after).toEqual([{ platform: 'ios' }])

        const del = await ctx.delete('/api/dashboard/push-token', { headers, data: { expo_token: token } })
        expect(del.status()).toBe(200)
        const { data: gone } = await admin.from('staff_push_tokens').select('id').eq('expo_token', token)
        expect(gone).toEqual([])
      } finally {
        await ctx.dispose()
      }
    })
  }

  test('validation: bad token format, bad platform, no auth', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
    try {
      const headers = { Authorization: `Bearer ${await bearer('manager')}` }
      for (const bad of ['', 'abc', 'FCM:abc', 'ExponentPushToken[]', 'ExponentPushToken[has space]', 42, null]) {
        const res = await ctx.post('/api/dashboard/push-token', { headers, data: { expo_token: bad, platform: 'ios' } })
        expect(res.status(), String(bad)).toBe(400)
        expect((await res.json()).code).toBe('invalid_token')
      }
      const platform = await ctx.post('/api/dashboard/push-token', { headers, data: { expo_token: newToken(), platform: 'web' } })
      expect(platform.status()).toBe(400)
      expect((await platform.json()).code).toBe('invalid_platform')
      const delBad = await ctx.delete('/api/dashboard/push-token', { headers, data: { expo_token: 'nope' } })
      expect(delBad.status()).toBe(400)

      expect((await ctx.post('/api/dashboard/push-token', { data: { expo_token: newToken(), platform: 'ios' } })).status()).toBe(401)
      expect(
        (await ctx.post('/api/dashboard/push-token', { headers: { Authorization: 'Bearer garbage' }, data: { expo_token: newToken(), platform: 'ios' } })).status(),
      ).toBe(401)
      expect((await ctx.delete('/api/dashboard/push-token', { data: { expo_token: newToken() } })).status()).toBe(401)
    } finally {
      await ctx.dispose()
    }
  })

  test('DELETE only removes the caller\'s own token', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
    try {
      const owner = { Authorization: `Bearer ${await bearer('owner')}` }
      const manager = { Authorization: `Bearer ${await bearer('manager')}` }
      const token = newToken()
      expect((await ctx.post('/api/dashboard/push-token', { headers: owner, data: { expo_token: token, platform: 'ios' } })).status()).toBe(200)

      expect((await ctx.delete('/api/dashboard/push-token', { headers: manager, data: { expo_token: token } })).status()).toBe(200)
      const { data: still } = await admin.from('staff_push_tokens').select('user_id').eq('expo_token', token)
      expect(still).toHaveLength(1)

      expect((await ctx.delete('/api/dashboard/push-token', { headers: owner, data: { expo_token: token } })).status()).toBe(200)
      const { data: gone } = await admin.from('staff_push_tokens').select('id').eq('expo_token', token)
      expect(gone).toEqual([])
    } finally {
      await ctx.dispose()
    }
  })

  test('deactivating a staff member deletes their tokens', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
    try {
      const service = { Authorization: `Bearer ${await bearer('service')}` }
      const owner = { Authorization: `Bearer ${await bearer('owner')}` }
      const token = newToken()
      expect((await ctx.post('/api/dashboard/push-token', { headers: service, data: { expo_token: token, platform: 'ios' } })).status()).toBe(200)

      const serviceUser = await userIdFor('service')
      const { data: staff } = await admin.from('restaurant_staff').select('id').eq('restaurant_id', TEST_RESTAURANT_ID).eq('user_id', serviceUser).single()
      try {
        const off = await ctx.post('/api/dashboard/staff/member', { headers: owner, data: { action: 'deactivate', memberId: staff!.id } })
        expect(off.status()).toBe(200)
        const { data: gone } = await admin.from('staff_push_tokens').select('id').eq('expo_token', token)
        expect(gone).toEqual([])
      } finally {
        await ctx.post('/api/dashboard/staff/member', { headers: owner, data: { action: 'reactivate', memberId: staff!.id } })
      }
    } finally {
      await ctx.dispose()
    }
  })
})

test.describe('push triggers (Expo stubbed)', () => {
  test.beforeAll(async ({ playwright }) => {
    test.setTimeout(240_000)
    await provision(playwright)
  })
  test.beforeEach(clearStubData)
  test.afterEach(async () => {
    await clearStubData()
    await wipeTestRestaurant()
  })

  /** A pending QR order with an intent the Mollie stub reports as paid, delivered by the real webhook. */
  async function payQrOrderViaWebhook(request: APIRequestContext) {
    const seeded = await seedOrders({
      restaurantId: TEST_RESTAURANT_ID,
      orders: [{ orderType: 'qr', status: 'pending', totalCents: 1500, paymentStatus: 'pending' }],
    })
    const orderId = seeded.orderIds[0]
    const paymentId = `tr_e2estub_ok_${randomUUID()}`
    const { data: intent, error } = await admin
      .from('payment_intents')
      .insert({
        restaurant_id: TEST_RESTAURANT_ID,
        purpose: 'qr_order',
        amount_cents: 1500,
        currency: 'EUR',
        status: 'pending',
        provider: 'mollie',
        provider_payment_id: paymentId,
        idempotency_key: `order:${orderId}`,
        metadata: { orderId },
      })
      .select('id')
      .single()
    if (error || !intent) throw new Error(`intent seed failed: ${error?.message}`)
    await admin.from('orders').update({ payment_intent_id: intent.id }).eq('id', orderId)

    // The webhook re-fetches the payment from Mollie; enableDepositRule gives the fixture
    // restaurant the `e2e_stub_token` the Mollie stub recognises (and restores it afterwards).
    const restore = await enableDepositRule({ amountCentsPerGuest: 1000, threshold: 2 })
    try {
      const res = await request.post('/api/webhooks/mollie/consumer', {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        data: `id=${paymentId}`,
      })
      expect(res.status()).toBe(200)
    } finally {
      await restore()
    }
    return { orderId, guestIds: seeded.guestIds }
  }

  test('a newly PAID order (webhook) pushes to owner, manager, service AND kitchen, once', async ({ request }) => {
    await registerStubTokens(ROLES)
    const since = new Date().toISOString()
    const { orderId, guestIds } = await payQrOrderViaWebhook(request)
    try {
      await expect.poll(async () => (await stubPushes(since)).length, { timeout: 30_000 }).toBe(4)
      const pushes = await stubPushes(since)
      expect(pushes.map((p) => p.token_tail).sort()).toEqual(Object.values(TAIL).sort())
      for (const p of pushes) {
        expect(p.data).toEqual({ type: 'order', id: orderId })
        expect(p.channelId).toBe('orders_alert_v1')
        expect(p.body).toMatch(/^QR-[A-Z0-9]+ · (Tafel|Table) .+ · 3 items$/)
      }

      // Mollie retries the webhook: the paid guard in handlePaid means no second push.
      await new Promise((r) => setTimeout(r, 3000))
      expect(await stubPushes(since)).toHaveLength(4)
    } finally {
      await cleanupSeededOrderGuests(guestIds)
    }
  })

  test('a failing sender never blocks the order: payment still completes', async ({ request }) => {
    await registerStubTokens(['owner'], { owner: 'ExponentPushToken[e2e-throw-1234567]' })
    const since = new Date().toISOString()
    const { orderId, guestIds } = await payQrOrderViaWebhook(request)
    try {
      const { data: order } = await admin.from('orders').select('status, payment_status').eq('id', orderId).single()
      expect(order).toEqual({ status: 'confirmed', payment_status: 'paid' })
      await new Promise((r) => setTimeout(r, 3000))
      expect(await stubPushes(since)).toEqual([])
    } finally {
      await cleanupSeededOrderGuests(guestIds)
    }
  })

  test('a DeviceNotRegistered answer deletes that token', async ({ request }) => {
    const dead = 'ExponentPushToken[e2e-unregistered-1234567]'
    await registerStubTokens(['owner'], { owner: dead })
    const { guestIds } = await payQrOrderViaWebhook(request)
    try {
      await expect
        .poll(async () => (await admin.from('staff_push_tokens').select('id').eq('expo_token', dead)).data?.length, { timeout: 30_000 })
        .toBe(0)
    } finally {
      await cleanupSeededOrderGuests(guestIds)
    }
  })

  test('a QR pay-at-table order pushes the moment it is placed (each recipient in their own language)', async ({ page }) => {
    test.setTimeout(240_000)
    const managerId = await userIdFor('manager')
    const { data: before } = await admin.from('restaurant_staff').select('language').eq('restaurant_id', TEST_RESTAURANT_ID).eq('user_id', managerId).single()
    await admin.from('restaurant_staff').update({ language: 'en' }).eq('restaurant_id', TEST_RESTAURANT_ID).eq('user_id', managerId)
    await admin.from('restaurant_staff').update({ language: 'nl' }).eq('restaurant_id', TEST_RESTAURANT_ID).eq('role', 'owner')
    try {
      await registerStubTokens(ROLES)
      const since = new Date().toISOString()

      await page.goto('/r/_e2e_test_restaurant/qr/V3aAsOHwDT7O6Gd5bzgpGQ/menu')
      const card = page.locator('section').filter({ hasText: 'Hoofdgerechten' }).locator(':scope > div').first()
      await card.getByRole('button', { name: 'Toevoegen' }).click()
      await page.getByRole('button', { name: /Bekijk bestelling/ }).click()
      await page.getByRole('button', { name: 'Doorgaan naar afrekenen' }).click()
      await page.getByRole('button', { name: /^Betalen aan tafel/ }).click()
      await page.getByRole('button', { name: 'Doorgaan' }).click()
      await page.getByRole('button', { name: 'Bestelling plaatsen' }).click()
      await page.waitForURL(/\/qr\/order\//)

      await expect.poll(async () => (await stubPushes(since)).length, { timeout: 30_000 }).toBe(4)
      const pushes = await stubPushes(since)
      const by = Object.fromEntries(pushes.map((p) => [p.token_tail, p]))
      expect(by[TAIL.owner].title).toBe('Nieuwe bestelling')
      expect(by[TAIL.manager].title).toBe('New order')
      expect(by[TAIL.kitchen].title).toBe('Nieuwe bestelling')
      expect(new Set(pushes.map((p) => p.data.id)).size).toBe(1)
    } finally {
      await admin.from('restaurant_staff').update({ language: before!.language }).eq('restaurant_id', TEST_RESTAURANT_ID).eq('user_id', managerId)
    }
  })

  test('a new booking pushes to owner, manager, service (not kitchen) with date, time, party size and no name', async ({ page }) => {
    test.setTimeout(300_000)
    await wipeTestRestaurant()
    const restore = await enableDepositRule({ amountCentsPerGuest: 1000, threshold: 2 })
    try {
      await registerStubTokens(ROLES)
      const since = new Date().toISOString()
      await walkToReviewNl(page, { partySize: 2, email: `e2e-push-${Date.now()}@e2e.thetafel.invalid`, name: 'Zebedeus Geheim' })
      await page.locator('[data-testid="r6-pay-ideal"]').click()
      await page.waitForURL(/\/book\/confirmed\?ref=/, { timeout: 60_000 })

      await expect.poll(async () => (await stubPushes(since)).length, { timeout: 30_000 }).toBe(3)
      const pushes = await stubPushes(since)
      expect(pushes.map((p) => p.token_tail).sort()).toEqual([TAIL.manager, TAIL.owner, TAIL.service].sort())
      for (const p of pushes) {
        expect(p.data.type).toBe('booking')
        expect(p.body).toMatch(/· 19:00 · 2 (personen|guests)$/)
        expect(JSON.stringify(p)).not.toMatch(/Zebedeus|Geheim|e2e-push/i)
      }
    } finally {
      await restore()
    }
  })

  test('the restaurant toggle notify_restaurant_new_booking=false silences booking pushes', async ({ page }) => {
    test.setTimeout(300_000)
    await wipeTestRestaurant()
    const restore = await enableDepositRule({ amountCentsPerGuest: 1000, threshold: 2 })
    const { data: before } = await admin.from('restaurants').select('notify_restaurant_new_booking').eq('id', TEST_RESTAURANT_ID).single()
    await admin.from('restaurants').update({ notify_restaurant_new_booking: false }).eq('id', TEST_RESTAURANT_ID)
    try {
      await registerStubTokens(ROLES)
      const since = new Date().toISOString()
      await walkToReviewNl(page, { partySize: 2, email: `e2e-push-off-${Date.now()}@e2e.thetafel.invalid` })
      await page.locator('[data-testid="r6-pay-ideal"]').click()
      await page.waitForURL(/\/book\/confirmed\?ref=/, { timeout: 60_000 })
      await new Promise((r) => setTimeout(r, 5000))
      expect(await stubPushes(since)).toEqual([])
    } finally {
      await admin.from('restaurants').update({ notify_restaurant_new_booking: before!.notify_restaurant_new_booking }).eq('id', TEST_RESTAURANT_ID)
      await restore()
    }
  })
})
