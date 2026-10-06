import { test, expect } from '../fixtures/base'
import { mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import {
  adminClient,
  TEST_RESTAURANT_SLUG,
  TEST_RESTAURANT_TABLE_ID,
  TEST_RESTAURANT_TABLE_QR_TOKEN,
  TEST_RESTAURANT_ZONE_ID,
} from '../fixtures/test-restaurant'

// LAUNCH-1 U1 — platform kill switches (public.platform_flags). The server
// caches a flag for up to 15 s per instance, so each check polls until the new
// value is visible. Every test ends with both flags back at false.

const SHOTS = 'test-results/launch1'
mkdirSync(SHOTS, { recursive: true })

async function setFlag(key: 'ordering_paused' | 'bookings_paused', enabled: boolean) {
  const { error } = await adminClient()
    .from('platform_flags')
    .update({ enabled, updated_at: new Date().toISOString(), updated_by: 'e2e' })
    .eq('key', key)
  if (error) throw new Error(`[setFlag] ${error.message}`)
}

async function flags() {
  const { data } = await adminClient().from('platform_flags').select('key, enabled')
  return Object.fromEntries((data ?? []).map((r) => [r.key as string, r.enabled as boolean]))
}

const takeawayBody = () => ({
  slug: TEST_RESTAURANT_SLUG,
  locale: 'nl',
  pickupInstant: new Date(Date.now() + 3 * 3600_000).toISOString(),
  lines: [{ menuItemId: randomUUID(), quantity: 1 }],
  guestName: 'Kill Switch Test',
  guestPhone: '+31612345678',
  guestEmail: 'e2e-killswitch@e2e.thetafel.invalid',
  idempotencyKey: randomUUID(),
  turnstileToken: 'dev-bypass-token',
})

const qrBody = () => ({
  slug: TEST_RESTAURANT_SLUG,
  tableId: TEST_RESTAURANT_TABLE_ID,
  payMode: 'pay_at_table',
  locale: 'nl',
  lines: [{ menuItemId: randomUUID(), quantity: 1 }],
  idempotencyKey: randomUUID(),
  turnstileToken: 'dev-bypass-token',
})

const bookingBody = () => ({
  slug: TEST_RESTAURANT_SLUG,
  partySize: 2,
  date: '2030-01-07',
  slotInstant: '2030-01-07T18:00:00.000Z',
  zoneId: null,
  selectedSlotZoneIds: [TEST_RESTAURANT_ZONE_ID],
  guest: { name: 'Kill Switch Test', email: 'e2e-killswitch@e2e.thetafel.invalid', phone: '+31612345678', note: '' },
  allergies: '',
  occasion: '',
  requests: '',
  marketingConsent: false,
  locale: 'nl',
  turnstileToken: 'dev-bypass-token',
  idempotencyKey: randomUUID(),
})

test.describe('platform kill switch', () => {
  test.afterEach(async () => {
    await setFlag('ordering_paused', false)
    await setFlag('bookings_paused', false)
  })

  test('ordering_paused: new QR + takeaway orders get 503 platform_paused, pages show the message', async ({ page, request }) => {
    test.setTimeout(240_000)
    await setFlag('ordering_paused', true)

    // takeaway + QR order creation → 503 (poll: flag cache is up to 15 s)
    await expect
      .poll(async () => (await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/takeaway-order`, { data: takeawayBody() })).status(), { timeout: 60_000, intervals: [2000] })
      .toBe(503)
    const tk = await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/takeaway-order`, { data: takeawayBody() })
    expect(await tk.json()).toMatchObject({ code: 'platform_paused' })
    const qr = await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/order`, { data: qrBody() })
    expect(qr.status()).toBe(503)
    expect(await qr.json()).toMatchObject({ code: 'platform_paused' })

    // bookings are NOT affected by the ordering switch (this body is invalid on purpose → 400/409, never 503)
    const bk = await request.post('/api/consumer/bookings/create', { data: { ...bookingBody(), partySize: 0 } })
    expect(bk.status()).not.toBe(503)

    // consumer pages
    await page.goto(`/r/${TEST_RESTAURANT_SLUG}/order`)
    await expect(page.getByTestId('platform-paused-ordering')).toContainText('Online bestellen is tijdelijk niet beschikbaar. Bestel bij de bediening.')
    await page.screenshot({ path: `${SHOTS}/ordering-paused-takeaway.png` })
    await page.goto(`/r/${TEST_RESTAURANT_SLUG}/qr/${TEST_RESTAURANT_TABLE_QR_TOKEN}/menu`)
    await expect(page.getByTestId('platform-paused-ordering')).toBeVisible()
    await page.screenshot({ path: `${SHOTS}/ordering-paused-qr.png` })
    await page.goto(`/en/r/${TEST_RESTAURANT_SLUG}/order`)
    await expect(page.getByTestId('platform-paused-ordering')).toContainText('Online ordering is temporarily unavailable. Please order with staff.')

    // back on: orders are accepted again (no longer 503)
    await setFlag('ordering_paused', false)
    await expect
      .poll(async () => (await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/takeaway-order`, { data: takeawayBody() })).status(), { timeout: 60_000, intervals: [2000] })
      .not.toBe(503)
    expect((await flags()).ordering_paused).toBe(false)
  })

  test('bookings_paused: new bookings get 503 platform_paused, booking page shows the message + phone', async ({ page, request }) => {
    test.setTimeout(240_000)
    await adminClient().from('restaurants').update({ contact_phone: '+31 20 123 4567' }).eq('slug', TEST_RESTAURANT_SLUG)
    await setFlag('bookings_paused', true)
    try {
      await expect
        .poll(async () => (await request.post('/api/consumer/bookings/create', { data: bookingBody() })).status(), { timeout: 60_000, intervals: [2000] })
        .toBe(503)
      const res = await request.post('/api/consumer/bookings/create', { data: bookingBody() })
      expect(await res.json()).toMatchObject({ code: 'platform_paused' })

      // the deposit start is a new booking attempt too
      const dep = await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/book/start-deposit`, {
        data: {
          slug: TEST_RESTAURANT_SLUG,
          partySize: 2,
          date: '2030-01-07',
          slotInstant: '2030-01-07T18:00:00.000Z',
          guest: { name: 'Kill Switch Test', email: 'e2e-killswitch@e2e.thetafel.invalid', phone: '+31612345678' },
          method: 'ideal',
          locale: 'nl',
          turnstileToken: 'dev-bypass-token',
          idempotencyKey: randomUUID(),
        },
      })
      expect(dep.status()).toBe(503)

      // ordering is NOT affected by the bookings switch
      const tk = await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/takeaway-order`, { data: takeawayBody() })
      expect(tk.status()).not.toBe(503)

      await page.goto(`/r/${TEST_RESTAURANT_SLUG}/book`)
      const banner = page.getByTestId('platform-paused-bookings')
      await expect(banner).toContainText('Online reserveren is tijdelijk niet beschikbaar. Bel het restaurant om te reserveren.')
      await expect(banner).toContainText('+31 20 123 4567')
      await page.screenshot({ path: `${SHOTS}/bookings-paused.png` })
      await page.goto(`/en/r/${TEST_RESTAURANT_SLUG}/book`)
      await expect(page.getByTestId('platform-paused-bookings')).toContainText('Online booking is temporarily unavailable. Please call the restaurant.')

      // back on: the booking page renders the wizard again
      await setFlag('bookings_paused', false)
      await expect
        .poll(async () => {
          await page.goto(`/r/${TEST_RESTAURANT_SLUG}/book`)
          return page.getByRole('heading', { name: 'Reserveer een tafel' }).isVisible()
        }, { timeout: 60_000, intervals: [3000] })
        .toBe(true)
      expect((await flags()).bookings_paused).toBe(false)
    } finally {
      await adminClient().from('restaurants').update({ contact_phone: null }).eq('slug', TEST_RESTAURANT_SLUG)
    }
  })

  test('both flags are false when the suite is done', async () => {
    expect(await flags()).toEqual({ ordering_paused: false, bookings_paused: false })
  })
})
