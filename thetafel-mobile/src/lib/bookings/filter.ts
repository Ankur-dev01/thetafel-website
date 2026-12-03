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
import { DEFAULT_RESTAURANT_TZ, wallTimeIn } from '@/lib/time/restaurantTime';

import { resolveServiceGroupAt } from './serviceGroup';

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

// Service-window grouping, in the RESTAURANT's timezone (see serviceGroup.ts).
export function resolveServiceGroup(
  booking: DayBooking,
  windows: ServiceWindow[],
  timeZone: string = DEFAULT_RESTAURANT_TZ,
): ServiceGroupKey {
  return resolveServiceGroupAt(
    booking.slot_time,
    windows,
    wallTimeIn(booking.slot_time, timeZone).hour,
  );
}

export function groupBookings(
  bookings: DayBooking[],
  windows: ServiceWindow[],
  timeZone: string = DEFAULT_RESTAURANT_TZ,
): Record<ServiceGroupKey, DayBooking[]> {
  const groups: Record<ServiceGroupKey, DayBooking[]> = {
    brunch: [],
    lunch: [],
    dinner: [],
    other: [],
  };
  for (const b of bookings) {
    groups[resolveServiceGroup(b, windows, timeZone)].push(b);
  }
  const sorter = (a: DayBooking, b: DayBooking) =>
    new Date(a.slot_time).getTime() - new Date(b.slot_time).getTime();
  groups.brunch.sort(sorter);
  groups.lunch.sort(sorter);
  groups.dinner.sort(sorter);
  groups.other.sort(sorter);
  return groups;
}
