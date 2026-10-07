// app/api/v1/public/[slug]/book/deposit-status/[intentId]/route.ts
//
// GET /api/v1/public/{slug}/book/deposit-status/{intentId}
//
// Polled by the Mollie return page. Never trusts the redirect: while the
// intent is still 'pending' it re-fetches the payment from Mollie with the
// restaurant's own token and applies the result through the same idempotent
// step the webhook uses (so a slow or unreachable webhook can't strand a
// guest). Exposes only a status — no amounts, names or ids.

import { NextResponse, type NextRequest } from 'next/server';
import { resolveSlugAlias } from '@/lib/restaurants/slugAlias'
import { getMollieOAuthClient } from '@/lib/mollie/client';
import { getValidAccessTokenForRestaurant } from '@/lib/mollie/webhook';
import { e2eStubPaymentStatus, isE2EStubPaymentId } from '@/lib/mollie/e2eStub';
import { applyDepositPaymentStatus } from '@/lib/payments/applyDepositStatus';
import { checkConsumerRateLimit, getCallerIp } from '@/lib/consumer/rateLimit';
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ slug: string; intentId: string }> },
) {
  const { slug, intentId } = await ctx.params;
  if (!UUID_RE.test(intentId)) {
    return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404, headers: NO_STORE });
  }

  const rl = await checkConsumerRateLimit('deposit_status_poll', getCallerIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { ...NO_STORE, 'Retry-After': String(rl.retryAfterSeconds ?? 30) } },
    );
  }

  const admin = await createSupabaseServerClientAdmin();
  const findRestaurant = (s: string) => admin.from('restaurants').select('id').eq('slug', s).maybeSingle();
  let { data: restaurant } = await findRestaurant(slug);
  if (!restaurant) {
    // renamed restaurant: the old slug in a return URL still works
    const current = await resolveSlugAlias(slug);
    if (current) ({ data: restaurant } = await findRestaurant(current));
  }
  const { data: intent } = restaurant
    ? await admin
        .from('payment_intents')
        .select('id, restaurant_id, purpose, status, provider_payment_id')
        .eq('id', intentId)
        .eq('restaurant_id', restaurant.id)
        .eq('purpose', 'deposit')
        .maybeSingle()
    : { data: null };
  if (!intent) {
    return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404, headers: NO_STORE });
  }

  let status = intent.status as string;
  if (status === 'pending' && intent.provider_payment_id) {
    try {
      const paymentId = intent.provider_payment_id as string;
      let mollieStatus: string;
      if (isE2EStubPaymentId(paymentId)) {
        mollieStatus = e2eStubPaymentStatus(paymentId); // non-production test hatch
      } else {
        const token = await getValidAccessTokenForRestaurant(admin, intent.restaurant_id as string);
        mollieStatus = (await getMollieOAuthClient(token).payments.get(paymentId)).status;
      }
      const applied = await applyDepositPaymentStatus(
        admin,
        { id: intent.id as string, restaurant_id: intent.restaurant_id as string },
        mollieStatus,
        paymentId,
      );
      if (applied.changed) status = applied.status;
    } catch (err) {
      // Mollie unreachable: report what we have; the client keeps polling.
      console.error('[deposit-status] mollie fetch failed', err instanceof Error ? err.message : err);
    }
  }

  const { data: linked } = await admin
    .from('bookings')
    .select('id')
    .eq('deposit_intent_id', intent.id)
    .limit(1);

  return NextResponse.json(
    { ok: true, status, bookingCreated: (linked ?? []).length > 0 },
    { headers: NO_STORE },
  );
}
