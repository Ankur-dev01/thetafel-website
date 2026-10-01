// lib/payments/resolveDeposit.ts
//
// Booking → its deposit payment, via bookings.deposit_intent_id (written by
// createBooking since D6.2). No metadata scanning. Returns null when the
// booking has no linked deposit intent (no deposit, or a legacy row).

import 'server-only';
import type { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { createSupabaseServerClientAdmin as makeAdmin } from '@/lib/supabase/server';

type Admin = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>;

export type ResolvedDeposit = {
  intentId: string;
  molliePaymentId: string | null;
  amountCents: number;
  currency: string;
  /** payment_intents.status: pending | paid | failed | cancelled | refunded | partially_refunded */
  status: string;
};

export async function resolveDepositForBooking(
  bookingId: string,
  admin?: Admin,
): Promise<ResolvedDeposit | null> {
  const client = admin ?? (await makeAdmin());

  const { data: booking } = await client
    .from('bookings')
    .select('deposit_intent_id')
    .eq('id', bookingId)
    .maybeSingle();
  if (!booking?.deposit_intent_id) return null;

  const { data: intent } = await client
    .from('payment_intents')
    .select('id, provider_payment_id, amount_cents, currency, status')
    .eq('id', booking.deposit_intent_id)
    .eq('purpose', 'deposit')
    .maybeSingle();
  if (!intent) return null;

  return {
    intentId: intent.id as string,
    molliePaymentId: (intent.provider_payment_id as string | null) ?? null,
    amountCents: intent.amount_cents as number,
    currency: intent.currency as string,
    status: intent.status as string,
  };
}
