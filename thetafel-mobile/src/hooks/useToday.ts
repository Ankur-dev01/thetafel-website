// Today data-fetching hook.
//
// Real API first (`GET /api/dashboard/today` with Bearer). In development,
// if the server rejects the token because the backend Bearer branch is not
// yet deployed (see Phase 5A pre-check), we fall back to the dev fixture
// and mark `source: 'fixture'` so the UI can render a prominent banner.
//
// The 401→fixture fallback is **strictly dev-only**. Production builds
// (`__DEV__ === false`) let the error propagate so the UI renders its
// ErrorState instead of silently masking a real problem.

import { useCallback, useEffect, useRef, useState } from 'react';
import { onDataChanged } from '@/lib/dataChanges';

import { getToday, TafelApiError, type TodayPayload } from '@/api';
import { getBookings } from '@/api/bookings';
import { currentRestaurantTimeZone } from '@/hooks/useRestaurantTime';
import { addDays, restaurantToday } from '@/lib/time/restaurantTime';

import { usePolling } from './usePolling';

/** Same cadence as the website's Today page. */
const POLL_INTERVAL_MS = 60_000;

export type TodaySource = 'live' | 'fixture';

export type TodayState = {
  data: TodayPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  source: TodaySource | null;
  fetchedAt: Date | null;
  /** Expected (pending/confirmed) bookings on the restaurant's tomorrow, for
   *  "Nothing more today · 1 booking tomorrow". Null when unknown (role
   *  cannot read bookings, or the request failed). */
  tomorrowBookingCount: number | null;
  refresh: () => Promise<void>;
};

/** Best-effort: never throws, never blocks Today. */
async function loadTomorrowCount(): Promise<number | null> {
  try {
    const tomorrow = addDays(restaurantToday(currentRestaurantTimeZone()), 1);
    const day = await getBookings(tomorrow);
    return day.bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed').length;
  } catch {
    return null;
  }
}

export function useToday(options: { withTomorrow?: boolean } = {}): TodayState {
  const withTomorrow = options.withTomorrow === true;
  const [data, setData] = useState<TodayPayload | null>(null);
  const [source, setSource] = useState<TodaySource | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
  const [tomorrowBookingCount, setTomorrowBookingCount] = useState<number | null>(null);
  // Track the latest data outside render so the catch below can decide
  // whether a NETWORK failure has usable prior data to preserve, without
  // adding `data` to `load`'s dependency array (which would recreate the
  // callback on every fetch and re-fire the mount effect).
  const dataRef = useRef<TodayPayload | null>(null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const inFlight = useRef(false);

  // silent = background poll (APP-8): no spinner, skipped while another load
  // runs, and a failure keeps the data already on screen.
  const load = useCallback(async (isRefresh: boolean, silent = false) => {
    if (silent && inFlight.current) return;
    inFlight.current = true;
    if (!silent) {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
    }
    try {
      const [payload, tomorrow] = await Promise.all([
        getToday(),
        withTomorrow ? loadTomorrowCount() : Promise.resolve(null),
      ]);
      setData(payload);
      // Also after a silent poll: back online, the error must go away by itself.
      setError(null);
      setTomorrowBookingCount(tomorrow);
      setSource('live');
      setFetchedAt(new Date());
    } catch (err) {
      const apiErr =
        err instanceof TafelApiError
          ? err
          : new TafelApiError('UNKNOWN', String(err), 0);
      // Dev-only fallback so the Today UI can be developed while the backend
      // Bearer branch is un-deployed. Production surfaces the real error.
      if (__DEV__ && apiErr.kind === 'UNAUTHENTICATED') {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { makeTodayFixture } = require('@/api/dev/todayFixture') as typeof import('@/api/dev/todayFixture');
        setData(makeTodayFixture());
        setSource('fixture');
        setError(null);
        setFetchedAt(new Date());
      } else if (apiErr.kind === 'NETWORK' && dataRef.current) {
        // Offline / network hiccup with data already on screen — keep it
        // and stay silent. The global offline banner already tells the
        // operator why the data isn't refreshing; a duplicate error card
        // would only contradict it.
      } else if (silent && dataRef.current) {
        // Keep what is on screen; the next poll or a pull-to-refresh retries.
      } else {
        setError(apiErr);
      }
    } finally {
      inFlight.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, [withTomorrow]);

  // Fire the initial fetch on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(false);
  }, [load]);

  const refresh = useCallback(async () => {
    await load(true);
  }, [load]);

  // Keep the data and "Updated HH:MM" fresh while Today is open (APP-8).
  const poll = useCallback(() => void load(true, true), [load]);
  usePolling(poll, POLL_INTERVAL_MS);
  // Any order/tab/booking change made elsewhere in the app: refresh now
  // instead of waiting for the next 60 s poll (APP-9).
  useEffect(() => onDataChanged((kind) => {
    if (kind !== 'guests') poll();
  }), [poll]);

  return { data, loading, refreshing, error, source, fetchedAt, tomorrowBookingCount, refresh };
}
