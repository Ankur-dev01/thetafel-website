// lib/payments/refundIntent.ts
//
// The one place a paid payment_intent gets refunded (order refunds, staff
// cancel, guest cancel, slot-taken auto refund, orphan-deposit cron).
//
// Order of operations (never write refund state before Mollie confirms):
//   1. Claim: compare-and-swap a `refund_claimed_at` stamp in metadata,
//      guarded by status='paid'. A concurrent second click loses the swap and
//      gets 'in_progress'; a refunded intent gets 'already_refunded'.
//   2. Mollie refund through the restaurant's connected account.
//   3. Only on success: status='refunded' + refunded_amount_cents +
//      refunded_at (guarded by status='paid' again).
//   On Mollie failure the claim is released and nothing else is written; the
//   caller records the audit row.

import 'server-only';
import type { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import {
  refundConnectedPayment,
  type RefundConnectedInput,
  type RefundConnectedResult,
} from '@/lib/mollie/refundConnectedPayment';
import { claimIsActive } from './refundRules';

type Admin = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>;

export type RefundIntentResult =
  | { ok: true; refundId: string; amountCents: number; currency: string }
  | {
      ok: false;
      reason:
        | 'not_found'
        | 'not_paid'
        | 'already_refunded'
        | 'in_progress'
        | 'no_payment_id'
        | 'refund_failed'
        | 'persist_failed';
      message?: string;
      /** Set when Mollie did refund but we could not persist it. */
      refundId?: string;
    };

export type RefundIntentParams = {
  intentId: string;
  restaurantId: string;
  description: string;
  /** Injected for tests; defaults to the real Mollie call. */
  refund?: (input: RefundConnectedInput) => Promise<RefundConnectedResult>;
  now?: () => Date;
};

export async function refundPaidIntent(
  admin: Admin,
  params: RefundIntentParams,
): Promise<RefundIntentResult> {
  const refund = params.refund ?? refundConnectedPayment;
  const now = params.now ?? (() => new Date());

  const { data: intent } = await admin
    .from('payment_intents')
    .select('id, restaurant_id, status, amount_cents, currency, provider_payment_id, metadata')
    .eq('id', params.intentId)
    .eq('restaurant_id', params.restaurantId)
    .maybeSingle();
  if (!intent) return { ok: false, reason: 'not_found' };
  if (intent.status === 'refunded' || intent.status === 'partially_refunded') {
    return { ok: false, reason: 'already_refunded' };
  }
  if (intent.status !== 'paid') return { ok: false, reason: 'not_paid' };
  if (!intent.provider_payment_id) return { ok: false, reason: 'no_payment_id' };

  const meta = (intent.metadata ?? {}) as Record<string, unknown>;
  const existingClaim = meta.refund_claimed_at;
  if (claimIsActive(existingClaim, now().getTime())) {
    return { ok: false, reason: 'in_progress' };
  }

  // 1. Claim (compare-and-swap).
  let claim = admin
    .from('payment_intents')
    .update({ metadata: { ...meta, refund_claimed_at: now().toISOString() } })
    .eq('id', intent.id)
    .eq('status', 'paid');
  claim =
    typeof existingClaim === 'string'
      ? claim.eq('metadata->>refund_claimed_at', existingClaim)
      : claim.is('metadata->>refund_claimed_at', null);
  const { data: claimed, error: claimErr } = await claim.select('id').maybeSingle();
  if (claimErr) return { ok: false, reason: 'persist_failed', message: claimErr.message };
  if (!claimed) return { ok: false, reason: 'in_progress' };

  const metaWithoutClaim: Record<string, unknown> = { ...meta };
  delete metaWithoutClaim.refund_claimed_at;

  // 2. Mollie.
  const result = await refund({
    restaurantId: params.restaurantId,
    molliePaymentId: intent.provider_payment_id as string,
    amountCents: intent.amount_cents as number,
    currency: intent.currency as string,
    description: params.description,
  });

  if (!result.ok) {
    // Release the claim; nothing else changes.
    await admin
      .from('payment_intents')
      .update({ metadata: { ...metaWithoutClaim, last_refund_error: result.reason } })
      .eq('id', intent.id)
      .eq('status', 'paid');
    return { ok: false, reason: 'refund_failed', message: result.message ?? result.reason };
  }

  // 3. Persist, only after Mollie confirmed.
  const { data: done, error: persistErr } = await admin
    .from('payment_intents')
    .update({
      status: 'refunded',
      refunded_amount_cents: intent.amount_cents,
      refunded_at: now().toISOString(),
      metadata: { ...metaWithoutClaim, refundId: result.refundId },
    })
    .eq('id', intent.id)
    .eq('status', 'paid')
    .select('id')
    .maybeSingle();
  if (persistErr || !done) {
    return {
      ok: false,
      reason: 'persist_failed',
      message: persistErr?.message ?? 'status_changed',
      refundId: result.refundId,
    };
  }

  return {
    ok: true,
    refundId: result.refundId,
    amountCents: intent.amount_cents as number,
    currency: intent.currency as string,
  };
}
