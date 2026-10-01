// lib/booking/depositIntentRules.ts
//
// Pure server-side re-check of a deposit payment intent against the booking
// that wants to use it (PRD §8.3, BATCH-6 D6.2). Nothing the client claims
// is trusted: the intent must be paid, belong to this restaurant, be a
// deposit, match the amount the restaurant's rule demands for this party
// size, match the slot / party / guest it was started for, and be unused.

export type DepositIntentRow = {
  id: string;
  restaurant_id: string;
  purpose: string;
  status: string;
  amount_cents: number;
  currency: string;
  metadata: Record<string, unknown> | null;
};

export type DepositIntentExpectation = {
  restaurantId: string;
  expectedAmountCents: number;
  currency: string;
  partySize: number;
  slotInstant: string;
  guestEmail: string;
  /** True when a booking already references this intent. */
  alreadyLinked: boolean;
};

export type DepositIntentCheck =
  | { ok: true }
  | {
      ok: false;
      reason:
        | 'wrong_restaurant'
        | 'wrong_purpose'
        | 'not_paid'
        | 'amount_mismatch'
        | 'currency_mismatch'
        | 'booking_mismatch'
        | 'already_used';
    };

export function checkDepositIntent(
  intent: DepositIntentRow,
  expect: DepositIntentExpectation,
): DepositIntentCheck {
  if (intent.restaurant_id !== expect.restaurantId) return { ok: false, reason: 'wrong_restaurant' };
  if (intent.purpose !== 'deposit') return { ok: false, reason: 'wrong_purpose' };
  if (intent.status !== 'paid') return { ok: false, reason: 'not_paid' };
  if (intent.amount_cents !== expect.expectedAmountCents) return { ok: false, reason: 'amount_mismatch' };
  if (intent.currency !== expect.currency) return { ok: false, reason: 'currency_mismatch' };

  const meta = intent.metadata ?? {};
  const sameInstant =
    typeof meta.slotInstant === 'string' &&
    Date.parse(meta.slotInstant) === Date.parse(expect.slotInstant);
  const sameParty = meta.partySize === expect.partySize;
  const sameGuest =
    typeof meta.guestEmail === 'string' &&
    meta.guestEmail.trim().toLowerCase() === expect.guestEmail.trim().toLowerCase();
  if (!sameInstant || !sameParty || !sameGuest) return { ok: false, reason: 'booking_mismatch' };

  if (expect.alreadyLinked || typeof meta.booking_id === 'string') {
    return { ok: false, reason: 'already_used' };
  }
  return { ok: true };
}
