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

import { getToday, TafelApiError, type TodayPayload } from '@/api';

export type TodaySource = 'live' | 'fixture';

export type TodayState = {
  data: TodayPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  source: TodaySource | null;
  fetchedAt: Date | null;
  refresh: () => Promise<void>;
};

export function useToday(): TodayState {
  const [data, setData] = useState<TodayPayload | null>(null);
  const [source, setSource] = useState<TodaySource | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
  // Track the latest data outside render so the catch below can decide
  // whether a NETWORK failure has usable prior data to preserve, without
  // adding `data` to `load`'s dependency array (which would recreate the
  // callback on every fetch and re-fire the mount effect).
  const dataRef = useRef<TodayPayload | null>(null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const load = useCallback(async (isRefresh: boolean) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const payload = await getToday();
      setData(payload);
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
      } else {
        setError(apiErr);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Fire the initial fetch on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(false);
  }, [load]);

  const refresh = useCallback(async () => {
    await load(true);
  }, [load]);

  return { data, loading, refreshing, error, source, fetchedAt, refresh };
}
