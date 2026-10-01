// Pure-function checks for the BATCH-6 money rules (no browser, no DB, no Mollie).
import { test, expect } from '@playwright/test'
import {
  claimIsActive,
  depositOutcomeFor,
  orderRefundEligibility,
  REFUND_CLAIM_TTL_MS,
} from '../../../lib/payments/refundRules'

test.describe('orderRefundEligibility', () => {
  test('paid completed / cancelled QR + takeaway orders are refundable', () => {
    for (const orderType of ['qr', 'takeaway']) {
      for (const status of ['completed', 'cancelled']) {
        expect(orderRefundEligibility({ status, paymentStatus: 'paid', orderType })).toEqual({ ok: true })
      }
    }
  })
  test('unpaid / open tab are rejected', () => {
    for (const paymentStatus of ['pending', 'open_tab']) {
      expect(orderRefundEligibility({ status: 'completed', paymentStatus, orderType: 'qr' })).toEqual({ ok: false, reason: 'not_paid' })
    }
  })
  test('already refunded is rejected by either marker', () => {
    expect(orderRefundEligibility({ status: 'refunded', paymentStatus: 'refunded', orderType: 'qr' })).toEqual({ ok: false, reason: 'already_refunded' })
    expect(orderRefundEligibility({ status: 'completed', paymentStatus: 'refunded', orderType: 'qr' })).toEqual({ ok: false, reason: 'already_refunded' })
  })
  test('orders still in the kitchen flow must be completed or cancelled first', () => {
    for (const status of ['pending', 'confirmed', 'preparing', 'ready', 'served']) {
      expect(orderRefundEligibility({ status, paymentStatus: 'paid', orderType: 'takeaway' })).toEqual({ ok: false, reason: 'not_refundable_status' })
    }
  })
  test('unknown order types are rejected', () => {
    expect(orderRefundEligibility({ status: 'completed', paymentStatus: 'paid', orderType: 'walk_in' })).toEqual({ ok: false, reason: 'not_refundable_type' })
  })
})

test.describe('double-refund claim', () => {
  const now = Date.parse('2026-10-01T12:00:00Z')
  test('a fresh claim blocks, a stale or missing one does not', () => {
    expect(claimIsActive(new Date(now - 5_000).toISOString(), now)).toBe(true)
    expect(claimIsActive(new Date(now - REFUND_CLAIM_TTL_MS - 1).toISOString(), now)).toBe(false)
    expect(claimIsActive(undefined, now)).toBe(false)
    expect(claimIsActive('garbage', now)).toBe(false)
  })
})

test.describe('depositOutcomeFor (product decision: attended never refunds)', () => {
  test('refund only on staff cancel and guest cancel inside the window', () => {
    expect(depositOutcomeFor('staff_cancel')).toBe('refund')
    expect(depositOutcomeFor('guest_cancel_in_window')).toBe('refund')
  })
  test('keep on late guest cancel, no-show and attended', () => {
    expect(depositOutcomeFor('guest_cancel_out_of_window')).toBe('keep')
    expect(depositOutcomeFor('no_show')).toBe('keep')
    expect(depositOutcomeFor('attended')).toBe('keep')
  })
})
