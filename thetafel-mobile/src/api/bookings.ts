// Typed wrappers for /api/dashboard/bookings/*.
// Contract mirrors thetafel-website-main routes. No new endpoints.

import { api } from './client';
import type { BookingsDayPayload, DayBooking } from '@/lib/bookings/types';

export function getBookings(civilDate: string): Promise<BookingsDayPayload> {
  return api.get<BookingsDayPayload>('/api/dashboard/bookings', {
    query: { date: civilDate },
  });
}

/** `GET /api/dashboard/bookings/{id}`: one booking by id, any day. The
 *  server scopes it to the caller's restaurant (404 `not_found` otherwise).
 *  The payload also carries guest summary / history / delivery; the app
 *  only reads `booking`, which has the same shape as a day-list row. */
export type BookingDetailResponse = {
  booking: DayBooking;
};

export function getBooking(id: string): Promise<BookingDetailResponse> {
  return api.get<BookingDetailResponse>(`/api/dashboard/bookings/${encodeURIComponent(id)}`);
}

// ─── Mutations ─────────────────────────────────────────────────────────────
// Every mutation returns void on success or throws a TafelApiError. The hook
// re-fetches the day payload after a success so the caller never has to keep
// the response body.

export function attendBooking(id: string): Promise<void> {
  return api.post<void>(`/api/dashboard/bookings/${encodeURIComponent(id)}/attend`);
}

export function markNoShow(id: string): Promise<void> {
  return api.post<void>(`/api/dashboard/bookings/${encodeURIComponent(id)}/no-show`);
}

export function cancelBooking(id: string, reason?: string): Promise<void> {
  const body = reason && reason.trim().length > 0 ? { reason: reason.trim() } : undefined;
  return api.post<void>(
    `/api/dashboard/bookings/${encodeURIComponent(id)}/cancel`,
    body,
  );
}

/** Retry a failed deposit refund (contract §5 Bookings).
 *  `POST /api/dashboard/bookings/{id}/deposit-refund` — owner / manager
 *  only (`me.can.deposit_refund`). Returns on 200; the caller treats
 *  409 (`already_refunded`, `refund_in_progress`, `no_deposit`,
 *  `not_refundable`) and 502 (`refund_failed`) as expected and reads
 *  `error.code` to render the right chip / toast. */
export function retryDepositRefund(id: string): Promise<void> {
  return api.post<void>(
    `/api/dashboard/bookings/${encodeURIComponent(id)}/deposit-refund`,
  );
}

// Walk-in body mirrors the website's ParsedBody exactly.
export type WalkInBody = {
  full_name: string;
  party_size: number;
  zone_id: string;
  table_ids: string[];
  phone?: string;
  guest_note?: string;
  duration_minutes?: number;
};

export type WalkInResult = {
  booking_id: string;
};

export function createWalkIn(body: WalkInBody): Promise<WalkInResult> {
  return api.post<WalkInResult>('/api/dashboard/bookings/walk-in', body);
}

// ─── All bookings (APP-9) ──────────────────────────────────────────────────

export type BookingsListScope = 'upcoming' | 'past';

export type BookingsListQuery = {
  scope: BookingsListScope;
  status?: string | null;
  q?: string | null;
  offset?: number;
};

export type BookingsListPage = {
  bookings: DayBooking[];
  /** Offset for the next page, or null when this was the last one. */
  next_offset: number | null;
};

/** `GET /api/dashboard/bookings/list`: bookings across all days, 50 per page.
 *  upcoming = from today (restaurant time) ascending; past = before today,
 *  newest first. `q` searches guest name / phone / email on the server. */
export function getBookingsList(query: BookingsListQuery): Promise<BookingsListPage> {
  return api.get<BookingsListPage>('/api/dashboard/bookings/list', {
    query: {
      scope: query.scope,
      status: query.status ?? undefined,
      q: query.q && query.q.trim().length > 0 ? query.q.trim() : undefined,
      offset: query.offset && query.offset > 0 ? query.offset : undefined,
    },
  });
}
