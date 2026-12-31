// Day-scoped bookings hook: fetches `/api/dashboard/bookings?date=…`, exposes
// mutation helpers, and refreshes after any success. Read-only fixture fall-
// back in __DEV__ when the live GET returns UNAUTHENTICATED (backend Bearer
// branch un-deployed). Mutations are NEVER faked — a 401 always surfaces.

import { useCallback, useEffect, useRef, useState } from 'react';
import { notifyDataChanged } from '@/lib/dataChanges';

import { TafelApiError } from '@/api';
import {
  attendBooking,
  cancelBooking,
  createWalkIn,
  getBookings,
  markNoShow,
  type WalkInBody,
  type WalkInResult,
} from '@/api/bookings';
import { currentRestaurantTimeZone } from '@/hooks/useRestaurantTime';
import type { BookingsDayPayload } from '@/lib/bookings/types';
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import { restaurantToday } from '@/lib/time/restaurantTime';

import { usePolling } from './usePolling';

/** Same cadence as the website's Bookings page. */
const POLL_INTERVAL_MS = 30_000;

export type BookingsSource = 'live' | 'fixture';

export type BookingsState = {
  civilDate: string;
  data: BookingsDayPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  source: BookingsSource | null;
  fetchedAt: Date | null;
  setDate: (civilDate: string) => void;
  refresh: () => Promise<void>;

  // Mutation helpers — each returns { ok, error? }, refreshes on success.
  attend: (id: string) => Promise<MutationResult>;
  noShow: (id: string) => Promise<MutationResult>;
  cancel: (id: string, reason?: string) => Promise<MutationResult>;
  walkIn: (body: WalkInBody) => Promise<MutationResult<WalkInResult>>;
};

export type MutationResult<T = void> = { ok: true; data: T } | { ok: false; error: TafelApiError };

/** Today's civil date in the RESTAURANT's timezone (never the phone's). */
export function todayCivilDate(): string {
  return restaurantToday(currentRestaurantTimeZone());
}

export function useBookings(initialDate: string = todayCivilDate()): BookingsState {
  const [civilDate, setCivilDate] = useState(initialDate);
  // Start from the last copy of this day; the load below refreshes it silently.
  const [cached] = useState(() => readScreen<BookingsDayPayload>(screenKeys.bookingsDay(initialDate)));
  const [data, setData] = useState<BookingsDayPayload | null>(cached?.data ?? null);
  const [source, setSource] = useState<BookingsSource | null>(cached ? 'live' : null);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(cached?.fetchedAt ?? null);
  const activeReq = useRef(0);
  const inFlight = useRef(false);
  // See useToday: track the latest payload outside render so a NETWORK
  // failure can be swallowed silently when usable data is already visible.
  const dataRef = useRef<BookingsDayPayload | null>(cached?.data ?? null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const load = useCallback(
    // silent = background poll (APP-8): no spinner, skipped while another
    // load runs, and a failure keeps the data already on screen.
    async (target: string, isRefresh: boolean, silent = false) => {
      if (silent && inFlight.current) return;
      const reqId = ++activeReq.current;
      inFlight.current = true;
      if (!silent) {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);
      }
      try {
        const startedIn = screenGeneration();
        const payload = await getBookings(target);
        if (reqId !== activeReq.current) return;
        writeScreen(screenKeys.bookingsDay(target), payload, startedIn);
        setData(payload);
        // Also after a silent poll: back online, the error must go away by itself.
        setError(null);
        setSource('live');
        setFetchedAt(new Date());
      } catch (err) {
        if (reqId !== activeReq.current) return;
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        if (__DEV__ && apiErr.kind === 'UNAUTHENTICATED') {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const { makeBookingsFixture } = require('@/api/dev/bookingsFixture') as typeof import('@/api/dev/bookingsFixture');
          setData(makeBookingsFixture(target));
          setSource('fixture');
          setError(null);
          setFetchedAt(new Date());
        } else if (apiErr.kind === 'NETWORK' && dataRef.current) {
          // Offline / network hiccup with data already on screen — keep
          // it and stay silent so the global offline banner isn't
          // contradicted by a duplicate error card underneath.
        } else if (silent && dataRef.current) {
          // Keep what is on screen; the next poll or a pull-to-refresh retries.
        } else {
          setError(apiErr);
        }
      } finally {
        if (reqId === activeReq.current) {
          inFlight.current = false;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  // Fire the initial fetch on mount and whenever the day changes. A day seen
  // before shows at once; any other day starts empty, so the previous day's
  // bookings never stand under the new date.
  useEffect(() => {
    const known = readScreen<BookingsDayPayload>(screenKeys.bookingsDay(civilDate));
    dataRef.current = known?.data ?? null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(known?.data ?? null);
    setFetchedAt(known?.fetchedAt ?? null);
    inFlight.current = false; // a request for the previous day must not hold this one back
    if (known) {
      setLoading(false);
      setRefreshing(false);
      setError(null);
      void load(civilDate, true, true);
    } else {
      void load(civilDate, false);
    }
  }, [civilDate, load]);

  const refresh = useCallback(async () => {
    await load(civilDate, true);
  }, [civilDate, load]);

  // True while the screen shows "today". Then the day follows the clock: an
  // app left open overnight (or opened from the background next morning)
  // moves on to the new day instead of staying on yesterday.
  const followsToday = useRef(initialDate === todayCivilDate());

  const setDate = useCallback((next: string) => {
    followsToday.current = next === todayCivilDate();
    setCivilDate(next);
  }, []);

  // Keep the day and "Updated HH:MM" fresh while Bookings is open (APP-8).
  const poll = useCallback(() => {
    if (followsToday.current) {
      const today = todayCivilDate();
      if (today !== civilDate) {
        setCivilDate(today); // the effect above loads the new day
        return;
      }
    }
    void load(civilDate, true, true);
  }, [civilDate, load]);
  usePolling(poll, POLL_INTERVAL_MS);

  // ─── Mutation helpers ────────────────────────────────────────────────────
  // Each hits the real endpoint. On success we re-fetch the day so the
  // updated status/deposit reflects immediately. We never optimistically
  // set the local status — a partial success on the server would then
  // silently lie to the operator.
  const wrap = useCallback(
    async <T>(fn: () => Promise<T>): Promise<MutationResult<T>> => {
      try {
        const result = await fn();
        // On success, refresh the day so the operator sees the new state.
        await load(civilDate, true);
        notifyDataChanged('bookings'); // Today follows (APP-9)
        return { ok: true, data: result };
      } catch (err) {
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        return { ok: false, error: apiErr };
      }
    },
    [civilDate, load],
  );

  const attend = useCallback((id: string) => wrap(() => attendBooking(id)), [wrap]);
  const noShow = useCallback((id: string) => wrap(() => markNoShow(id)), [wrap]);
  const cancel = useCallback(
    (id: string, reason?: string) => wrap(() => cancelBooking(id, reason)),
    [wrap],
  );
  const walkIn = useCallback((body: WalkInBody) => wrap(() => createWalkIn(body)), [wrap]);

  return {
    civilDate,
    data,
    loading,
    refreshing,
    error,
    source,
    fetchedAt,
    setDate,
    refresh,
    attend,
    noShow,
    cancel,
    walkIn,
  };
}
