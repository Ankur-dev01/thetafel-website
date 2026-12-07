// app/api/dashboard/orders/[id]/advance/route.ts
//
// POST /api/dashboard/orders/{id}/advance
// Body: { to: OrderStatus }
//
// Advances an order one legal step along its lifecycle. Cancel/refund are
// NOT progression — those live in D3.3's own endpoint; this route rejects
// them with `use_cancel_endpoint`. The state machine is server-computed and
// lives in lib/orders/nextStatus.ts (shared with the order queries, which hand
// `next_status` to the website and the app) — the client sends `to`, never
// trusted as legal on its own.
//
// `ready_notified_at` is deliberately NOT set here. It's owned exclusively by
// dispatchTakeawayReady.ts as an idempotent "did the ready notification
// actually fire" guard (see that file's own comment) — setting it in this
// route's UPDATE would trip that guard before the fire-and-forget email call
// even runs, permanently skipping every takeaway ready email. QR orders
// never get a ready notification, so their ready_notified_at stays null
// forever; the D1.2 alert strip already falls back to `updated_at` for that
// case (lib/dashboard/queries/alerts.ts).

import { advanceActionFor } from '@/lib/dashboard/orderRoleView';
import { selectActingRestaurant } from '@/lib/dashboard/staff/actingRestaurant'
import { after, NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed';
import { dashboardMutationRateLimit } from '@/lib/dashboard/rateLimit';
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit';
import { invalidateConsumerPage } from '@/lib/consumer/cache';
import { transitionOrderStatus, type OrderStatus } from '@/lib/orders/transitionOrderStatus';
import { nextOrderStatus } from '@/lib/orders/nextStatus';
import { sendTakeawayReadyEmail } from '@/lib/consumer/notifications/dispatchTakeawayReady';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALL_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'served',
  'completed',
  'cancelled',
  'refunded',
];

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

  const guard = await assertDashboardWriteAllowed(restaurant.id, 'order.status.advance');
  if (!guard.ok) {
    return NextResponse.json({ error: guard.reason }, { status: guard.httpStatus, headers: { 'Cache-Control': 'no-store' } });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  const to = (rawBody as { to?: unknown })?.to;
  if (typeof to !== 'string' || !ALL_STATUSES.includes(to as OrderStatus)) {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  if (to === 'cancelled' || to === 'refunded') {
    return NextResponse.json({ error: 'use_cancel_endpoint' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const targetStatus = to as OrderStatus;

  const { data: order } = await supabase
    .from('orders')
    .select('id, status, order_type, guest_id, table_id, restaurant_id, tab:tabs(status)')
    .eq('id', orderId)
    .eq('restaurant_id', restaurant.id)
    .maybeSingle();
  if (!order) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const fromStatus = order.status as OrderStatus;

  // Accepting a pending order (pay-now, not yet paid; the Mollie webhook
  // normally confirms it) is `order.accept` (APP-12), and moving an order on
  // from 'ready' (served / picked up / completed) is `order.serve`: both
  // owner/manager/service. The kitchen only does the cooking steps
  // (confirmed → preparing → ready), which `order.status.advance` covers.
  const stepAction = advanceActionFor(fromStatus);
  if (stepAction !== 'order.status.advance') {
    const stepGuard = await assertDashboardWriteAllowed(restaurant.id, stepAction);
    if (!stepGuard.ok) {
      return NextResponse.json(
        { error: stepGuard.reason },
        { status: stepGuard.httpStatus, headers: { 'Cache-Control': 'no-store' } },
      );
    }
  }
  // A served order on an OPEN tab is finished by closing the tab (APP-9);
  // once the tab is closed (or the order was never on one) it can complete.
  const tabStatus = (order.tab as { status?: string } | null)?.status ?? null;
  const legalNext = nextOrderStatus(fromStatus, {
    orderType: order.order_type,
    onOpenTab: tabStatus === 'open',
  });
  if (legalNext !== targetStatus) {
    return NextResponse.json({ error: 'illegal_transition' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }

  const admin = await createSupabaseServerClientAdmin();
  const result = await transitionOrderStatus(admin, {
    orderId: order.id,
    restaurantId: restaurant.id,
    from: fromStatus,
    to: targetStatus,
  });

  if (!result.ok) {
    if (result.reason === 'stale_state') {
      return NextResponse.json({ error: 'already_advanced' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    }
    console.error('[orders/advance] transition failed', result);
    return NextResponse.json({ error: 'db_error' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }

  await dashboardAudit({
    restaurantId: restaurant.id,
    staffId: guard.staff.id,
    eventType: `order.${targetStatus}`,
    eventData: { from: fromStatus, to: targetStatus, order_type: order.order_type },
    orderId: order.id,
  });

  invalidateConsumerPage(restaurant.slug);

  if (targetStatus === 'ready' && order.order_type === 'takeaway') {
    // Dispatched AFTER the response is sent. `after()` keeps this invocation
    // alive until the promise settles — a bare fire-and-forget lets cold-start
    // invocations tear down before the dispatcher runs, silently dropping the
    // email (same root cause as the Sep 1 2026 booking-confirmation drop fix
    // in bookings/create). No `guests.locale` column exists yet — Dutch
    // default (see D3.2 report).
    after(async () => {
      try {
        await sendTakeawayReadyEmail(order.id, 'nl');
      } catch (err) {
        console.error('[orders/advance] ready email failed', err);
      }
    });
  }

  return NextResponse.json(
    { ok: true, order: { id: result.row.id, status: result.row.status, ready_notified_at: result.row.ready_notified_at } },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
