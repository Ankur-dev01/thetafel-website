// lib/payments/applyDepositStatus.ts
//
// Idempotent "Mollie says this deposit payment is X" step shared by the
// consumer webhook and the return-page status poll. Only ever moves a
// 'pending' intent forward (the .eq('status','pending') is the monotonic
// guard), so webhook retries and concurrent polls are harmless. It never
// creates a booking — the returning browser does that.

import 'server-only';
import type { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { auditLog } from '@/lib/consumer/audit';
import { mapMollieStatusToIntentStatus } from './mollieStatus';

type Admin = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>;

export type ApplyDepositStatusResult =
  | { changed: true; status: 'paid' | 'failed' | 'cancelled' }
  | { changed: false };

export async function applyDepositPaymentStatus(
  admin: Admin,
  intent: { id: string; restaurant_id: string },
  mollieStatus: string,
  molliePaymentId: string,
): Promise<ApplyDepositStatusResult> {
  const next = mapMollieStatusToIntentStatus(mollieStatus);
  if (!next) return { changed: false };

  const now = new Date().toISOString();
  const patch =
    next === 'paid'
      ? { status: 'paid' as const, paid_at: now }
      : next === 'failed'
        ? { status: 'failed' as const, failed_at: now }
        : { status: 'cancelled' as const, cancelled_at: now };

  const { data: updated } = await admin
    .from('payment_intents')
    .update(patch)
    .eq('id', intent.id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();
  if (!updated) return { changed: false };

  await auditLog({
    restaurantId: intent.restaurant_id,
    eventType: next === 'paid' ? 'payment.intent_paid' : 'payment.intent_failed',
    eventData: { molliePaymentId, mollieStatus, purpose: 'deposit' },
    actorType: 'system',
    paymentIntentId: intent.id,
  }).catch(() => {});

  return { changed: true, status: next };
}
