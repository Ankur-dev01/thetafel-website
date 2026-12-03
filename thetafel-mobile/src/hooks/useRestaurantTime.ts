// The restaurant's timezone + the app language, for every screen that decides
// a calendar day, a time of day or a relative time (APP-8). Never use the
// phone's timezone or locale for those.

import { useT } from '@/i18n';
import {
  restaurantTimeZone,
  restaurantToday,
  type AppLocale,
} from '@/lib/time/restaurantTime';
import { useMeStore } from '@/state/meStore';

export function useRestaurantTime() {
  const me = useMeStore((s) => s.data);
  // Subscribing through useT re-renders on a language switch.
  const { i18n } = useT();
  const locale: AppLocale = (i18n.language ?? '').startsWith('en') ? 'en' : 'nl';
  const timeZone = restaurantTimeZone(me);
  return {
    timeZone,
    locale,
    /** Restaurant's civil date right now (recomputed on every render). */
    today: restaurantToday(timeZone),
  };
}

/** Non-hook access for code outside React (hooks' default arguments, etc.). */
export function currentRestaurantTimeZone(): string {
  return restaurantTimeZone(useMeStore.getState().data);
}
