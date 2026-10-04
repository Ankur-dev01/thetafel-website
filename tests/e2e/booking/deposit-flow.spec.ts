import { test, expect } from '../fixtures/base'
import { mkdirSync } from 'node:fs'
import { adminClient, wipeTestRestaurant, TEST_RESTAURANT_ID } from '../fixtures/test-restaurant'
import { enableDepositRule, seedDepositBooking } from '../fixtures/deposit-fixtures'
import { walkToReviewNl, civilDateString, daysFromNowInAmsterdam } from '../fixtures/booking-wizard'
import { seedBookingsDay, cleanupSeededGuests } from '../fixtures/seed-bookings-day'
import { amsterdamWallClockToUtc } from '@/lib/booking/queries'

// BATCH-6 D6.2 — deposits, consumer side. Payments run through the
// non-production stub (lib/mollie/e2eStub.ts): the fixture restaurant's token
// is `e2e_stub_token`, ideal → paid stub payment, card → abandoned stub
// payment. Nothing here ever reaches Mollie.

const EVIDENCE_DIR = 'test-results/batch6'
mkdirSync(EVIDENCE_DIR, { recursive: true })

test.describe('deposit booking flow (consumer)', () => {
  let restore: (() => Promise<void>) | null = null

  test.beforeEach(async () => {
    await wipeTestRestaurant()
    restore = await enableDepositRule({ amountCentsPerGuest: 1000, threshold: 2 })
  })
  test.afterEach(async () => {
    await wipeTestRestaurant()
    if (restore) await restore()
    restore = null
  })

  test('review shows amount + policy, pay, booking created and linked both ways', async ({ page, testRunId }) => {
    test.setTimeout(270_000)
    const email = `e2e-deposit-${testRunId}@e2e.thetafel.invalid`
    await walkToReviewNl(page, { partySize: 2, email })

    const block = page.locator('[data-testid="r6-deposit-block"]')
    await expect(block).toBeVisible()
    await expect(page.locator('[data-testid="r6-deposit-total"]')).toContainText('20,00')
    await expect(block).toContainText('verrekend met de rekening')
    await expect(block).toContainText('24 uur')
    await page.screenshot({ path: `${EVIDENCE_DIR}/01-review-deposit.png`, fullPage: true })

    await page.locator('[data-testid="r6-pay-ideal"]').click()
    await page.waitForURL(/\/book\/confirmed\?ref=/, { timeout: 30_000 })
    await expect(page.getByText('Aanbetaling')).toBeVisible()
    await expect(page.getByText(/20,00.*betaald/)).toBeVisible()
    await page.screenshot({ path: `${EVIDENCE_DIR}/02-confirmed-deposit.png`, fullPage: true })

    const ref = new URL(page.url()).searchParams.get('ref')!
    const supabase = adminClient()
    const { data: booking } = await supabase
      .from('bookings')
      .select('id, booking_ref, status, deposit_intent_id, deposit_amount_cents, deposit_currency')
      .eq('restaurant_id', TEST_RESTAURANT_ID)
      .eq('booking_ref', ref)
      .single()
    expect(booking?.status).toBe('confirmed')
    expect(booking?.deposit_amount_cents).toBe(2000)
    expect(booking?.deposit_currency).toBe('EUR')
    expect(booking?.deposit_intent_id).toBeTruthy()

    const { data: intent } = await supabase
      .from('payment_intents')
      .select('id, status, purpose, amount_cents, metadata')
      .eq('id', booking!.deposit_intent_id)
      .single()
    expect(intent?.status).toBe('paid')
    expect(intent?.purpose).toBe('deposit')
    const meta = intent?.metadata as Record<string, unknown>
    expect(meta.booking_id).toBe(booking!.id)
    expect(meta.booking_ref).toBe(ref)
  })

  test('abandoned payment: friendly error with try-again, no booking created', async ({ page, testRunId }) => {
    test.setTimeout(270_000)
    await walkToReviewNl(page, { partySize: 2, email: `e2e-abandon-${testRunId}@e2e.thetafel.invalid` })
    await page.locator('[data-testid="r6-pay-card"]').click()

    const ret = page.locator('[data-testid="deposit-return"]')
    await expect(ret).toHaveAttribute('data-phase', 'failed', { timeout: 30_000 })
    await expect(ret).toContainText('De betaling is niet gelukt')
    await expect(page.locator('[data-testid="deposit-return-cta"]')).toContainText('Opnieuw proberen')
    await page.screenshot({ path: `${EVIDENCE_DIR}/03-abandoned-payment.png`, fullPage: true })

    const supabase = adminClient()
    const { data: bookings } = await supabase.from('bookings').select('id').eq('restaurant_id', TEST_RESTAURANT_ID)
    expect(bookings ?? []).toHaveLength(0)
    const { data: intents } = await supabase.from('payment_intents').select('status').eq('restaurant_id', TEST_RESTAURANT_ID)
    expect(intents?.map((i) => i.status)).toEqual(['cancelled'])
  })

  test('slot taken after payment: clear message and automatic refund', async ({ page, testRunId }) => {
    test.setTimeout(270_000)
    await walkToReviewNl(page, { partySize: 2, email: `e2e-taken-${testRunId}@e2e.thetafel.invalid` })

    // start-deposit re-checks availability itself, so the only way to lose the
    // slot AFTER paying is the small window between the payment and the booking
    // submit. Simulate it: someone else takes every table while the return page
    // is polling for the payment status.
    const civilDate = civilDateString(daysFromNowInAmsterdam(3))
    const { data: tables } = await adminClient().from('restaurant_tables').select('id').eq('restaurant_id', TEST_RESTAURANT_ID)
    let blockerGuestIds: string[] = []
    await page.route(/deposit-status/, async (route) => {
      if (blockerGuestIds.length === 0) {
        const blocker = await seedBookingsDay({
          restaurantId: TEST_RESTAURANT_ID,
          civilDate,
          bookings: [{ localTime: '19:00', partySize: 2, status: 'confirmed', tableIds: (tables ?? []).map((t) => t.id as string) }],
        })
        blockerGuestIds = blocker.guestIds
      }
      await route.continue()
    })

    await page.locator('[data-testid="r6-pay-ideal"]').click()
    const ret = page.locator('[data-testid="deposit-return"]')
    await expect(ret).toHaveAttribute('data-phase', 'slot_taken', { timeout: 30_000 })
    await expect(ret).toContainText('automatisch teruggestort')
    await page.screenshot({ path: `${EVIDENCE_DIR}/04-slot-taken-refunded.png`, fullPage: true })

    const supabase = adminClient()
    const { data: intents } = await supabase
      .from('payment_intents')
      .select('id, status, refunded_amount_cents')
      .eq('restaurant_id', TEST_RESTAURANT_ID)
    expect(intents).toHaveLength(1)
    expect(intents![0].status).toBe('refunded')
    expect(intents![0].refunded_amount_cents).toBe(2000)
    const { data: audit } = await supabase
      .from('consumer_audit_logs')
      .select('event_type')
      .eq('payment_intent_id', intents![0].id)
      .eq('event_type', 'deposit.refunded_slot_taken')
    expect(audit).toHaveLength(1)
    await cleanupSeededGuests(blockerGuestIds)
  })

  test('server re-validates the deposit: missing, wrong amount, reused intent', async ({ request }) => {
    test.setTimeout(180_000)
    const civil = civilDateString(daysFromNowInAmsterdam(3))
    const slotInstant = amsterdamWallClockToUtc(civil, '19:00:00').toISOString()
    const supabase = adminClient()
    const { data: zone } = await supabase.from('zones').select('id').eq('restaurant_id', TEST_RESTAURANT_ID).limit(1).single()
    const email = 'e2e-revalidate@e2e.thetafel.invalid'
    const base = {
      slug: '_e2e_test_restaurant',
      partySize: 2,
      date: civil,
      slotInstant,
      zoneId: null,
      selectedSlotZoneIds: [zone!.id],
      guest: { name: 'E2E Deposit Test', email, phone: '+31612345678', note: '' },
      allergies: '',
      occasion: '',
      requests: '',
      marketingConsent: false,
      locale: 'nl',
      turnstileToken: 'dev-bypass-token',
    }

    // 1. No deposit although one is required.
    const none = await request.post('/api/consumer/bookings/create', {
      data: { ...base, idempotencyKey: crypto.randomUUID() },
    })
    expect(none.status()).toBe(409)
    expect((await none.json()).error).toBe('deposit_required')

    // 2. Paid intent with the wrong amount (€5 instead of €20).
    const mk = async (amount: number, status: 'paid' | 'pending' = 'paid') => {
      const { data } = await supabase
        .from('payment_intents')
        .insert({
          restaurant_id: TEST_RESTAURANT_ID,
          purpose: 'deposit',
          amount_cents: amount,
          currency: 'EUR',
          status,
          provider: 'mollie',
          provider_payment_id: `tr_e2estub_ok_${crypto.randomUUID()}`,
          paid_at: status === 'paid' ? new Date().toISOString() : null,
          metadata: { slug: base.slug, partySize: 2, date: civil, slotInstant, guestEmail: email, guestName: 'E2E Deposit Test' },
        })
        .select('id')
        .single()
      return data!.id as string
    }
    const wrong = await request.post('/api/consumer/bookings/create', {
      data: { ...base, idempotencyKey: crypto.randomUUID(), depositIntentId: await mk(500) },
    })
    expect((await wrong.json()).errorDetail?.code).toBe('amount_mismatch')

    // 3. Unpaid intent.
    const pending = await request.post('/api/consumer/bookings/create', {
      data: { ...base, idempotencyKey: crypto.randomUUID(), depositIntentId: await mk(2000, 'pending') },
    })
    expect((await pending.json()).errorDetail?.code).toBe('not_paid')

    // 4. A valid intent works once, then is "already_used".
    const good = await mk(2000)
    const first = await request.post('/api/consumer/bookings/create', {
      data: { ...base, idempotencyKey: crypto.randomUUID(), depositIntentId: good },
    })
    expect((await first.json()).ok).toBe(true)
    const again = await request.post('/api/consumer/bookings/create', {
      data: { ...base, idempotencyKey: crypto.randomUUID(), depositIntentId: good },
    })
    expect(again.status()).toBe(409)
    // already_used (or the slot is now taken by the first booking) — never a second booking.
    const { data: bookings } = await supabase.from('bookings').select('id').eq('restaurant_id', TEST_RESTAURANT_ID)
    expect(bookings).toHaveLength(1)
  })

  test('orphan sweep: refunds paid deposits with no booking after 30 min, leaves the rest', async ({ request }) => {
    test.setTimeout(180_000)
    const supabase = adminClient()
    const mk = async (minutesAgo: number) => {
      const { data } = await supabase
        .from('payment_intents')
        .insert({
          restaurant_id: TEST_RESTAURANT_ID,
          purpose: 'deposit',
          amount_cents: 1500,
          currency: 'EUR',
          status: 'paid',
          provider: 'mollie',
          provider_payment_id: `tr_e2estub_ok_${crypto.randomUUID()}`,
          paid_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
          metadata: {},
        })
        .select('id')
        .single()
      return data!.id as string
    }
    const orphan = await mk(40)
    const fresh = await mk(5)
    const linked = await seedDepositBooking({ civilDate: civilDateString(daysFromNowInAmsterdam(5)), localTime: '19:00' })
    await supabase
      .from('payment_intents')
      .update({ paid_at: new Date(Date.now() - 90 * 60_000).toISOString() })
      .eq('id', linked.intentId)

    const res = await request.post(`/api/dev/orphan-deposits?restaurantId=${TEST_RESTAURANT_ID}`)
    expect(res.status()).toBe(200)
    expect(await res.json()).toMatchObject({ found: 1, refunded: 1, failed: 0 })

    const statusOf = async (id: string) =>
      (await supabase.from('payment_intents').select('status, refunded_amount_cents').eq('id', id).single()).data
    expect(await statusOf(orphan)).toMatchObject({ status: 'refunded', refunded_amount_cents: 1500 })
    expect(await statusOf(fresh)).toMatchObject({ status: 'paid' })
    expect(await statusOf(linked.intentId)).toMatchObject({ status: 'paid' })
    const { data: audit } = await supabase
      .from('consumer_audit_logs')
      .select('event_type')
      .eq('payment_intent_id', orphan)
      .eq('event_type', 'deposit.orphan_refunded')
    expect(audit).toHaveLength(1)
  })
})
