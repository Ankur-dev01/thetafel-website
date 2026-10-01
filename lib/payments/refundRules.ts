// lib/payments/refundRules.ts
//
// Pure refund rules (no DB, no Mollie) shared by the order-refund route, the
// deposit refund paths (staff cancel, guest cancel, slot-taken, orphan
// cron) and their tests.

/** A refund claim older than this is treated as abandoned (crashed request). */
export const REFUND_CLAIM_TTL_MS = 2 * 60_000;

export function claimIsActive(claimedAtIso: unknown, nowMs: number): boolean {
  if (typeof claimedAtIso !== 'string') return false;
  const t = Date.parse(claimedAtIso);
  if (!Number.isFinite(t)) return false;
  return nowMs - t < REFUND_CLAIM_TTL_MS;
}

export type OrderRefundEligibility =
  | { ok: true }
  | { ok: false; reason: 'already_refunded' | 'not_paid' | 'not_refundable_type' | 'not_refundable_status' };

/**
 * Paid QR / takeaway orders only, once the order is finished: `completed`, or
 * `cancelled` (the cancel route leaves payment_status untouched on purpose so
 * the money can be returned afterwards). An order still in the kitchen flow
 * has to be completed or cancelled first. `payment_status` is the monotonic
 * marker (pending → paid → refunded).
 */
export function orderRefundEligibility(input: {
  status: string;
  paymentStatus: string;
  orderType: string;
}): OrderRefundEligibility {
  if (input.status === 'refunded' || input.paymentStatus === 'refunded') {
    return { ok: false, reason: 'already_refunded' };
  }
  if (input.orderType !== 'qr' && input.orderType !== 'takeaway') {
    return { ok: false, reason: 'not_refundable_type' };
  }
  if (input.paymentStatus !== 'paid') return { ok: false, reason: 'not_paid' };
  if (input.status !== 'completed' && input.status !== 'cancelled') {
    return { ok: false, reason: 'not_refundable_status' };
  }
  return { ok: true };
}

export type DepositAction =
  | 'staff_cancel'
  | 'guest_cancel_in_window'
  | 'guest_cancel_out_of_window'
  | 'no_show'
  | 'attended';

export type DepositOutcome = 'refund' | 'keep';

/**
 * Product decision (BATCH-6): the deposit is refunded ONLY on a restaurant
 * cancel (always full) or a guest cancel inside the free-cancellation window.
 * Attended → deducted from the bill at the till (never a Mollie refund).
 * No-show / late guest cancel → the restaurant keeps it.
 */
export function depositOutcomeFor(action: DepositAction): DepositOutcome {
  switch (action) {
    case 'staff_cancel':
    case 'guest_cancel_in_window':
      return 'refund';
    case 'guest_cancel_out_of_window':
    case 'no_show':
    case 'attended':
      return 'keep';
  }
}
