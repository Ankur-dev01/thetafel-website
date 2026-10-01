// Pure-function checks for the BATCH-6 deposit rules (no browser, no DB, no Mollie).
import { test, expect } from '@playwright/test'
import { computeDepositAmountCents, depositApplies } from '../../../lib/booking/deposit'
import { checkDepositIntent, type DepositIntentRow } from '../../../lib/booking/depositIntentRules'
import { decideCancellation } from '../../../lib/booking/cancellation'
import { mapMollieStatusToIntentStatus } from '../../../lib/payments/mollieStatus'
import type { BookingConfig } from '../../../lib/booking/types'

function config(over: Partial<BookingConfig> = {}): BookingConfig {
  return {
    noShowPrepaidEnabled: true,
    noShowPrepaidAmountCents: 1000,
    noShowPrepaidCurrency: 'EUR',
    noShowPrepaidThreshold: 4,
    noShowPrepaidWindow: null,
    mollieConnected: true,
    ...over,
  } as BookingConfig
}

test.describe('deposit required?', () => {
  test('enabled + amount + connected + party >= threshold', () => {
    expect(depositApplies(config(), 4)).toBe(true)
    expect(depositApplies(config(), 3)).toBe(false)
  })
  test('threshold null = every booking', () => {
    expect(depositApplies(config({ noShowPrepaidThreshold: null }), 1)).toBe(true)
  })
  test('disabled, no amount, or no usable Mollie connection = no deposit', () => {
    expect(depositApplies(config({ noShowPrepaidEnabled: false }), 6)).toBe(false)
    expect(depositApplies(config({ noShowPrepaidAmountCents: null }), 6)).toBe(false)
    expect(depositApplies(config({ noShowPrepaidAmountCents: 0 }), 6)).toBe(false)
    expect(depositApplies(config({ mollieConnected: false }), 6)).toBe(false)
  })
  test('day/time window is respected when configured (Europe/Amsterdam)', () => {
    // 2026-10-10 is a Saturday (ISO 6); 19:00 local = 17:00Z in CEST.
    const win = { days: [5, 6], startTime: '18:00', endTime: '23:00' }
    expect(depositApplies(config({ noShowPrepaidWindow: win }), 4, '2026-10-10T17:00:00.000Z')).toBe(true)
    expect(depositApplies(config({ noShowPrepaidWindow: win }), 4, '2026-10-11T17:00:00.000Z')).toBe(false) // Sunday
    expect(depositApplies(config({ noShowPrepaidWindow: win }), 4, '2026-10-10T12:00:00.000Z')).toBe(false) // 14:00
  })
})

test.describe('deposit amount', () => {
  test('per guest × party size, never client-provided', () => {
    expect(computeDepositAmountCents(config({ noShowPrepaidAmountCents: 1250 }), 4)).toBe(5000)
    expect(computeDepositAmountCents(config({ noShowPrepaidAmountCents: null }), 4)).toBe(0)
  })
})

test.describe('checkDepositIntent', () => {
  const slot = '2026-10-10T17:00:00.000Z'
  const intent: DepositIntentRow = {
    id: 'i1',
    restaurant_id: 'r1',
    purpose: 'deposit',
    status: 'paid',
    amount_cents: 2000,
    currency: 'EUR',
    metadata: { slotInstant: slot, partySize: 2, guestEmail: 'A@b.nl' },
  }
  const exp = { restaurantId: 'r1', expectedAmountCents: 2000, currency: 'EUR', partySize: 2, slotInstant: slot, guestEmail: 'a@b.nl', alreadyLinked: false }

  test('valid intent passes', () => {
    expect(checkDepositIntent(intent, exp)).toEqual({ ok: true })
  })
  test('each mismatch is rejected with its own reason', () => {
    expect(checkDepositIntent({ ...intent, restaurant_id: 'r2' }, exp)).toEqual({ ok: false, reason: 'wrong_restaurant' })
    expect(checkDepositIntent({ ...intent, purpose: 'qr_order' }, exp)).toEqual({ ok: false, reason: 'wrong_purpose' })
    expect(checkDepositIntent({ ...intent, status: 'pending' }, exp)).toEqual({ ok: false, reason: 'not_paid' })
    expect(checkDepositIntent({ ...intent, status: 'refunded' }, exp)).toEqual({ ok: false, reason: 'not_paid' })
    expect(checkDepositIntent({ ...intent, amount_cents: 500 }, exp)).toEqual({ ok: false, reason: 'amount_mismatch' })
    expect(checkDepositIntent(intent, { ...exp, partySize: 3 })).toEqual({ ok: false, reason: 'booking_mismatch' })
    expect(checkDepositIntent(intent, { ...exp, guestEmail: 'x@y.nl' })).toEqual({ ok: false, reason: 'booking_mismatch' })
    expect(checkDepositIntent(intent, { ...exp, slotInstant: '2026-10-10T18:00:00.000Z' })).toEqual({ ok: false, reason: 'booking_mismatch' })
  })
  test('unused: linked booking or backfilled metadata blocks reuse', () => {
    expect(checkDepositIntent(intent, { ...exp, alreadyLinked: true })).toEqual({ ok: false, reason: 'already_used' })
    expect(checkDepositIntent({ ...intent, metadata: { ...intent.metadata, booking_id: 'b1' } }, exp)).toEqual({ ok: false, reason: 'already_used' })
  })
})

test.describe('guest cancellation refund window (24h)', () => {
  const slot = new Date('2026-10-10T17:00:00Z')
  const base = { bookingStatus: 'confirmed', slotTimeUtc: slot, depositAmountCents: 2000, depositCurrency: 'EUR' }
  test('in window → full refund; out of window → none', () => {
    const inWin = decideCancellation({ ...base, now: new Date('2026-10-08T12:00:00Z') })
    expect(inWin.withinRefundWindow).toBe(true)
    expect(inWin.refundCents).toBe(2000)
    const out = decideCancellation({ ...base, now: new Date('2026-10-10T10:00:00Z') })
    expect(out.withinRefundWindow).toBe(false)
    expect(out.refundCents).toBe(0)
  })
  test('attended / no-show / cancelled bookings cannot be cancelled by the guest', () => {
    for (const bookingStatus of ['attended', 'no_show', 'cancelled']) {
      expect(decideCancellation({ ...base, bookingStatus, now: new Date('2026-10-08T12:00:00Z') }).cancellable).toBe(false)
    }
  })
})

test.describe('Mollie status mapping', () => {
  test('final states map, in-flight states do not', () => {
    expect(mapMollieStatusToIntentStatus('paid')).toBe('paid')
    expect(mapMollieStatusToIntentStatus('failed')).toBe('failed')
    expect(mapMollieStatusToIntentStatus('expired')).toBe('failed')
    expect(mapMollieStatusToIntentStatus('canceled')).toBe('cancelled')
    for (const s of ['open', 'pending', 'authorized']) expect(mapMollieStatusToIntentStatus(s)).toBeNull()
  })
})

import { deriveDepositDeliveryState } from '../../../lib/dashboard/bookings/depositState'

test.describe('deposit delivery state (dashboard timeline)', () => {
  const base = { amountCents: 2000, intentStatus: 'paid', bookingStatus: 'confirmed', cancelledBy: null, cancellationReason: null, attendedAt: null }
  test('paid / pending / failed / refunded', () => {
    expect(deriveDepositDeliveryState(base)).toBe('paid')
    expect(deriveDepositDeliveryState({ ...base, intentStatus: null })).toBe('pending')
    expect(deriveDepositDeliveryState({ ...base, intentStatus: 'failed' })).toBe('failed')
    expect(deriveDepositDeliveryState({ ...base, intentStatus: 'refunded' })).toBe('refunded')
    expect(deriveDepositDeliveryState({ ...base, amountCents: null })).toBe('not_required')
  })
  test('no-show keeps the deposit; attended keeps it paid (deducted at the till)', () => {
    expect(deriveDepositDeliveryState({ ...base, bookingStatus: 'no_show' })).toBe('kept')
    expect(deriveDepositDeliveryState({ ...base, bookingStatus: 'attended' })).toBe('paid')
  })
  test('cancelled: staff cancel owes a refund, guest cancel depends on the window', () => {
    const cancelled = { ...base, bookingStatus: 'cancelled' }
    expect(deriveDepositDeliveryState({ ...cancelled, cancelledBy: 'restaurant' })).toBe('refund_failed')
    expect(deriveDepositDeliveryState({ ...cancelled, cancelledBy: 'guest', cancellationReason: 'cancellable_full_refund' })).toBe('refund_failed')
    expect(deriveDepositDeliveryState({ ...cancelled, cancelledBy: 'guest', cancellationReason: 'cancellable_no_refund_past_deadline' })).toBe('kept')
    expect(deriveDepositDeliveryState({ ...cancelled, cancelledBy: 'restaurant', attendedAt: '2026-10-01T10:00:00Z' })).toBe('paid')
    expect(deriveDepositDeliveryState({ ...cancelled, cancelledBy: 'restaurant', intentStatus: 'refunded' })).toBe('refunded')
  })
})
