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
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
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
    const startedIn = screenGeneration();
    const day = await getBookings(tomorrow);
    writeScreen(screenKeys.bookingsDay(tomorrow), day, startedIn); // Bookings can show it at once
    return day.bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed').length;
  } catch {
    return null;
  }
}

export function useToday(options: { withTomorrow?: boolean } = {}): TodayState {
  const withTomorrow = options.withTomorrow === true;
  // Start from what Today showed last; the load below refreshes it silently.
  const [cached] = useState(() => readScreen<TodayPayload>(screenKeys.today));
  const [data, setData] = useState<TodayPayload | null>(cached?.data ?? null);
  const [source, setSource] = useState<TodaySource | null>(cached ? 'live' : null);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(cached?.fetchedAt ?? null);
  const [tomorrowBookingCount, setTomorrowBookingCount] = useState<number | null>(null);
  // Track the latest data outside render so the catch below can decide
  // whether a NETWORK failure has usable prior data to preserve, without
  // adding `data` to `load`'s dependency array (which would recreate the
  // callback on every fetch and re-fire the mount effect).
  const dataRef = useRef<TodayPayload | null>(cached?.data ?? null);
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
      const startedIn = screenGeneration();
      const payload = await getToday();
      writeScreen(screenKeys.today, payload, startedIn);
      setData(payload);
      // Also after a silent poll: back online, the error must go away by itself.
      setError(null);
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
  }, []);

  // One line at the bottom of the screen, so Today never waits for it. It is
  // kept out of `load`: /me switches it on a moment after the start, which used
  // to load all of Today a second time.
  const loadTomorrow = useCallback(() => {
    if (withTomorrow) void loadTomorrowCount().then(setTomorrowBookingCount);
  }, [withTomorrow]);
  useEffect(loadTomorrow, [loadTomorrow]);

  // Fire the initial fetch on mount.
  useEffect(() => {
    if (dataRef.current) load(true, true);
    else load(false);
  }, [load]);

  const refresh = useCallback(async () => {
    loadTomorrow();
    await load(true);
  }, [load, loadTomorrow]);

  // Keep the data and "Updated HH:MM" fresh while Today is open (APP-8).
  const poll = useCallback(() => {
    loadTomorrow();
    void load(true, true);
  }, [load, loadTomorrow]);
  usePolling(poll, POLL_INTERVAL_MS);
  // Any order/tab/booking change made elsewhere in the app: refresh now
  // instead of waiting for the next 60 s poll (APP-9).
  useEffect(() => onDataChanged((kind) => {
    if (kind !== 'guests') poll();
  }), [poll]);

  return { data, loading, refreshing, error, source, fetchedAt, tomorrowBookingCount, refresh };
}
