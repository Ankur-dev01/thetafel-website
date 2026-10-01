// lib/payments/orphanDeposits.ts
//
// Safety net for the deposit flow (D6.2): the webhook only marks a deposit
// paid; the returning browser creates the booking. If the browser never comes
// back (closed tab, lost sessionStorage, crash) the guest has paid for
// nothing. Run from the booking-reminders cron: every paid deposit intent
// older than 30 minutes with no linked booking is refunded automatically and
// audited as `deposit.orphan_refunded`.

import 'server-only';
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { auditLog } from '@/lib/consumer/audit';
import { refundPaidIntent } from './refundIntent';

export const ORPHAN_DEPOSIT_AFTER_MS = 30 * 60_000;
/** After a failed orphan refund, wait this long before trying again (keeps the audit log quiet). */
const RETRY_AFTER_FAILURE_MS = 6 * 60 * 60_000;
const BATCH_LIMIT = 50;

export function orphanCutoffIso(now: Date): string {
  return new Date(now.getTime() - ORPHAN_DEPOSIT_AFTER_MS).toISOString();
}

export type OrphanDepositCounts = { found: number; refunded: number; failed: number };

export async function runOrphanDepositRefunds(
  now: Date = new Date(),
  opts: { restaurantId?: string } = {},
): Promise<OrphanDepositCounts> {
  const admin = await createSupabaseServerClientAdmin();
  const counts: OrphanDepositCounts = { found: 0, refunded: 0, failed: 0 };

  let query = admin
    .from('payment_intents')
    .select('id, restaurant_id, amount_cents, metadata')
    .eq('purpose', 'deposit')
    .eq('status', 'paid')
    .lt('paid_at', orphanCutoffIso(now));
  if (opts.restaurantId) query = query.eq('restaurant_id', opts.restaurantId);
  const { data: candidates, error } = await query
    .order('paid_at', { ascending: true })
    .limit(BATCH_LIMIT);
  if (error || !candidates || candidates.length === 0) return counts;

  const ids = candidates.map((c) => c.id as string);
  const { data: linkedRows } = await admin
    .from('bookings')
    .select('deposit_intent_id')
    .in('deposit_intent_id', ids);
  const linked = new Set((linkedRows ?? []).map((r) => r.deposit_intent_id as string));

  for (const intent of candidates) {
    const meta = (intent.metadata ?? {}) as Record<string, unknown>;
    if (linked.has(intent.id as string) || typeof meta.booking_id === 'string') continue;

    const lastFail = typeof meta.orphan_refund_failed_at === 'string' ? Date.parse(meta.orphan_refund_failed_at) : NaN;
    if (Number.isFinite(lastFail) && now.getTime() - lastFail < RETRY_AFTER_FAILURE_MS) continue;

    counts.found += 1;
    const result = await refundPaidIntent(admin, {
      intentId: intent.id as string,
      restaurantId: intent.restaurant_id as string,
      description: 'Deposit refund — no booking was completed',
    });

    if (result.ok) {
      counts.refunded += 1;
      await auditLog({
        restaurantId: intent.restaurant_id as string,
        eventType: 'deposit.orphan_refunded',
        eventData: { amountCents: result.amountCents, refundId: result.refundId },
        actorType: 'system',
        paymentIntentId: intent.id as string,
      }).catch(() => {});
    } else if (result.reason === 'in_progress' || result.reason === 'already_refunded') {
      // Someone else is handling it / it is already done.
    } else {
      counts.failed += 1;
      await admin
        .from('payment_intents')
        .update({ metadata: { ...meta, orphan_refund_failed_at: now.toISOString() } })
        .eq('id', intent.id as string)
        .eq('status', 'paid');
      await auditLog({
        restaurantId: intent.restaurant_id as string,
        eventType: 'deposit.orphan_refund_failed',
        eventData: { failure: result.reason, message: result.message ?? null },
        actorType: 'system',
        paymentIntentId: intent.id as string,
      }).catch(() => {});
    }
  }

  return counts;
}
