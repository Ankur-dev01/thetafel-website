// Service-window grouping (brunch / lunch / dinner / other), ported from the
// website's lib/dashboard/bookings/serviceGroup.ts.
//
// `restaurantHour` is the booking's hour on the RESTAURANT's wall clock
// (wallTimeIn(slot, restaurantTimeZone).hour), never the phone's: a 20:00
// Amsterdam booking is 00:30 on a phone in India and must still be dinner.
//
// Dependency-free so the unit specs can import it with `node --test`.

export type ServiceGroupWindow = {
  tag_lunch: boolean;
  tag_dinner: boolean;
  tag_brunch: boolean;
  open_utc: string;
  close_utc: string;
};

export type ServiceGroup = 'brunch' | 'lunch' | 'dinner' | 'other';

/** Multi-tagged windows (lunch + dinner) split at this restaurant-local hour. */
export const DINNER_START_HOUR = 17;

export function resolveServiceGroupAt(
  slotIso: string,
  windows: readonly ServiceGroupWindow[],
  restaurantHour: number,
): ServiceGroup {
  const slot = new Date(slotIso).getTime();
  const window = windows.find(
    (w) => new Date(w.open_utc).getTime() <= slot && slot < new Date(w.close_utc).getTime(),
  );
  if (!window) return 'other';
  if (window.tag_brunch && !window.tag_lunch && !window.tag_dinner) return 'brunch';
  if (window.tag_lunch && window.tag_dinner) {
    return restaurantHour < DINNER_START_HOUR ? 'lunch' : 'dinner';
  }
  if (window.tag_lunch) return 'lunch';
  if (window.tag_dinner) return 'dinner';
  if (window.tag_brunch) return 'brunch';
  // Untagged window: guess from the restaurant-local hour.
  if (restaurantHour < 12) return 'brunch';
  if (restaurantHour < DINNER_START_HOUR) return 'lunch';
  return 'dinner';
}
