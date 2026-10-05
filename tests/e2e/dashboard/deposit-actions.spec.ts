import { test, expect } from '../fixtures/base'
import { mkdirSync } from 'node:fs'
import { adminClient, wipeTestRestaurant, TEST_RESTAURANT_ID } from '../fixtures/test-restaurant'
import { signInAsTestOwner } from '../fixtures/dashboard-auth'
import { ensureRoleAccounts, signInAs } from '../fixtures/role-accounts'
import { playwrightBaseUrl } from '../fixtures/baseUrl'
import {
  seedDepositBooking,
  pastSlotAmsterdam,
  resendTestEmail,
  deleteGuests,
  enableDepositRule,
} from '../fixtures/deposit-fixtures'
import { civilDateString, daysFromNowInAmsterdam } from '../fixtures/booking-wizard'
import { seedBookingsDay, cleanupSeededGuests } from '../fixtures/seed-bookings-day'

// BATCH-6 D6.3 — deposits, dashboard side. Payments are non-production stubs
// (tr_e2estub_*): nothing here reaches Mollie. Guest emails use
// delivered+<label>@resend.dev so Resend accepts them without delivering to
// anyone real.

const EVIDENCE_DIR = 'test-results/batch6'
mkdirSync(EVIDENCE_DIR, { recursive: true })

const futureDate = () => civilDateString(daysFromNowInAmsterdam(5))
const detailUrl = (civilDate: string, bookingId: string) => `/dashboard/bookings?date=${civilDate}&booking=${bookingId}`

async function intentOf(id: string) {
  const { data } = await adminClient()
    .from('payment_intents')
    .select('status, refunded_amount_cents, refunded_at, metadata')
    .eq('id', id)
    .single()
  return data
}

async function dashAudit(bookingId: string, eventType: string) {
  const { data } = await adminClient()
    .from('dashboard_audit_logs')
    .select('event_type, event_data')
    .eq('booking_id', bookingId)
    .eq('event_type', eventType)
  return data ?? []
}

async function emailAudit(bookingId: string, templateKey: string) {
  const { data } = await adminClient()
    .from('consumer_audit_logs')
    .select('event_type, event_data')
    .eq('booking_id', bookingId)
    .in('event_type', ['email.sent', 'email.send_failed'])
  return (data ?? []).filter((r) => (r.event_data as { templateKey?: string }).templateKey === templateKey)
}

test.describe('deposit actions (dashboard)', () => {
  const guestIds: string[] = []
  test.afterEach(async () => {
    await wipeTestRestaurant()
    await deleteGuests(guestIds.splice(0))
  })

  test('staff cancel: real amount + 1–3 days copy, full refund, guest email', async ({ page, testRunId }) => {
    test.setTimeout(270_000)
    await wipeTestRestaurant()
    const date = futureDate()
    const seeded = await seedDepositBooking({ civilDate: date, localTime: '19:00', guestEmail: resendTestEmail(`cancel-${testRunId}`) })
    guestIds.push(seeded.guestId)

    await signInAsTestOwner(page)
    await page.goto(detailUrl(date, seeded.bookingId))
    await expect(page.locator('[data-testid="detail-deposit-deduct"]:visible')).toContainText('verrekenen met de rekening')
    await page.screenshot({ path: `${EVIDENCE_DIR}/10-detail-deduct-from-bill.png` })

    await page.locator('[data-testid="detail-cancel"]:visible').click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog.locator('[data-testid="cancel-dialog-deposit"]')).toContainText('20,00')
    await expect(dialog).toContainText('volledig terug')
    await expect(dialog).toContainText('Terugbetaling duurt 1–3 werkdagen via Mollie.')
    await expect(dialog).toContainText('annuleringsmail')
    await expect(dialog).not.toContainText('Automatische terugbetaling komt later')
    await page.screenshot({ path: `${EVIDENCE_DIR}/11-staff-cancel-dialog.png` })

    await dialog.getByRole('button', { name: 'Ja, annuleer' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0, { timeout: 15_000 })

    await expect(async () => {
      const intent = await intentOf(seeded.intentId)
      expect(intent?.status).toBe('refunded')
      expect(intent?.refunded_amount_cents).toBe(2000)
    }).toPass({ timeout: 15_000 })
    const { data: booking } = await adminClient().from('bookings').select('status, cancelled_by').eq('id', seeded.bookingId).single()
    expect(booking).toMatchObject({ status: 'cancelled', cancelled_by: 'restaurant' })
    expect((await dashAudit(seeded.bookingId, 'deposit.refunded')).length).toBe(1)

    await expect(page.locator('[data-testid="detail-body-desktop"]:visible')).toContainText('Teruggestort')
    await page.screenshot({ path: `${EVIDENCE_DIR}/12-staff-cancel-refunded.png` })

    // Guest email: cancellation email carrying the refund (sent, not skipped).
    await expect(async () => {
      const rows = await emailAudit(seeded.bookingId, 'booking.cancellation')
      expect(rows.length).toBe(1)
      expect(rows[0].event_type).toBe('email.sent')
    }).toPass({ timeout: 20_000 })
  })

  test('staff cancel without a deposit: no refund copy, no guest email (as before)', async ({ page }) => {
    test.setTimeout(270_000)
    await wipeTestRestaurant()
    const date = futureDate()
    const seeded = await seedBookingsDay({
      restaurantId: TEST_RESTAURANT_ID,
      civilDate: date,
      bookings: [{ localTime: '19:00', partySize: 2, status: 'confirmed' }],
    })
    await signInAsTestOwner(page)
    await page.goto(detailUrl(date, seeded.bookingIds[0]))
    await page.locator('[data-testid="detail-cancel"]:visible').click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toContainText('geen automatische mail')
    await expect(dialog.locator('[data-testid="cancel-dialog-deposit"]')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Ja, annuleer' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0, { timeout: 15_000 })
    const { data: emails } = await adminClient().from('consumer_audit_logs').select('id').eq('booking_id', seeded.bookingIds[0]).in('event_type', ['email.sent', 'email.send_failed'])
    expect(emails ?? []).toHaveLength(0)
    await cleanupSeededGuests(seeded.guestIds)
  })

  test('staff cancel with a failing refund: booking cancelled, "Refund failed" + retry works', async ({ page }) => {
    test.setTimeout(270_000)
    await wipeTestRestaurant()
    const date = futureDate()
    const seeded = await seedDepositBooking({ civilDate: date, localTime: '19:00', refundFails: true })
    guestIds.push(seeded.guestId)

    await signInAsTestOwner(page)
    await page.goto(detailUrl(date, seeded.bookingId))
    await page.locator('[data-testid="detail-cancel"]:visible').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Ja, annuleer' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0, { timeout: 15_000 })

    const detail = page.locator('[data-testid="detail-body-desktop"]:visible')
    await expect(detail).toContainText('Terugbetaling mislukt')
    await expect(page.locator('[data-testid="detail-action-error"]:visible')).toContainText('terugbetaling van de aanbetaling is mislukt')
    await page.screenshot({ path: `${EVIDENCE_DIR}/13-refund-failed-retry.png` })

    // Nothing written except an audit row: intent still paid, no email.
    const intent = await intentOf(seeded.intentId)
    expect(intent?.status).toBe('paid')
    expect(intent?.refunded_amount_cents).toBe(0)
    expect((await dashAudit(seeded.bookingId, 'deposit.refund_failed')).length).toBe(1)
    expect((await dashAudit(seeded.bookingId, 'deposit.refunded')).length).toBe(0)

    // Retry (still failing) stays retryable ...
    const retry = page.locator('[data-testid="detail-deposit-retry-refund"]:visible')
    await retry.click()
    await expect(detail).toContainText('Terugbetaling mislukt — probeer het later opnieuw', { timeout: 30_000 })
    await expect(retry).toBeEnabled()

    // ... and succeeds once Mollie is healthy again (swap the stub id to a good one).
    await adminClient().from('payment_intents').update({ provider_payment_id: `tr_e2estub_ok_${crypto.randomUUID()}` }).eq('id', seeded.intentId)
    await retry.click()
    await expect(async () => {
      expect((await intentOf(seeded.intentId))?.status).toBe('refunded')
    }).toPass({ timeout: 15_000 })
    await expect(page.locator('[data-testid="detail-deposit-retry-refund"]:visible')).toHaveCount(0)
  })

  test('retry refund is owner/manager only (service gets 403)', async ({ page, playwright }) => {
    test.setTimeout(360_000)
    await wipeTestRestaurant()
    const ctx = await playwright.request.newContext({ baseURL: playwrightBaseUrl() })
    try {
      await ensureRoleAccounts(ctx)
    } finally {
      await ctx.dispose()
    }
    const seeded = await seedDepositBooking({ civilDate: futureDate(), localTime: '19:00', status: 'cancelled' })
    guestIds.push(seeded.guestId)
    await signInAs(page, 'service')
    const res = await page.request.post(`/api/dashboard/bookings/${seeded.bookingId}/deposit-refund`)
    expect(res.status()).toBe(403)
    expect((await intentOf(seeded.intentId))?.status).toBe('paid')
  })

  test('no-show: deposit kept, dialog says so, audit + guest email', async ({ page, testRunId }) => {
    test.setTimeout(270_000)
    await wipeTestRestaurant()
    const past = pastSlotAmsterdam(2)
    const seeded = await seedDepositBooking({ civilDate: past.civilDate, localTime: past.localTime, guestEmail: resendTestEmail(`noshow-${testRunId}`) })
    guestIds.push(seeded.guestId)

    await signInAsTestOwner(page)
    await page.goto(detailUrl(past.civilDate, seeded.bookingId))
    await page.locator('[data-testid="detail-mark-noshow"]:visible').click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog.locator('[data-testid="noshow-dialog-deposit"]')).toContainText('blijft bij het restaurant')
    await expect(dialog).toContainText('20,00')
    await page.screenshot({ path: `${EVIDENCE_DIR}/14-noshow-dialog.png` })
    await dialog.getByRole('button', { name: 'Ja, no-show' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0, { timeout: 15_000 })

    await expect(async () => {
      const { data } = await adminClient().from('bookings').select('status').eq('id', seeded.bookingId).single()
      expect(data?.status).toBe('no_show')
    }).toPass({ timeout: 15_000 })
    const intent = await intentOf(seeded.intentId)
    expect(intent?.status).toBe('paid') // kept — never refunded
    expect(intent?.refunded_amount_cents).toBe(0)
    expect((await dashAudit(seeded.bookingId, 'deposit.kept_no_show')).length).toBe(1)
    await expect(page.locator('[data-testid="detail-body-desktop"]:visible')).toContainText('Ingehouden')
    await page.screenshot({ path: `${EVIDENCE_DIR}/15-noshow-kept.png` })

    await expect(async () => {
      const rows = await emailAudit(seeded.bookingId, 'booking.no_show_deposit_kept')
      expect(rows.length).toBe(1)
      expect(rows[0].event_type).toBe('email.sent')
    }).toPass({ timeout: 20_000 })
  })

  test('no-show without a deposit stays a one-click action (no dialog)', async ({ page }) => {
    test.setTimeout(270_000)
    await wipeTestRestaurant()
    const past = pastSlotAmsterdam(2)
    const seeded = await seedBookingsDay({
      restaurantId: TEST_RESTAURANT_ID,
      civilDate: past.civilDate,
      bookings: [{ localTime: past.localTime, partySize: 2, status: 'confirmed' }],
    })
    await signInAsTestOwner(page)
    await page.goto(detailUrl(past.civilDate, seeded.bookingIds[0]))
    await page.locator('[data-testid="detail-mark-noshow"]:visible').click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(async () => {
      const { data } = await adminClient().from('bookings').select('status').eq('id', seeded.bookingIds[0]).single()
      expect(data?.status).toBe('no_show')
    }).toPass({ timeout: 15_000 })
    await cleanupSeededGuests(seeded.guestIds)
  })

  test('attended: NO money action, deposit stays paid, "deduct from the bill" shown (detail + Today)', async ({ page }) => {
    test.setTimeout(270_000)
    await wipeTestRestaurant()
    // Slot a few minutes ago today so it shows on the Today timeline.
    const past = pastSlotAmsterdam(0.1)
    const seeded = await seedDepositBooking({ civilDate: past.civilDate, localTime: past.localTime })
    guestIds.push(seeded.guestId)

    await signInAsTestOwner(page)
    await page.goto('/dashboard')
    await expect(page.locator('[data-testid="timeline-deposit-deduct"]').first()).toContainText('Aanbetaling')
    await expect(page.locator('[data-testid="timeline-deposit-deduct"]').first()).toContainText('verrekenen met de rekening')
    await page.screenshot({ path: `${EVIDENCE_DIR}/16-today-deduct-from-bill.png` })

    await page.goto(detailUrl(past.civilDate, seeded.bookingId))
    await page.locator('[data-testid="detail-mark-attended"]:visible').click()
    await expect(async () => {
      const { data } = await adminClient().from('bookings').select('status').eq('id', seeded.bookingId).single()
      expect(data?.status).toBe('attended')
    }).toPass({ timeout: 15_000 })

    const intent = await intentOf(seeded.intentId)
    expect(intent?.status).toBe('paid')
    expect(intent?.refunded_amount_cents).toBe(0)
    await expect(page.locator('[data-testid="detail-deposit-deduct"]:visible')).toContainText('verrekenen met de rekening')
    expect((await dashAudit(seeded.bookingId, 'deposit.refunded')).length).toBe(0)
  })

  test('guest cancel inside the window refunds; outside the window keeps the deposit', async ({ request }) => {
    test.setTimeout(270_000)
    await wipeTestRestaurant()
    const restore = await enableDepositRule({ amountCentsPerGuest: 1000, threshold: 2 })
    try {
      const inWindow = await seedDepositBooking({ civilDate: futureDate(), localTime: '19:00', guestEmail: resendTestEmail(`guest-in-${Date.now()}`) })
      // Outside the 24h free-cancellation window at ANY time of day: a slot 12h
      // from now, expressed in Amsterdam wall-clock time.
      const soon = pastSlotAmsterdam(-12)
      const outWindow = await seedDepositBooking({
        civilDate: soon.civilDate,
        localTime: soon.localTime,
        guestEmail: resendTestEmail(`guest-out-${Date.now()}`),
      })
      guestIds.push(inWindow.guestId, outWindow.guestId)

      const cancel = (token: string) =>
        request.post('/api/v1/public/_e2e_test_restaurant/book/cancel', { data: { slug: '_e2e_test_restaurant', token, turnstileToken: 'dev-bypass-token', idempotencyKey: crypto.randomUUID() } })

      const a = await cancel(inWindow.token)
      expect(await a.json()).toMatchObject({ ok: true, refundStatus: 'refunded', refundCents: 2000 })
      expect(await intentOf(inWindow.intentId)).toMatchObject({ status: 'refunded', refunded_amount_cents: 2000 })

      const b = await cancel(outWindow.token)
      const bj = await b.json()
      // Slot 12h away: cancellable, but inside the 24h window -> no refund.
      expect(bj).toMatchObject({ ok: true, refundStatus: 'not_applicable', refundCents: 0 })
      expect(await intentOf(outWindow.intentId)).toMatchObject({ status: 'paid', refunded_amount_cents: 0 })
    } finally {
      await restore()
    }
  })

  test('Today alert counts only bookings whose linked deposit is unpaid (legacy + paid do not)', async ({ page }) => {
    test.setTimeout(270_000)
    await wipeTestRestaurant()
    const soon = new Date(Date.now() + 26 * 3_600_000)
    const civil = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(soon)
    const hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hour12: false }).format(soon)

    // paid deposit + legacy row (amount, no intent) → no alert
    const paid = await seedDepositBooking({ civilDate: civil, localTime: hm })
    guestIds.push(paid.guestId)
    const legacy = await seedBookingsDay({
      restaurantId: TEST_RESTAURANT_ID,
      civilDate: civil,
      bookings: [{ localTime: hm, partySize: 2, status: 'confirmed', depositAmountCents: 2500, tableIds: [] }],
    })
    await signInAsTestOwner(page)
    await page.goto('/dashboard')
    await expect(page.getByText('wacht op aanbetaling')).toHaveCount(0)

    // an unpaid linked deposit → alert (1)
    const pending = await seedDepositBooking({ civilDate: civil, localTime: hm, intentStatus: 'paid' })
    guestIds.push(pending.guestId)
    await adminClient().from('payment_intents').update({ status: 'pending', paid_at: null }).eq('id', pending.intentId)
    await page.goto('/dashboard')
    await expect(page.getByText(/1 reservering wacht op aanbetaling/)).toBeVisible()
    await cleanupSeededGuests(legacy.guestIds)
  })
})
