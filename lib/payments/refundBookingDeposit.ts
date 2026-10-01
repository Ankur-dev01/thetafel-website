// lib/payments/refundBookingDeposit.ts
//
// Refund a booking's paid deposit through the shared refund machinery
// (refundPaidIntent: claim → Mollie → persist). Used by staff cancel, guest
// cancel inside the window, and the dashboard's "retry refund" action.
// Never called for "attended" (the deposit is deducted at the till) or
// no-show (the restaurant keeps it) — see depositOutcomeFor in refundRules.

import 'server-only';
import type { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { refundPaidIntent } from './refundIntent';
import { resolveDepositForBooking } from './resolveDeposit';

type Admin = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>;

export type BookingDepositRefund =
  | { status: 'not_applicable' }
  | { status: 'already_refunded'; amountCents: number; currency: string }
  | { status: 'in_progress' }
  | { status: 'refunded'; refundId: string; amountCents: number; currency: string }
  | { status: 'refund_failed'; amountCents: number; currency: string; failure: string; message?: string };

export async function refundBookingDeposit(
  admin: Admin,
  params: { bookingId: string; restaurantId: string; bookingRef: string },
): Promise<BookingDepositRefund> {
  const deposit = await resolveDepositForBooking(params.bookingId, admin);
  if (!deposit || deposit.status === 'pending' || deposit.status === 'failed' || deposit.status === 'cancelled') {
    return { status: 'not_applicable' };
  }
  if (deposit.status === 'refunded' || deposit.status === 'partially_refunded') {
    return { status: 'already_refunded', amountCents: deposit.amountCents, currency: deposit.currency };
  }

  const result = await refundPaidIntent(admin, {
    intentId: deposit.intentId,
    restaurantId: params.restaurantId,
    description: `Deposit refund — booking ${params.bookingRef}`,
  });

  if (result.ok) {
    return { status: 'refunded', refundId: result.refundId, amountCents: result.amountCents, currency: result.currency };
  }
  if (result.reason === 'already_refunded') {
    return { status: 'already_refunded', amountCents: deposit.amountCents, currency: deposit.currency };
  }
  if (result.reason === 'in_progress') return { status: 'in_progress' };
  if (result.reason === 'not_paid' || result.reason === 'not_found') return { status: 'not_applicable' };
  return {
    status: 'refund_failed',
    amountCents: deposit.amountCents,
    currency: deposit.currency,
    failure: result.reason,
    message: result.message,
  };
}
