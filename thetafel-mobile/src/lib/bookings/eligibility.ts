// Client-side action eligibility. Mirrors the website's rules from
// `app/api/dashboard/bookings/[id]/*` — server is still the source of truth,
// this just hides ineligible buttons and gives a clean "why not" tooltip.
//
// Kept side-effect-free so it can be reused by list rows, detail screen and
// action sheets.

import type { BookingStatus, DayBooking } from './types';

const NO_SHOW_GRACE_MINUTES = 30;

export function canMarkSeated(booking: DayBooking): boolean {
  return booking.status === 'pending' || booking.status === 'confirmed';
}

export function canMarkNoShow(booking: DayBooking, now: Date = new Date()): boolean {
  if (booking.status !== 'confirmed') return false;
  const slot = new Date(booking.slot_time).getTime();
  const grace = slot + NO_SHOW_GRACE_MINUTES * 60_000;
  return now.getTime() >= grace;
}

/** Why no-show isn't available yet, as an i18n key + values, or null. */
export function noShowGraceReason(
  booking: DayBooking,
  now: Date = new Date(),
): { key: string; values?: Record<string, number> } | null {
  if (booking.status !== 'confirmed') {
    return { key: 'booking_ui.noShowOnlyConfirmed' };
  }
  const slot = new Date(booking.slot_time).getTime();
  const grace = slot + NO_SHOW_GRACE_MINUTES * 60_000;
  if (now.getTime() < grace) {
    const mins = Math.ceil((grace - now.getTime()) / 60_000);
    return { key: 'booking_ui.noShowAvailableIn', values: { mins, grace: NO_SHOW_GRACE_MINUTES } };
  }
  return null;
}

const TERMINAL_STATUSES: readonly BookingStatus[] = ['attended', 'cancelled', 'no_show'];

export function canCancel(booking: DayBooking): boolean {
  return !TERMINAL_STATUSES.includes(booking.status);
}

// Phase 6.1 additions (currently disabled — kept as helpers so screens
// stay honest about what's not available yet).
export function canEdit(_booking: DayBooking): boolean {
  return false;
}

export function canAcceptWithoutSeating(_booking: DayBooking): boolean {
  // Deliberately unavailable: no backend endpoint for pending→confirmed.
  return false;
}
