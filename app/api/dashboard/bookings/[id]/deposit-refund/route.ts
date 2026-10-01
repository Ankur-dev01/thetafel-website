// app/api/dashboard/bookings/[id]/deposit-refund/route.ts
//
// POST /api/dashboard/bookings/{id}/deposit-refund
//
// Retry of a deposit refund that failed when the booking was cancelled
// (D6.3). Owner/manager only (booking.refund_deposit). Eligible only when the
// booking is cancelled with a refund owed (restaurant cancel, or a guest
// cancel inside the free-cancellation window), was not already attended, and
// the deposit intent is still 'paid'. Same machinery as every other refund:
// claim → Mollie → persist; a second click gets 409; on failure only an audit
// row is written and the call stays retryable.

import { selectActingRestaurant } from '@/lib/dashboard/staff/actingRestaurant';
import { after, NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed';
import { dashboardMutationRateLimit } from '@/lib/dashboard/rateLimit';
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit';
import { invalidateConsumerPage } from '@/lib/consumer/cache';
import { refundBookingDeposit } from '@/lib/payments/refundBookingDeposit';
import { resolveDepositForBooking } from '@/lib/payments/resolveDeposit';
import { deriveDepositDeliveryState, canRetryDepositRefund } from '@/lib/dashboard/bookings/depositState';
import { sendDepositRefundedEmail } from '@/lib/consumer/notifications/dispatchDepositEmails';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = await ctx.params;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401, headers: NO_STORE });
  }

  const rl = await dashboardMutationRateLimit(user.id);
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter ?? 60), ...NO_STORE } },
    );
  }

  const { data: restaurant, error: restaurantError } = await selectActingRestaurant(supabase, user.id, 'id, slug');
  if (restaurantError || !restaurant) {
    return NextResponse.json({ error: 'restaurant_not_found' }, { status: 404, headers: NO_STORE });
  }

  const guard = await assertDashboardWriteAllowed(restaurant.id, 'booking.refund_deposit');
  if (!guard.ok) {
    return NextResponse.json({ error: guard.reason }, { status: guard.httpStatus, headers: NO_STORE });
  }

  const { data: booking } = await supabase
    .from('bookings')
    .select('id, status, booking_ref, deposit_amount_cents, deposit_intent_id, cancelled_by, cancellation_reason, attended_at')
    .eq('id', bookingId)
    .eq('restaurant_id', restaurant.id)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE });
  }

  const admin = await createSupabaseServerClientAdmin();
  const deposit = await resolveDepositForBooking(bookingId, admin);
  if (!deposit) {
    return NextResponse.json({ error: 'no_deposit' }, { status: 409, headers: NO_STORE });
  }
  if (deposit.status === 'refunded' || deposit.status === 'partially_refunded') {
    return NextResponse.json({ error: 'already_refunded' }, { status: 409, headers: NO_STORE });
  }

  const state = deriveDepositDeliveryState({
    amountCents: booking.deposit_amount_cents,
    intentStatus: deposit.status,
    bookingStatus: booking.status,
    cancelledBy: booking.cancelled_by,
    cancellationReason: booking.cancellation_reason,
    attendedAt: booking.attended_at,
  });
  if (!canRetryDepositRefund(state)) {
    return NextResponse.json({ error: 'not_refundable' }, { status: 409, headers: NO_STORE });
  }

  const refund = await refundBookingDeposit(admin, {
    bookingId,
    restaurantId: restaurant.id,
    bookingRef: booking.booking_ref,
  });

  if (refund.status === 'refunded') {
    await dashboardAudit({
      restaurantId: restaurant.id,
      staffId: guard.staff.id,
      eventType: 'deposit.refunded',
      eventData: { reason: 'retry_after_failure', amount_cents: refund.amountCents, mollie_refund_id: refund.refundId },
      bookingId,
      paymentIntentId: deposit.intentId,
    });
    after(async () => {
      try {
        await sendDepositRefundedEmail(bookingId, refund);
      } catch (err) {
        console.error('[bookings/deposit-refund] refund email failed', err);
      }
    });
    invalidateConsumerPage(restaurant.slug);
    return NextResponse.json({ ok: true, deposit: { status: 'refunded' } }, { status: 200, headers: NO_STORE });
  }

  if (refund.status === 'already_refunded') {
    return NextResponse.json({ error: 'already_refunded' }, { status: 409, headers: NO_STORE });
  }
  if (refund.status === 'in_progress') {
    return NextResponse.json({ error: 'refund_in_progress' }, { status: 409, headers: NO_STORE });
  }
  if (refund.status === 'not_applicable') {
    return NextResponse.json({ error: 'not_refundable' }, { status: 409, headers: NO_STORE });
  }

  await dashboardAudit({
    restaurantId: restaurant.id,
    staffId: guard.staff.id,
    eventType: 'deposit.refund_failed',
    eventData: { reason: 'retry_after_failure', failure: refund.failure, message: refund.message ?? null },
    bookingId,
    paymentIntentId: deposit.intentId,
  });
  return NextResponse.json({ error: 'refund_failed' }, { status: 502, headers: NO_STORE });
}
