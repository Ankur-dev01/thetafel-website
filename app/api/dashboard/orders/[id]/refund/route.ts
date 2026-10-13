// app/api/dashboard/orders/[id]/refund/route.ts
//
// POST /api/dashboard/orders/{id}/refund
// Body: { reason?: string }
//
// Full refund of a paid QR / takeaway order (PRD §8.2). Owner/manager only
// (order.refund). Order of operations — money state is never written before
// Mollie confirms:
//   1. eligibility + double-refund guard (compare-and-swap claim on the
//      payment intent; a second click gets 409)
//   2. Mollie refund via the restaurant's connected account
//   3. only after success: payment_intents → refunded (+ amount/at), order →
//      refunded (status + payment_status)
//   4. guest email (order.refunded) 5. audit
// Failure: only an audit row is written (the claim is released) and the
// button stays available — the call is retryable.

import { selectActingRestaurant } from '@/lib/dashboard/staff/actingRestaurant'
import { after, NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed';
import { dashboardMutationRateLimit } from '@/lib/dashboard/rateLimit';
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit';
import { invalidateConsumerPage } from '@/lib/consumer/cache';
import { refundPaidIntent } from '@/lib/payments/refundIntent';
import { reverseFeeForRefund } from '@/lib/fees/ledger';
import { orderRefundEligibility } from '@/lib/payments/refundRules';
import { sendOrderRefundedEmail } from '@/lib/consumer/notifications/dispatchOrderRefunded';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_REASON_LENGTH = 500;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: orderId } = await ctx.params;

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

  const { data: restaurant, error: restaurantError } = await selectActingRestaurant(supabase, user.id, 'id, slug');
  if (restaurantError || !restaurant) {
    return NextResponse.json({ error: 'restaurant_not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const guard = await assertDashboardWriteAllowed(restaurant.id, 'order.refund');
  if (!guard.ok) {
    return NextResponse.json({ error: guard.reason }, { status: guard.httpStatus, headers: { 'Cache-Control': 'no-store' } });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    rawBody = {};
  }
  const rawReason = (rawBody as { reason?: unknown })?.reason;
  if (rawReason !== undefined && (typeof rawReason !== 'string' || rawReason.length > MAX_REASON_LENGTH)) {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const reason = typeof rawReason === 'string' ? rawReason.trim() || null : null;

  const { data: order } = await supabase
    .from('orders')
    .select('id, status, order_type, payment_status, total_cents, restaurant_id, payment_intent_id, order_ref')
    .eq('id', orderId)
    .eq('restaurant_id', restaurant.id)
    .maybeSingle();
  if (!order) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const eligibility = orderRefundEligibility({
    status: order.status,
    paymentStatus: order.payment_status,
    orderType: order.order_type,
  });
  if (!eligibility.ok) {
    const error =
      eligibility.reason === 'already_refunded'
        ? 'already_refunded'
        : eligibility.reason === 'not_paid'
          ? 'not_paid'
          : eligibility.reason === 'not_refundable_status'
            ? 'not_completed'
            : 'not_refundable';
    return NextResponse.json({ error }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!order.payment_intent_id) {
    return NextResponse.json({ error: 'not_paid' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }

  const admin = await createSupabaseServerClientAdmin();
  const refund = await refundPaidIntent(admin, {
    intentId: order.payment_intent_id,
    restaurantId: restaurant.id,
    description: `Refund order ${order.order_ref}`,
  });

  if (!refund.ok) {
    if (refund.reason === 'already_refunded') {
      return NextResponse.json({ error: 'already_refunded' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    }
    if (refund.reason === 'in_progress') {
      return NextResponse.json({ error: 'refund_in_progress' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    }
    if (refund.reason === 'not_paid' || refund.reason === 'not_found') {
      return NextResponse.json({ error: 'not_paid' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    }
    await dashboardAudit({
      restaurantId: restaurant.id,
      staffId: guard.staff.id,
      eventType: 'order.refund_failed',
      eventData: {
        reason,
        failure: refund.reason,
        message: refund.message ?? null,
        mollie_refund_id: refund.refundId ?? null,
        refund_amount_cents: order.total_cents,
      },
      orderId: order.id,
      paymentIntentId: order.payment_intent_id,
    });
    console.error('[orders/refund] refund failed', refund.reason, refund.message);
    return NextResponse.json({ error: 'refund_failed' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  // Mollie confirmed and the intent is persisted as refunded. The order flips
  // unconditionally (a concurrent status advance must not strand the money
  // state): the only refused state is already 'refunded'.
  const { error: orderErr } = await admin
    .from('orders')
    .update({ status: 'refunded', payment_status: 'refunded' })
    .eq('id', order.id)
    .eq('restaurant_id', restaurant.id)
    .neq('status', 'refunded');
  if (orderErr) {
    console.error('[orders/refund] order update failed after refund', orderErr.message);
  }

  await dashboardAudit({
    restaurantId: restaurant.id,
    staffId: guard.staff.id,
    eventType: 'order.refunded',
    eventData: {
      reason,
      refund_amount_cents: refund.amountCents,
      mollie_refund_id: refund.refundId,
      status_before: order.status,
      payment_status_before: order.payment_status,
      order_update_failed: Boolean(orderErr),
    },
    orderId: order.id,
    paymentIntentId: order.payment_intent_id,
  });

  // The restaurant must never pay the platform fee on a refunded order. Mollie application fees are
  // non-refundable (no reversal API), so a collected fee is credited back on the monthly statement.
  try {
    const reversal = await reverseFeeForRefund(admin, order.payment_intent_id);
    if (reversal) {
      await dashboardAudit({
        restaurantId: restaurant.id,
        staffId: guard.staff.id,
        eventType: 'fee.reversed',
        eventData: {
          fee_status: reversal.status,
          reversed_cents: reversal.totalFeeCents,
          order_ref: order.order_ref,
        },
        orderId: order.id,
        paymentIntentId: order.payment_intent_id,
      });
    }
  } catch (err) {
    console.error('[orders/refund] fee reversal failed', err);
  }

  after(async () => {
    try {
      await sendOrderRefundedEmail({
        orderId: order.id,
        amountCents: refund.amountCents,
        currency: refund.currency,
      });
    } catch (err) {
      console.error('[orders/refund] refund email failed', err);
    }
  });

  invalidateConsumerPage(restaurant.slug);

  return NextResponse.json(
    { ok: true, order: { id: order.id, status: 'refunded' } },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
