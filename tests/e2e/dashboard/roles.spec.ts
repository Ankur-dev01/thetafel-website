import { test, expect } from '../fixtures/base'
import { playwrightBaseUrl } from '../fixtures/baseUrl'
import {
  TEST_RESTAURANT_ID,
  TEST_RESTAURANT_ZONE_ID,
  TEST_RESTAURANT_TABLE_ID,
  wipeTestRestaurant,
  adminClient,
} from '../fixtures/test-restaurant'
import { ensureRoleAccounts, signInAs, setRoleActive, bearerFor, bearerForOwner, roleCredentials } from '../fixtures/role-accounts'
import { seedDepositBooking, pastSlotAmsterdam, deleteGuests } from '../fixtures/deposit-fixtures'
import { civilDateString, daysFromNowInAmsterdam } from '../fixtures/booking-wizard'
import { seedBookingForAction, cleanupSeededBookingDetail } from '../fixtures/seed-booking-detail'
import { seedOrders, cleanupSeededOrderGuests } from '../fixtures/seed-orders'
import { resetTestRestaurantBookingRules } from '../fixtures/resetTestRestaurantBookingRules'
import type { Page, PlaywrightWorkerArgs } from '@playwright/test'

// D8.4 — role test matrix. Every case asserts BOTH what a role can do and what
// it cannot: hidden navigation, a redirect when the URL is visited directly, and
// a 403 from the API when called directly. Accounts are real staff on the e2e
// restaurant, provisioned through the real invite flow (fixtures/role-accounts).

const ANY_UUID = '00000000-0000-0000-0000-000000000000'
const SHOTS = 'test-results/roles'

async function provision(playwright: PlaywrightWorkerArgs['playwright']) {
  const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
  try {
    await ensureRoleAccounts(ctx)
  } finally {
    await ctx.dispose()
  }
}

/** Visiting `path` directly must bounce to `expected` (a locale-less path). */
async function expectRedirect(page: Page, path: string, expected: string) {
  await page.goto(path)
  await expect(page).toHaveURL(new RegExp(`${expected.replace(/\//g, '\\/')}$`))
}

const bookingRules = {
  min_lead_time_minutes: 60,
  max_party_size_online: 8,
  booking_window_days: 90,
  max_guests_per_slot: null,
  waitlist_enabled: true,
  guest_zone_choice_enabled: true,
  noshow_reminders_email_enabled: true,
  noshow_reminders_whatsapp_enabled: false,
  noshow_reconfirmation_enabled: false,
  noshow_prepaid_enabled: false,
  noshow_prepaid_amount_cents: null,
  noshow_prepaid_threshold: null,
  confirmation_template_nl: 'Bedankt {naam}, tot ziens bij {restaurant}.',
  confirmation_template_en: 'Thanks {naam}, see you at {restaurant}.',
  booking_question_allergies: true,
  booking_question_occasion: true,
  booking_question_requests: true,
}

test.describe('Role matrix (D8.4)', () => {
  test.beforeAll(async ({ playwright }) => {
    test.setTimeout(360_000)
    await provision(playwright)
  })

  test.describe('manager', () => {
    test('sees settings, not billing; can edit booking rules; invite limits', async ({ page }) => {
      test.setTimeout(360_000)
      await signInAs(page, 'manager')

      // — allowed —
      await page.goto('/dashboard/settings')
      await expect(page.locator('a[href="/dashboard/settings/booking"]')).toBeVisible()
      await expect(page.locator('a[href="/dashboard/settings/staff"]')).toBeVisible()
      await page.screenshot({ path: `${SHOTS}/manager-settings.png`, fullPage: true })
      // — hidden —
      for (const hidden of ['billing', 'payments', 'business']) {
        await expect(page.locator(`a[href="/dashboard/settings/${hidden}"]`)).toHaveCount(0)
      }

      const save = await page.request.post('/api/dashboard/settings/booking', { data: bookingRules })
      expect(save.status()).toBe(200)
      await resetTestRestaurantBookingRules()

      // — direct URL: redirect —
      await expectRedirect(page, '/dashboard/settings/billing', '/dashboard')
      await expectRedirect(page, '/dashboard/settings/payments', '/dashboard')
      await expectRedirect(page, '/dashboard/settings/business', '/dashboard')

      // — direct API: 403 —
      expect((await page.request.post('/api/dashboard/billing/cancel', { data: { reason: 'too_expensive' } })).status()).toBe(403)
      expect((await page.request.post('/api/dashboard/business', { data: {} })).status()).toBe(403)

      // Team: a manager may invite service/kitchen but not manager/owner.
      const refused = await page.request.post('/api/dashboard/staff/invite', {
        data: { email: 'e2e-role-check@e2e.thetafel.invalid', role: 'manager' },
      })
      expect(refused.status()).toBe(403)
      expect((await refused.json()).code).toBe('role_not_allowed')
      const refusedOwner = await page.request.post('/api/dashboard/staff/invite', {
        data: { email: 'e2e-role-check@e2e.thetafel.invalid', role: 'owner' },
      })
      expect([400, 403]).toContain(refusedOwner.status())

      const ok = await page.request.post('/api/dashboard/staff/invite', {
        data: { email: 'e2e-role-check@e2e.thetafel.invalid', role: 'service' },
      })
      expect(ok.status()).toBe(200)
      await adminClient().from('staff_invites').delete().eq('restaurant_id', TEST_RESTAURANT_ID).eq('email_lower', 'e2e-role-check@e2e.thetafel.invalid')

      // Managers never manage the owner.
      const { data: owner } = await adminClient()
        .from('restaurant_staff')
        .select('id')
        .eq('restaurant_id', TEST_RESTAURANT_ID)
        .eq('role', 'owner')
        .maybeSingle()
      const ownerId = owner?.id as string
      expect((await page.request.post('/api/dashboard/staff/member', { data: { memberId: ownerId, action: 'deactivate' } })).status()).toBe(403)
      expect((await page.request.post('/api/dashboard/staff/member', { data: { memberId: ownerId, action: 'role', role: 'service' } })).status()).toBe(403)
    })
  })

  test.describe('service', () => {
    test('front-of-house only: acts on bookings, nothing else', async ({ page }) => {
      test.setTimeout(270_000)
      await wipeTestRestaurant()
      const seeded = await seedBookingForAction({
        restaurantId: TEST_RESTAURANT_ID,
        slotTime: new Date(Date.now() - 5 * 60_000),
        status: 'confirmed',
        zoneId: TEST_RESTAURANT_ZONE_ID,
        tableIds: [TEST_RESTAURANT_TABLE_ID],
      })
      try {
        await signInAs(page, 'service')

        // — allowed: nav + acting on a booking —
        await page.goto('/dashboard')
        const sidebar = page.locator('aside')
        for (const href of ['/dashboard', '/dashboard/bookings', '/dashboard/orders', '/dashboard/tabs', '/dashboard/guests']) {
          await expect(sidebar.locator(`a[href="${href}"]`)).toBeVisible()
        }
        await page.screenshot({ path: `${SHOTS}/service-today.png` })

        const attend = await page.request.post(`/api/dashboard/bookings/${seeded.bookingId}/attend`)
        expect(attend.status()).toBe(200)
        expect((await page.request.get('/api/dashboard/bookings')).status()).toBe(200)

        // — hidden nav: no Menu / Settings anywhere on the page —
        for (const href of ['/dashboard/menu', '/dashboard/settings', '/dashboard/analytics', '/dashboard/share']) {
          await expect(page.locator(`a[href="${href}"]`)).toHaveCount(0)
        }

        // — direct URL: redirect to Today —
        for (const path of ['/dashboard/menu', '/dashboard/settings', '/dashboard/settings/hours', '/dashboard/analytics', '/dashboard/settings/billing']) {
          await expectRedirect(page, path, '/dashboard')
        }
        // own account stays reachable
        await page.goto('/dashboard/settings/account')
        await expect(page).toHaveURL(/\/dashboard\/settings\/account$/)

        // — direct API: 403 —
        expect((await page.request.post(`/api/dashboard/menu/items/${ANY_UUID}/update`, { data: {} })).status()).toBe(403)
        expect((await page.request.post(`/api/dashboard/menu/items/${ANY_UUID}/toggle-86`, { data: {} })).status()).toBe(403)
        expect((await page.request.post('/api/dashboard/settings/hours', { data: {} })).status()).toBe(403)
        expect((await page.request.post('/api/dashboard/billing/cancel', { data: { reason: 'too_expensive' } })).status()).toBe(403)
        expect((await page.request.post('/api/dashboard/staff/invite', { data: { email: 'x@e2e.thetafel.invalid', role: 'kitchen' } })).status()).toBe(403)
        expect((await page.request.post('/api/dashboard/restaurant/pause')).status()).toBe(403)
      } finally {
        await wipeTestRestaurant()
        await cleanupSeededBookingDetail(seeded.guestId)
      }
    })

    test('lands in their own language (once per session)', async ({ page }) => {
      // The header language toggle persists to restaurant_staff.language (BATCH-5 U5), and
      // this very test ends by toggling to English — so pin the starting language to 'nl'
      // (and restore it) instead of trusting whatever the previous run left behind.
      const { email } = roleCredentials('service')
      const admin = adminClient()
      const { data: profile } = await admin.from('profiles').select('id').eq('email', email).maybeSingle()
      const setStaffLanguage = (language: 'nl' | 'en') =>
        admin
          .from('restaurant_staff')
          .update({ language })
          .eq('restaurant_id', TEST_RESTAURANT_ID)
          .eq('user_id', profile!.id as string)
      await setStaffLanguage('nl')
      try {
        await signInAs(page, 'service') // staff language = nl
        await page.goto('/en/dashboard')
        await expect(page).toHaveURL(/localhost:\d+\/dashboard$/, { timeout: 15_000 })
        // a manual toggle afterwards is NOT fought
        await page.getByRole('button', { name: 'Switch to English' }).click()
        await expect(page).toHaveURL(/\/en\/dashboard$/)
        await page.waitForTimeout(1000)
        await expect(page).toHaveURL(/\/en\/dashboard$/)
      } finally {
        await setStaffLanguage('nl')
      }
    })
  })

  test.describe('kitchen', () => {
    test('order queue only', async ({ page }) => {
      test.setTimeout(270_000)
      await wipeTestRestaurant()
      const seeded = await seedOrders({
        restaurantId: TEST_RESTAURANT_ID,
        orders: [{ orderType: 'qr', status: 'confirmed', totalCents: 1500 }],
      })
      const orderId = seeded.orderIds[0]
      try {
        await signInAs(page, 'kitchen')

        // — lands on the orders queue, single-purpose shell, no navigation —
        await page.goto('/dashboard')
        await expect(page).toHaveURL(/\/dashboard\/orders$/)
        await expect(page.getByTestId('kitchen-shell')).toBeVisible()
        await expect(page.getByRole('navigation', { name: 'Hoofdnavigatie' })).toHaveCount(0)
        await expect(page.locator('aside')).toHaveCount(0)
        await expect(page.getByTestId('header-account')).toBeVisible()
        await expect(page.getByTestId('header-logout')).toBeVisible()
        await page.screenshot({ path: `${SHOTS}/kitchen-orders.png`, fullPage: true })

        // — allowed: advance an order (confirmed → preparing) —
        const advance = await page.request.post(`/api/dashboard/orders/${orderId}/advance`, { data: { to: 'preparing' } })
        expect(advance.status()).toBe(200)
        expect((await page.request.get('/api/dashboard/orders')).status()).toBe(200)

        // — direct URL: redirect to the queue —
        for (const path of ['/dashboard/bookings', '/dashboard/tabs', '/dashboard/guests', '/dashboard/menu', '/dashboard/settings']) {
          await expectRedirect(page, path, '/dashboard/orders')
        }
        await page.goto('/dashboard/settings/account')
        await expect(page).toHaveURL(/\/dashboard\/settings\/account$/)

        // — direct API: 403 —
        expect((await page.request.get('/api/dashboard/bookings')).status()).toBe(403)
        expect((await page.request.get('/api/dashboard/tabs')).status()).toBe(403)
        expect((await page.request.get('/api/dashboard/today')).status()).toBe(403)
        expect((await page.request.post(`/api/dashboard/bookings/${ANY_UUID}/attend`)).status()).toBe(403)
        expect((await page.request.post(`/api/dashboard/orders/${ANY_UUID}/cancel`, { data: {} })).status()).toBe(403)
        expect((await page.request.post(`/api/dashboard/orders/${ANY_UUID}/refund`, { data: {} })).status()).toBe(403)
        expect((await page.request.post(`/api/dashboard/tabs/${ANY_UUID}/close`, { data: { settlement: 'paid_at_table' } })).status()).toBe(403)

        // — log out works and protected pages then bounce to login —
        await page.goto('/dashboard/orders')
        await page.getByTestId('header-logout').click()
        await expect(page).toHaveURL(/\/login$/)
      } finally {
        await wipeTestRestaurant()
        await cleanupSeededOrderGuests(seeded.guestIds)
      }
    })
  })

  test.describe('deactivated staff', () => {
    test('a deactivated service user is logged out with a message', async ({ page }) => {
      test.setTimeout(270_000)
      try {
        await signInAs(page, 'service')
        await page.goto('/dashboard')
        await expect(page).toHaveURL(/\/dashboard$/)

        await setRoleActive('service', false)

        // API: no longer staff (no restaurant resolves for them any more)
        const res = await page.request.post(`/api/dashboard/bookings/${ANY_UUID}/attend`)
        expect([403, 404]).toContain(res.status())
        // Page: forced sign-out → /login with the deactivated notice
        await page.goto('/dashboard')
        await expect(page).toHaveURL(/\/login\?deactivated=1$/)
        await expect(page.getByTestId('login-deactivated')).toBeVisible()
        await page.screenshot({ path: `${SHOTS}/deactivated-login.png` })

        // Logging in again (auth user still exists) also ends on /login with the message.
        await signInAs(page, 'service')
        await page.goto('/dashboard')
        await expect(page).toHaveURL(/\/login\?deactivated=1$/)
      } finally {
        await setRoleActive('service', true)
      }
    })
  })
  // ── Bearer-token (mobile) API: same role system, no cookies ───────────────
  test.describe('bearer-token API (mobile)', () => {
    const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } })

    test('no / garbage token → 401 on every new read endpoint', async ({ playwright }) => {
      const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
      try {
        for (const path of ['settings/booking', 'settings/floor', 'settings/hours', 'settings/ordering', 'settings/qr', 'menu', 'analytics', 'health']) {
          expect((await ctx.get(`/api/dashboard/${path}`)).status(), `${path} anonymous`).toBe(401)
          expect((await ctx.get(`/api/dashboard/${path}`, auth('not-a-real-token'))).status(), `${path} garbage`).toBe(401)
        }
      } finally {
        await ctx.dispose()
      }
    })

    test('manager: settings + menu + health readable', async ({ playwright }) => {
      const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
      try {
        const a = auth(await bearerFor('manager'))
        for (const path of ['settings/booking', 'settings/floor', 'settings/hours', 'settings/ordering', 'settings/qr', 'menu']) {
          expect((await ctx.get(`/api/dashboard/${path}`, a)).status(), path).toBe(200)
        }
        const health = await (await ctx.get('/api/dashboard/health', a)).json()
        expect(health).toMatchObject({ ok: true, restaurant_id: TEST_RESTAURANT_ID, staff_role: 'manager' })
      } finally {
        await ctx.dispose()
      }
    })

    test('service: bookings yes; settings, menu, analytics, menu write → 403', async ({ playwright }) => {
      const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
      try {
        const a = auth(await bearerFor('service'))
        expect((await ctx.get('/api/dashboard/bookings', a)).status()).toBe(200)
        for (const path of ['settings/booking', 'settings/floor', 'settings/hours', 'settings/ordering', 'settings/qr', 'menu', 'analytics']) {
          expect((await ctx.get(`/api/dashboard/${path}`, a)).status(), path).toBe(403)
        }
        expect((await ctx.post(`/api/dashboard/menu/items/${ANY_UUID}/toggle-86`, { ...a, data: {} })).status()).toBe(403)
        expect((await ctx.post(`/api/dashboard/bookings/${ANY_UUID}/deposit-refund`, a)).status()).toBe(403)
        expect((await ctx.post(`/api/dashboard/orders/${ANY_UUID}/refund`, { ...a, data: {} })).status()).toBe(403)
      } finally {
        await ctx.dispose()
      }
    })

    test('kitchen: orders yes; bookings, guests, settings (incl. QR tokens) → 403', async ({ playwright }) => {
      const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
      try {
        const a = auth(await bearerFor('kitchen'))
        expect((await ctx.get('/api/dashboard/orders', a)).status()).toBe(200)
        for (const path of ['bookings', 'guests', 'settings/floor', 'settings/booking', 'menu', 'analytics']) {
          expect((await ctx.get(`/api/dashboard/${path}`, a)).status(), path).toBe(403)
        }
      } finally {
        await ctx.dispose()
      }
    })

    test('a deactivated user with a still-valid token is refused', async ({ playwright }) => {
      test.setTimeout(270_000)
      const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
      try {
        const token = await bearerFor('service')
        const a = auth(token)
        expect((await ctx.get('/api/dashboard/bookings', a)).status()).toBe(200)
        await setRoleActive('service', false)
        for (const path of ['bookings', 'settings/hours', 'menu']) {
          expect([401, 403, 404], path).toContain((await ctx.get(`/api/dashboard/${path}`, a)).status())
        }
        expect([401, 403, 404]).toContain((await ctx.post(`/api/dashboard/bookings/${ANY_UUID}/attend`, a)).status())
      } finally {
        await setRoleActive('service', true)
        await ctx.dispose()
      }
    })

    test("another restaurant's booking id → 404 (never touched)", async ({ playwright }) => {
      const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
      try {
        // A terminal (already-cancelled) booking of a DIFFERENT restaurant: even if
        // isolation were broken the action would be a no-op, so this can never harm data.
        const { data: foreign } = await adminClient()
          .from('bookings')
          .select('id')
          .neq('restaurant_id', TEST_RESTAURANT_ID)
          .eq('status', 'cancelled')
          .limit(1)
          .maybeSingle()
        test.skip(!foreign, 'no foreign cancelled booking available')
        const a = auth(await bearerFor('manager'))
        const res = await ctx.post(`/api/dashboard/bookings/${foreign!.id}/cancel`, { ...a, data: {} })
        expect(res.status()).toBe(404)
        const refund = await ctx.post(`/api/dashboard/bookings/${foreign!.id}/deposit-refund`, a)
        expect(refund.status()).toBe(404)
      } finally {
        await ctx.dispose()
      }
    })
  })
  // ── APP-1: the mobile endpoints, Bearer token only (no cookies) ───────────
  test.describe('mobile endpoints (APP-1)', () => {
    const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } })
    const newCtx = (playwright: PlaywrightWorkerArgs['playwright']) =>
      playwright.request.newContext({ baseURL: playwrightBaseUrl() })

    test('/me: right tabs, rows, kitchen_mode and flags for each of the 4 roles', async ({ playwright }) => {
      test.setTimeout(180_000)
      const ctx = await newCtx(playwright)
      try {
        const me = async (token: string) => (await ctx.get('/api/dashboard/me', auth(token))).json()

        const owner = await me(await bearerForOwner())
        expect(owner.role).toBe('owner')
        expect(owner.tabs).toEqual(['today', 'bookings', 'orders', 'tables', 'menu', 'settings'])
        expect(owner.settings_rows).toEqual(expect.arrayContaining(['business', 'payments', 'billing', 'team']))
        expect(owner.can).toMatchObject({ billing_manage: true, payments_manage: true, deposit_refund: true, order_refund: true })
        expect(owner.restaurant).toMatchObject({ id: TEST_RESTAURANT_ID, paused: false })
        expect(owner.restaurant.public_origin).toMatch(/^https?:\/\//)
        expect(['starter', 'plus', 'premium']).toContain(owner.restaurant.tier)
        expect(owner.user.language).toMatch(/^(nl|en)$/)

        const manager = await me(await bearerFor('manager'))
        expect(manager.role).toBe('manager')
        expect(manager.tabs).toEqual(['today', 'bookings', 'orders', 'tables', 'menu', 'settings'])
        expect(manager.settings_rows).not.toContain('billing')
        expect(manager.settings_rows).not.toContain('payments')
        expect(manager.can).toMatchObject({ billing_manage: false, payments_manage: false, deposit_refund: true, staff_manage: true })

        const service = await me(await bearerFor('service'))
        expect(service.role).toBe('service')
        expect(service.kitchen_mode).toBe(false)
        expect(service.tabs).toEqual(['today', 'bookings', 'orders', 'tables', 'settings'])
        expect(service.settings_rows).toEqual(['account', 'guests'])
        expect(service.can).toMatchObject({ bookings_manage: true, deposit_refund: false, order_refund: false, menu_read: false, staff_manage: false })

        const kitchen = await me(await bearerFor('kitchen'))
        expect(kitchen.role).toBe('kitchen')
        expect(kitchen.kitchen_mode).toBe(true)
        expect(kitchen.tabs).toEqual(['orders', 'settings'])
        expect(kitchen.settings_rows).toEqual(['account'])
        expect(kitchen.can).toMatchObject({ orders_read: true, orders_manage: true, bookings_read: false, guests_read: false })

        // No token → 401.
        expect((await ctx.get('/api/dashboard/me')).status()).toBe(401)
      } finally {
        await ctx.dispose()
      }
    })

    test('/me: a deactivated user with a valid token is refused', async ({ playwright }) => {
      test.setTimeout(120_000)
      const ctx = await newCtx(playwright)
      try {
        const a = auth(await bearerFor('service'))
        expect((await ctx.get('/api/dashboard/me', a)).status()).toBe(200)
        await setRoleActive('service', false)
        expect([401, 403, 404]).toContain((await ctx.get('/api/dashboard/me', a)).status())
      } finally {
        await setRoleActive('service', true)
        await ctx.dispose()
      }
    })

    test('/tables: kitchen 403; service + manager 200 with NO qr data', async ({ playwright }) => {
      test.setTimeout(120_000)
      const ctx = await newCtx(playwright)
      try {
        expect((await ctx.get('/api/dashboard/tables', auth(await bearerFor('kitchen')))).status()).toBe(403)
        for (const role of ['service', 'manager'] as const) {
          const res = await ctx.get('/api/dashboard/tables', auth(await bearerFor(role)))
          expect(res.status()).toBe(200)
          const text = await res.text()
          expect(text.toLowerCase()).not.toContain('qr')
          const body = JSON.parse(text)
          expect(body.tables.length).toBeGreaterThan(0)
          expect(Object.keys(body.tables[0]).sort()).toEqual(['capacity', 'id', 'name', 'open_tab_id', 'zone_id', 'zone_name'])
        }
      } finally {
        await ctx.dispose()
      }
    })

    test('/staff, /business, /notifications: role gates', async ({ playwright }) => {
      test.setTimeout(180_000)
      const ctx = await newCtx(playwright)
      try {
        const service = auth(await bearerFor('service'))
        const manager = auth(await bearerFor('manager'))
        expect((await ctx.get('/api/dashboard/staff', service)).status()).toBe(403)
        expect((await ctx.get('/api/dashboard/notifications', service)).status()).toBe(403)
        expect((await ctx.get('/api/dashboard/business', service)).status()).toBe(403)

        const staff = await ctx.get('/api/dashboard/staff', manager)
        expect(staff.status()).toBe(200)
        const staffBody = await staff.json()
        expect(staffBody.members.length).toBeGreaterThan(0)
        expect(staffBody.members[0]).toHaveProperty('status')
        expect(Array.isArray(staffBody.invites)).toBe(true)

        const notif = await ctx.get('/api/dashboard/notifications', manager)
        expect(notif.status()).toBe(200)
        const n = await notif.json()
        for (const k of ['notify_booking_confirmed', 'notify_booking_cancelled', 'notify_order_confirmed', 'notify_order_ready', 'notify_restaurant_new_booking', 'notify_restaurant_new_order', 'notify_restaurant_booking_cancelled']) {
          expect(typeof n[k], k).toBe('boolean')
        }

        // business is owner-only: manager 403, owner 200 with editable + read_only.
        expect((await ctx.get('/api/dashboard/business', manager)).status()).toBe(403)
        const biz = await ctx.get('/api/dashboard/business', auth(await bearerForOwner()))
        expect(biz.status()).toBe(200)
        const b = await biz.json()
        expect(b.editable).toHaveProperty('display_name')
        expect(b.read_only).toHaveProperty('kvk_number')
      } finally {
        await ctx.dispose()
      }
    })

    test('bookings JSON carries `deposit`; retry-refund works with a Bearer token', async ({ playwright }) => {
      test.setTimeout(270_000)
      await wipeTestRestaurant()
      const date = civilDateString(daysFromNowInAmsterdam(5))
      const paid = await seedDepositBooking({ civilDate: date, localTime: '19:00', amountCents: 1500 })
      const failing = await seedDepositBooking({ civilDate: date, localTime: '20:30', amountCents: 2000, status: 'cancelled', refundFails: true })
      const ctx = await newCtx(playwright)
      try {
        const manager = auth(await bearerFor('manager'))
        const service = auth(await bearerFor('service'))

        // list + detail: paid deposit with the locked "deduct from the bill" copy
        const list = await (await ctx.get(`/api/dashboard/bookings?date=${date}`, manager)).json()
        const row = list.bookings.find((x: { id: string }) => x.id === paid.bookingId)
        expect(row.booking_ref).toBe(paid.bookingRef) // non-empty public reference (TFL-…)
        expect(row.booking_ref).toMatch(/^TFL-/)
        expect(row.deposit).toEqual({
          amount_cents: 1500,
          currency: 'EUR',
          status: 'paid',
          line: { nl: 'Aanbetaling €15,00 — verrekenen met de rekening', en: 'Deposit €15.00 — deduct from the bill' },
        })
        const detail = await ctx.get(`/api/dashboard/bookings/${paid.bookingId}`, service)
        expect(detail.status()).toBe(200)
        const detailBooking = (await detail.json()).booking
        expect(detailBooking.deposit.status).toBe('paid')
        expect(detailBooking.booking_ref).toBe(paid.bookingRef)
        expect((await ctx.get(`/api/dashboard/bookings/${paid.bookingId}`, auth(await bearerFor('kitchen')))).status()).toBe(403)
        expect((await ctx.get('/api/dashboard/bookings/00000000-0000-0000-0000-000000000000', manager)).status()).toBe(404)

        // cancelled booking whose refund never went through → refund_failed, no line
        const failedRow = list.bookings.find((x: { id: string }) => x.id === failing.bookingId)
        expect(failedRow.deposit).toMatchObject({ amount_cents: 2000, status: 'refund_failed', line: null })

        // retry: service 403, manager → 502 refund_failed (stub failure), then fixed → 200 refunded
        expect((await ctx.post(`/api/dashboard/bookings/${failing.bookingId}/deposit-refund`, service)).status()).toBe(403)
        const retry1 = await ctx.post(`/api/dashboard/bookings/${failing.bookingId}/deposit-refund`, manager)
        expect(retry1.status()).toBe(502)
        expect((await retry1.json()).error).toBe('refund_failed')
        await adminClient().from('payment_intents').update({ provider_payment_id: `tr_e2estub_ok_${crypto.randomUUID()}` }).eq('id', failing.intentId)
        const retry2 = await ctx.post(`/api/dashboard/bookings/${failing.bookingId}/deposit-refund`, manager)
        expect(retry2.status()).toBe(200)
        expect(await retry2.json()).toMatchObject({ ok: true, deposit: { status: 'refunded' } })
        const again = await ctx.post(`/api/dashboard/bookings/${failing.bookingId}/deposit-refund`, manager)
        expect(again.status()).toBe(409)
        expect((await again.json()).error).toBe('already_refunded')
        const after = (await (await ctx.get(`/api/dashboard/bookings/${failing.bookingId}`, manager)).json()).booking.deposit
        expect(after.status).toBe('refunded')

        // Today: a booking from the last few minutes of today carries the same object
        const recent = pastSlotAmsterdam(0.2)
        const todayCivil = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date())
        if (recent.civilDate === todayCivil) {
          const todays = await seedDepositBooking({ civilDate: recent.civilDate, localTime: recent.localTime, amountCents: 900 })
          const today = await (await ctx.get('/api/dashboard/today', manager)).json()
          const tb = today.bookings.find((x: { id: string }) => x.id === todays.bookingId)
          expect(tb.booking_ref).toBe(todays.bookingRef)
          expect(tb.deposit).toMatchObject({ amount_cents: 900, status: 'paid' })
          expect(tb.deposit.line.en).toBe('Deposit €9.00 — deduct from the bill')
          await deleteGuests([todays.guestId])
        }
      } finally {
        await ctx.dispose()
        await wipeTestRestaurant()
        await deleteGuests([paid.guestId, failing.guestId])
      }
    })
  })
})
