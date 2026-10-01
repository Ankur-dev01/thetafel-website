// app/api/dashboard/bookings/[id]/cancel/route.ts
//
// POST /api/dashboard/bookings/{id}/cancel
// Body: { reason?: string }
//
// Cancels a booking from staff-side. If a PAID deposit is linked
// (bookings.deposit_intent_id) it is ALWAYS refunded in full (D6.3) through
// the shared refund machinery, AFTER the status flip and only ever marked
// refunded once Mollie confirms. A failed refund leaves the booking cancelled
// and the deposit paid, and the booking detail then offers a retry. The guest
// gets the cancellation email (with the refund) only when a refund happened;
// with no deposit nothing is sent, as before. A booking already marked
// attended has had its deposit deducted at the till: nothing is refunded.
// No slot lock: cancel is release-only, nothing else can race it.

import { selectActingRestaurant } from '@/lib/dashboard/staff/actingRestaurant'
import { after, NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed';
import { dashboardMutationRateLimit } from '@/lib/dashboard/rateLimit';
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit';
import { transitionBookingStatus } from '@/lib/booking/transitionBookingStatus';
import { invalidateConsumerPage } from '@/lib/consumer/cache';
import { refundBookingDeposit, type BookingDepositRefund } from '@/lib/payments/refundBookingDeposit';
import { sendDepositRefundedEmail } from '@/lib/consumer/notifications/dispatchDepositEmails';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DepositState = 'not_required' | 'pending' | 'paid' | 'failed' | 'refunded';

function deriveDepositState(depositAmountCents: number | null, intentStatus: string | null): DepositState {
  if (depositAmountCents === null || depositAmountCents <= 0) return 'not_required';
  if (intentStatus === null) return 'pending';
  if (intentStatus === 'paid') return 'paid';
  if (intentStatus === 'failed' || intentStatus === 'cancelled') return 'failed';
  if (intentStatus === 'refunded' || intentStatus === 'partially_refunded') return 'refunded';
  return 'pending';
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = await ctx.params;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }

  const rl = await dashboardMutationRateLimit(user.id);
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfter ?? 60), 'Cache-Control': 'no-store' } },
    );
  }

  let reason: string | null = null;
  try {
    const body = await req.json().catch(() => ({}));
    if (typeof body?.reason === 'string') {
      const trimmed = body.reason.trim();
      reason = trimmed.length > 0 ? trimmed.slice(0, 500) : null;
    }
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  const { data: restaurant, error: restaurantError } = await selectActingRestaurant(supabase, user.id, 'id, slug');
  if (restaurantError || !restaurant) {
    return NextResponse.json({ error: 'restaurant_not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const guard = await assertDashboardWriteAllowed(restaurant.id, 'booking.cancel');
  if (!guard.ok) {
    return NextResponse.json({ error: guard.reason }, { status: guard.httpStatus, headers: { 'Cache-Control': 'no-store' } });
  }

  const { data: booking } = await supabase
    .from('bookings')
    .select('id, status, booking_ref, deposit_amount_cents, deposit_intent_id')
    .eq('id', bookingId)
    .eq('restaurant_id', restaurant.id)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  if (booking.status === 'cancelled') {
    return NextResponse.json({ error: 'already_cancelled' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }
  if (booking.status !== 'pending' && booking.status !== 'confirmed' && booking.status !== 'attended') {
    return NextResponse.json({ error: 'terminal_state' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }

  let intentStatus: string | null = null;
  if (booking.deposit_intent_id) {
    const { data: intent } = await supabase
      .from('payment_intents')
      .select('status')
      .eq('id', booking.deposit_intent_id)
      .maybeSingle();
    intentStatus = intent?.status ?? null;
  }
  const depositState = deriveDepositState(booking.deposit_amount_cents, intentStatus);

  const admin = await createSupabaseServerClientAdmin();
  const cancelledAt = new Date().toISOString();

  const result = await transitionBookingStatus(admin, bookingId, restaurant.id, booking.status, 'cancelled', {
    cancelled_at: cancelledAt,
    cancelled_by: 'restaurant',
    cancellation_reason: reason,
  });

  if (!result.ok) {
    console.error('[bookings/cancel] transition failed', result.error);
    return NextResponse.json({ error: 'update_failed' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!result.transitioned) {
    return NextResponse.json({ error: 'already_cancelled' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }

  // Deposit: always a full refund on a restaurant cancel, except after
  // 'attended' (already deducted from the bill).
  let deposit: BookingDepositRefund = { status: 'not_applicable' };
  if (booking.status !== 'attended') {
    deposit = await refundBookingDeposit(admin, {
      bookingId,
      restaurantId: restaurant.id,
      bookingRef: booking.booking_ref,
    });
  }

  await dashboardAudit({
    restaurantId: restaurant.id,
    staffId: guard.staff.id,
    eventType: 'booking.cancelled_by_staff',
    eventData: {
      from_status: booking.status,
      reason,
      deposit_state: depositState,
      deposit_amount_cents: booking.deposit_amount_cents,
      deposit_intent_id: booking.deposit_intent_id,
      deposit_refund: deposit.status,
    },
    bookingId,
  });

  if (deposit.status === 'refunded') {
    const refunded = deposit;
    await dashboardAudit({
      restaurantId: restaurant.id,
      staffId: guard.staff.id,
      eventType: 'deposit.refunded',
      eventData: { reason: 'staff_cancel', amount_cents: refunded.amountCents, mollie_refund_id: refunded.refundId },
      bookingId,
      paymentIntentId: booking.deposit_intent_id ?? undefined,
    });
    after(async () => {
      try {
        await sendDepositRefundedEmail(bookingId, refunded);
      } catch (err) {
        console.error('[bookings/cancel] refund email failed', err);
      }
    });
  } else if (deposit.status === 'refund_failed') {
    await dashboardAudit({
      restaurantId: restaurant.id,
      staffId: guard.staff.id,
      eventType: 'deposit.refund_failed',
      eventData: { reason: 'staff_cancel', failure: deposit.failure, message: deposit.message ?? null },
      bookingId,
      paymentIntentId: booking.deposit_intent_id ?? undefined,
    });
  }

  invalidateConsumerPage(restaurant.slug);

  return NextResponse.json(
    {
      ok: true,
      booking: result.booking,
      deposit: {
        status: deposit.status,
        amount_cents: 'amountCents' in deposit ? deposit.amountCents : null,
      },
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
