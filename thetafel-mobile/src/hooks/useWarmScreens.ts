// Fetches the main tabs in the background once after sign-in or app start,
// so that the first tap on Bookings, Orders, Tables or Menu shows data right
// away instead of a loading screen (see lib/screenCache.ts).
//
// Waits a moment so Today, the screen being looked at, goes first, and runs
// one request at a time. Failures are ignored: the tab loads itself on open.

import { useEffect } from 'react';

import { getBookings } from '@/api/bookings';
import { getOrders } from '@/api/orders';
import { getTables } from '@/api/tables';
import { getTabs } from '@/api/tabs';
import { currentRestaurantTimeZone } from '@/hooks/useRestaurantTime';
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import { restaurantToday } from '@/lib/time/restaurantTime';
import { useMenuStore } from '@/state/menuStore';
import { useMeStore } from '@/state/meStore';

const START_AFTER_MS = 800;

async function warm(key: string, fetchFn: () => Promise<unknown>): Promise<void> {
  if (readScreen(key)) return;
  const startedIn = screenGeneration();
  try {
    const payload = await fetchFn();
    // The screen may have loaded itself meanwhile; its answer is newer.
    if (!readScreen(key)) writeScreen(key, payload, startedIn);
  } catch {
    // The screen loads itself when it is opened.
  }
}

export function useWarmScreens(signedIn: boolean): void {
  const tabs = useMeStore((s) => s.data?.tabs.join(',') ?? null);

  useEffect(() => {
    if (!signedIn || tabs === null) return undefined;
    const open = new Set(tabs.split(','));
    let stopped = false;
    const timer = setTimeout(async () => {
      const day = restaurantToday(currentRestaurantTimeZone());
      const steps: [string, () => Promise<void>][] = [
        ['orders', () => warm(screenKeys.orders, getOrders)],
        ['bookings', () => warm(screenKeys.bookingsDay(day), () => getBookings(day))],
        ['tables', () => warm(screenKeys.tabs, getTabs)],
        ['tables', () => warm(screenKeys.tables, getTables)],
        [
          'menu',
          async () => {
            const menu = useMenuStore.getState();
            if (!menu.data && !menu.loading) await menu.load('silent');
          },
        ],
      ];
      for (const [tab, run] of steps) {
        if (stopped) return;
        if (open.has(tab)) await run();
      }
    }, START_AFTER_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [signedIn, tabs]);
}
