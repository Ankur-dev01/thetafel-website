// lib/booking/depositStash.ts
//
// The booking draft lives in React state, which a redirect to Mollie wipes.
// Before leaving, the review step stashes the draft in sessionStorage under
// the deposit intent id; the /book/return/[intentId] page reads it back to
// submit the booking once the payment is verified. Nothing sensitive beyond
// what the guest already typed, and it never leaves the browser.

import type { BookingDraft } from './types';

export const DEPOSIT_STASH_PREFIX = 'tafel:deposit:';

export type DepositStash = {
  slug: string;
  locale: string;
  embed: boolean;
  draft: BookingDraft;
  /** Reused for the booking-create call so a reload can't create two bookings. */
  bookingIdempotencyKey: string;
  at: number;
};

export function readDepositStash(intentId: string): DepositStash | null {
  try {
    const raw = sessionStorage.getItem(`${DEPOSIT_STASH_PREFIX}${intentId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DepositStash;
    if (!parsed?.draft || !parsed.bookingIdempotencyKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDepositStash(intentId: string): void {
  try {
    sessionStorage.removeItem(`${DEPOSIT_STASH_PREFIX}${intentId}`);
  } catch {
    // ignore
  }
}
