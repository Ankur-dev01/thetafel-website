'use client';

// lib/dashboard/actions/bookingActions.ts
//
// Client wrappers around the D2.3 booking-action routes. Every call POSTs,
// never trusts an optimistic local update, and on success refreshes the
// server-rendered payload via router.refresh() wrapped in startTransition so
// the dashboard doesn't blank while the new data streams in.
//
// Two router imports on purpose: next/navigation's useRouter is used only
// for refresh() (a data-refetch primitive, not a navigation), while
// @/i18n/routing's is reserved for actual locale-aware navigation elsewhere
// in this component tree — same split already established in D2.1/D2.2.

import { useState, useTransition } from 'react';
import { useRouter as useNextRouter } from 'next/navigation';
import type { BookingEditPatch } from '@/lib/dashboard/bookings/types';

export type BookingActionResult =
  | { ok: true; data?: Record<string, unknown> }
  | { ok: false; code: string; message?: string };

async function post(path: string, body?: unknown): Promise<BookingActionResult> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: true, data };
  }
  const json = await res.json().catch(() => ({ error: 'unknown_error' }));
  return { ok: false, code: json.error ?? 'unknown_error', message: json.message };
}

export type WalkInPatch = {
  full_name: string;
  phone?: string;
  party_size: number;
  zone_id: string;
  table_ids: string[];
  guest_note?: string;
  duration_minutes?: number;
};

export type WalkInResult =
  | { ok: true; bookingId: string; guestId: string; matchedExistingGuest: boolean; visitCountBefore: number }
  | { ok: false; code: string; message?: string };

// Walk-in create isn't scoped to an existing booking id, so it lives outside
// useBookingActions(bookingId) as its own hook.
export function useWalkInCreate() {
  const nextRouter = useNextRouter();
  const [pending, startTransition] = useTransition();

  async function create(patch: WalkInPatch): Promise<WalkInResult> {
    const res = await fetch('/api/dashboard/bookings/walk-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const json = await res.json().catch(() => ({ error: 'unknown_error' }));
    if (!res.ok) {
      return { ok: false, code: json.error ?? 'unknown_error', message: json.message };
    }
    startTransition(() => {
      nextRouter.refresh();
    });
    return {
      ok: true,
      bookingId: json.booking_id,
      guestId: json.guest_id,
      matchedExistingGuest: json.matched_existing_guest,
      visitCountBefore: json.visit_count_before,
    };
  }

  return { pending, create };
}

export function useBookingActions(bookingId: string) {
  const nextRouter = useNextRouter();
  const [refreshPending, startTransition] = useTransition();
  // Covers the WHOLE round trip (fetch + refresh), not only the refresh tail:
  // money actions (cancel with a refund) must show an explicit pending state.
  const [submitting, setSubmitting] = useState(false);
  const pending = refreshPending || submitting;

  async function run(fn: () => Promise<BookingActionResult>): Promise<BookingActionResult> {
    setSubmitting(true);
    try {
      return refreshAfter(await fn());
    } finally {
      setSubmitting(false);
    }
  }

  function refreshAfter(result: BookingActionResult): BookingActionResult {
    if (result.ok) {
      startTransition(() => {
        nextRouter.refresh();
      });
    }
    return result;
  }

  return {
    pending,
    attend: () => run(() => post(`/api/dashboard/bookings/${bookingId}/attend`)),
    noShow: () => run(() => post(`/api/dashboard/bookings/${bookingId}/no-show`)),
    cancel: (reason?: string) => run(() => post(`/api/dashboard/bookings/${bookingId}/cancel`, { reason })),
    edit: (patch: BookingEditPatch) => run(() => post(`/api/dashboard/bookings/${bookingId}/edit`, patch)),
    retryDepositRefund: () => run(() => post(`/api/dashboard/bookings/${bookingId}/deposit-refund`)),
  };
}
