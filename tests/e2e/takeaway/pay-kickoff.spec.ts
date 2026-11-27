import { test, expect } from '../fixtures/base'
import {
  adminClient,
  wipeTestRestaurant,
  TEST_RESTAURANT_ID,
  TEST_RESTAURANT_SLUG,
} from '../fixtures/test-restaurant'

// LAUNCH-4 U1: takeaway is always paid online, so a restaurant WITHOUT a working Mollie connection
// (the _e2e_test_restaurant fixture: mollie_status='not_started', no token) must not offer it at all.
//
// Before LAUNCH-4 this spec walked the whole flow and asserted that the order + payment_intent were
// created and then marked dead after createConnectedPayment returned 'not_connected' — exactly what
// happened to every real guest at OTS (INVESTIGATE-3 / LAUNCH-3 U3). Now:
//   - the menu, pickup and details pages show "Online bestellen is tijdelijk niet beschikbaar."
//     instead of a checkout;
//   - the API refuses with 409 online_payment_unavailable BEFORE writing any order or payment row
//     (the server never trusts the client).

test.describe('takeaway payment kickoff — Mollie not connected', () => {
  test.afterEach(async () => {
    await wipeTestRestaurant()
  })

  test('menu, pickup and details show "online ordering unavailable" instead of a checkout', async ({ page }) => {
    for (const path of ['/order', '/order/pickup', `/order/details?pickup=${encodeURIComponent(new Date().toISOString())}`]) {
      await page.goto(`/r/${TEST_RESTAURANT_SLUG}${path}`)
      await expect(page.getByTestId('online-ordering-unavailable'), path).toBeVisible({ timeout: 60_000 })
      await expect(page.getByText('Online bestellen is tijdelijk niet beschikbaar.'), path).toBeVisible()
    }
    // No way into a checkout: no add buttons on the menu, no pay button on details.
    await page.goto(`/r/${TEST_RESTAURANT_SLUG}/order`)
    await expect(page.getByRole('button', { name: 'Toevoegen' })).toHaveCount(0)

    await page.goto(`/en/r/${TEST_RESTAURANT_SLUG}/order`)
    await expect(page.getByText('Online ordering is temporarily unavailable.')).toBeVisible({ timeout: 60_000 })
  })

  test('the API refuses with 409 online_payment_unavailable and writes no order or payment row', async ({
    request,
    testRunId,
  }) => {
    const res = await request.post(`/api/v1/public/${TEST_RESTAURANT_SLUG}/takeaway-order`, {
      data: {
        slug: TEST_RESTAURANT_SLUG,
        locale: 'nl',
        pickupInstant: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        lines: [{ menuItemId: crypto.randomUUID(), quantity: 1 }],
        guestName: 'Piet Jansen',
        guestPhone: '+31 6 87654321',
        guestEmail: `e2e-takeaway-${testRunId}@e2e.thetafel.invalid`,
        idempotencyKey: crypto.randomUUID(),
        turnstileToken: 'e2e-dev-bypass',
      },
      timeout: 60_000,
    })
    // The fixture restaurant has takeaway on and accepts orders, so the first refusal is the guard.
    expect({ status: res.status(), body: await res.json() }).toEqual({
      status: 409,
      body: { ok: false, error: 'online_payment_unavailable' },
    })

    const db = adminClient()
    const { data: orders } = await db.from('orders').select('id').eq('restaurant_id', TEST_RESTAURANT_ID)
    expect(orders ?? []).toHaveLength(0)
    const { data: intents } = await db.from('payment_intents').select('id').eq('restaurant_id', TEST_RESTAURANT_ID)
    expect(intents ?? []).toHaveLength(0)
  })
})
