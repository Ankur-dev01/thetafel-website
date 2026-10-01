// lib/dashboard/bookings/depositState.ts
//
// Pure: the deposit row of a booking's delivery timeline.
//
//   not_required  no deposit on this booking
//   pending       deposit intent exists / expected but not paid yet
//   paid          paid and still held (deducted from the bill at the till)
//   failed        payment failed / abandoned
//   refunded      refunded to the guest
//   kept          paid and kept by the restaurant (no-show, or a guest cancel
//                 outside the free-cancellation window)
//   refund_failed booking cancelled with a refund owed, but Mollie never
//                 confirmed it — the owner/manager can retry
//
// There is no deposit-status column on bookings; this is derived from the
// intent status + how the booking ended.

export type DepositDeliveryState =
  | 'not_required'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'kept'
  | 'refund_failed';

export function deriveDepositDeliveryState(input: {
  amountCents: number | null;
  intentStatus: string | null;
  bookingStatus: string;
  cancelledBy: string | null;
  cancellationReason: string | null;
  attendedAt: string | null;
}): DepositDeliveryState {
  if (input.amountCents === null || input.amountCents <= 0) return 'not_required';
  const s = input.intentStatus;
  if (s === null) return 'pending';
  if (s === 'refunded' || s === 'partially_refunded') return 'refunded';
  if (s === 'failed' || s === 'cancelled') return 'failed';
  if (s !== 'paid') return 'pending';

  if (input.bookingStatus === 'no_show') return 'kept';
  if (input.bookingStatus === 'cancelled') {
    // Cancelled after the guest was marked attended: the deposit was already
    // deducted from the bill, nothing is owed back.
    if (input.attendedAt) return 'paid';
    if (input.cancelledBy === 'guest') {
      return input.cancellationReason === 'cancellable_full_refund' ? 'refund_failed' : 'kept';
    }
    return 'refund_failed'; // restaurant cancel: always a full refund
  }
  return 'paid';
}

/** The retry-refund button shows only for this state. */
export function canRetryDepositRefund(state: DepositDeliveryState): boolean {
  return state === 'refund_failed';
}
