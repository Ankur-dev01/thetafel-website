// Pure filter + grouping helpers, ported from
// `thetafel-website-main/lib/dashboard/bookings/filters.ts` and
// `serviceGroup.ts`. Kept side-effect-free so hooks + components can call
// them synchronously.

import {
  BOOKING_FILTER_KEYS,
  type BookingFilterKey,
  type DayBooking,
  type ServiceGroupKey,
  type ServiceWindow,
} from './types';

export function parseFilterParam(raw: string | undefined | null): BookingFilterKey | null {
  if (!raw) return null;
  return (BOOKING_FILTER_KEYS as readonly string[]).includes(raw)
    ? (raw as BookingFilterKey)
    : null;
}

export function matchesFilter(
  booking: DayBooking,
  filter: BookingFilterKey | null,
  now: Date,
): boolean {
  switch (filter) {
    case null:
      return true;
    case 'verwacht':
      return booking.status === 'pending' || booking.status === 'confirmed';
    case 'aangekomen':
      return booking.status === 'attended';
    case 'geannuleerd':
      return booking.status === 'cancelled';
    case 'no_show':
      return booking.status === 'no_show';
    case 'deposit_pending':
      return booking.deposit_state === 'pending';
    case 'payment_failed':
      // Mirrors the website: raw payment_intents.status flags failure states.
      return (
        booking.deposit_intent_status === 'failed' ||
        booking.deposit_intent_status === 'cancelled'
      );
    case 'upcoming': {
      const slot = new Date(booking.slot_time).getTime();
      return (
        (booking.status === 'pending' || booking.status === 'confirmed') &&
        slot >= now.getTime()
      );
    }
  }
}

export function countByFilter(
  bookings: DayBooking[],
  now: Date,
): Record<BookingFilterKey | 'all', number> {
  const out: Record<BookingFilterKey | 'all', number> = {
    all: bookings.length,
    verwacht: 0,
    aangekomen: 0,
    geannuleerd: 0,
    no_show: 0,
    deposit_pending: 0,
    upcoming: 0,
    payment_failed: 0,
  };
  for (const b of bookings) {
    for (const k of BOOKING_FILTER_KEYS) {
      if (matchesFilter(b, k, now)) out[k] += 1;
    }
  }
  return out;
}

// Service-window grouping. Multi-tagged windows (a common Tafel pattern) are
// split at the conventional dinner-start hour so a booking lands in one
// group deterministically.
const DINNER_START_HOUR = 17;

export function resolveServiceGroup(
  booking: DayBooking,
  windows: ServiceWindow[],
): ServiceGroupKey {
  const slot = new Date(booking.slot_time);
  const hour = slot.getUTCHours() + Math.floor(slot.getUTCMinutes() / 60);
  const window = windows.find(
    (w) =>
      new Date(w.open_utc).getTime() <= slot.getTime() &&
      slot.getTime() < new Date(w.close_utc).getTime(),
  );
  if (!window) return 'other';
  const localHour = new Date(booking.slot_time).getHours();
  if (window.tag_brunch && !window.tag_lunch && !window.tag_dinner) return 'brunch';
  if (window.tag_lunch && window.tag_dinner) {
    return localHour < DINNER_START_HOUR ? 'lunch' : 'dinner';
  }
  if (window.tag_lunch) return 'lunch';
  if (window.tag_dinner) return 'dinner';
  if (window.tag_brunch) return 'brunch';
  // Fallback: guess from local hour so we still land somewhere sensible.
  if (hour < 12) return 'brunch';
  if (hour < DINNER_START_HOUR) return 'lunch';
  return 'dinner';
}

export function groupBookings(
  bookings: DayBooking[],
  windows: ServiceWindow[],
): Record<ServiceGroupKey, DayBooking[]> {
  const groups: Record<ServiceGroupKey, DayBooking[]> = {
    brunch: [],
    lunch: [],
    dinner: [],
    other: [],
  };
  for (const b of bookings) {
    groups[resolveServiceGroup(b, windows)].push(b);
  }
  const sorter = (a: DayBooking, b: DayBooking) =>
    new Date(a.slot_time).getTime() - new Date(b.slot_time).getTime();
  groups.brunch.sort(sorter);
  groups.lunch.sort(sorter);
  groups.dinner.sort(sorter);
  groups.other.sort(sorter);
  return groups;
}
