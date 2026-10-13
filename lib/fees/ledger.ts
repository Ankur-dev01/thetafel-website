// lib/fees/ledger.ts — the platform_fees ledger (migration 037, service_role only).
// Every write is idempotent: repeating a webhook or refund changes nothing.

import 'server-only';
import type { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import type { FeeCalculation } from './calculate';

type Admin = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>;

export type FeeStatus =
  | 'pending'
  | 'collected'
  | 'reversed'
  | 'partially_reversed'
  | 'failed'
  | 'owed_to_restaurant';

// platform_fees is not in the generated database types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function table(admin: Admin): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (admin as any).from('platform_fees');
}

export async function recordFeeAtCreation(
  admin: Admin,
  args: {
    restaurantId: string;
    paymentIntentId: string;
    orderId: string;
    molliePaymentId: string;
    calc: Extract<FeeCalculation, { ok: true }>;
    currency: string;
    applicationFeeSent: unknown;
  },
): Promise<void> {
  const { error } = await table(admin).upsert(
    {
      restaurant_id: args.restaurantId,
      payment_intent_id: args.paymentIntentId,
      order_id: args.orderId,
      mollie_payment_id: args.molliePaymentId,
      base_cents: args.calc.baseCents,
      rate_bps: args.calc.rateBps,
      fee_cents: args.calc.feeCents,
      vat_cents: args.calc.vatCents,
      total_fee_cents: args.calc.totalFeeCents,
      currency: args.currency,
      status: 'pending',
      details: { application_fee_sent: args.applicationFeeSent },
    },
    { onConflict: 'payment_intent_id', ignoreDuplicates: true },
  );
  if (error) console.error('[fees] ledger insert failed', error.message);
}

/** A fee that was not taken (zero / too large): recorded as failed with the reason. */
export async function recordFeeSkipped(
  admin: Admin,
  args: {
    restaurantId: string;
    paymentIntentId: string;
    orderId: string;
    molliePaymentId: string | null;
    calc: Extract<FeeCalculation, { ok: false }>;
    currency: string;
  },
): Promise<void> {
  console.warn('[fees] no fee taken', args.calc.reason, { intent: args.paymentIntentId });
  const { error } = await table(admin).upsert(
    {
      restaurant_id: args.restaurantId,
      payment_intent_id: args.paymentIntentId,
      order_id: args.orderId,
      mollie_payment_id: args.molliePaymentId,
      base_cents: Math.max(0, Math.trunc(args.calc.baseCents) || 0),
      rate_bps: args.calc.rateBps,
      fee_cents: 0,
      vat_cents: 0,
      total_fee_cents: 0,
      currency: args.currency,
      status: 'failed',
      details: { reason: args.calc.reason },
    },
    { onConflict: 'payment_intent_id', ignoreDuplicates: true },
  );
  if (error) console.error('[fees] ledger skip insert failed', error.message);
}

/** Webhook: payment became paid. pending → collected only; repeating is a no-op. */
export async function markFeeCollected(admin: Admin, paymentIntentId: string): Promise<void> {
  await table(admin)
    .update({ status: 'collected', collected_at: new Date().toISOString() })
    .eq('payment_intent_id', paymentIntentId)
    .eq('status', 'pending');
}

/** Webhook: payment failed / expired / canceled. pending → failed only. */
export async function markFeeFailed(
  admin: Admin,
  paymentIntentId: string,
  mollieStatus: string,
): Promise<void> {
  await table(admin)
    .update({ status: 'failed', details: { reason: `mollie_${mollieStatus}` } })
    .eq('payment_intent_id', paymentIntentId)
    .eq('status', 'pending');
}

export type FeeReversal = {
  status: 'owed_to_restaurant' | 'reversed';
  totalFeeCents: number;
  restaurantId: string;
  orderId: string | null;
};

/**
 * Full refund: the restaurant must never pay a fee on a refunded order. Mollie application fees
 * are non-refundable and the API has no reversal, so a collected fee becomes `owed_to_restaurant`
 * (credited on the monthly fee statement). A fee that was never collected becomes `reversed`.
 * Returns null when there is nothing to change (no fee row, or already reversed).
 *
 * TODO(partial-refund): partial refunds are not supported yet; a pro-rata reversal
 * (reversed_cents = round_half_up(total_fee_cents * refunded / paid), status partially_reversed)
 * would go here.
 */
export async function reverseFeeForRefund(
  admin: Admin,
  paymentIntentId: string,
): Promise<FeeReversal | null> {
  const { data: row } = await table(admin)
    .select('id, restaurant_id, order_id, status, total_fee_cents')
    .eq('payment_intent_id', paymentIntentId)
    .maybeSingle();
  if (!row || row.total_fee_cents <= 0) return null;
  if (row.status !== 'collected' && row.status !== 'pending') return null;
  const next = row.status === 'collected' ? 'owed_to_restaurant' : 'reversed';
  const { data: updated } = await table(admin)
    .update({
      status: next,
      reversed_cents: row.total_fee_cents,
      reversed_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .eq('status', row.status)
    .select('id')
    .maybeSingle();
  if (!updated) return null;
  return {
    status: next,
    totalFeeCents: row.total_fee_cents,
    restaurantId: row.restaurant_id,
    orderId: row.order_id ?? null,
  };
}
