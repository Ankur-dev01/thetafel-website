// Tables data hook. 10 s polling while foregrounded (matches orders /
// kitchen cadence per contract §5). Read-only — this hook never mutates;
// Settle / write-off still goes through useTabs since those are tab ops.
//
// `getTables` is accessible to owner / manager / service; kitchen gets 403
// and the central deactivated/forbidden handling in apiRequest surfaces
// that as a normal error.

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { TafelApiError } from '@/api';
import { getTables, type TablesResponse } from '@/api/tables';

export type TablesState = {
  data: TablesResponse | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  fetchedAt: Date | null;
  refresh: () => Promise<void>;
};

const POLL_INTERVAL_MS = 10_000;

export function useTables(): TablesState {
  const [data, setData] = useState<TablesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
  const activeReq = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  const load = useCallback(async (isRefresh: boolean) => {
    if (isRefresh) setRefreshing(true);
    else if (!data) setLoading(true);
    const token = ++activeReq.current;
    try {
      const res = await getTables();
      if (token !== activeReq.current) return;
      setData(res);
      setError(null);
      setFetchedAt(new Date());
    } catch (err) {
      if (token !== activeReq.current) return;
      const apiErr =
        err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
      // Keep stale data on screen if we had it (network blip); only wipe
      // on first-load failure. The global offline banner + deactivated
      // handling in apiRequest already cover the big cases.
      setError(apiErr);
    } finally {
      if (token === activeReq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [data]);
  // dataRef avoids re-firing the mount effect every time data changes.
  const dataRef = useRef<TablesResponse | null>(null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false);
    const start = () => {
      if (timerRef.current) return;
      timerRef.current = setInterval(() => {
        if (appStateRef.current === 'active') void load(false);
      }, POLL_INTERVAL_MS);
    };
    const stop = () => {
      if (!timerRef.current) return;
      clearInterval(timerRef.current);
      timerRef.current = null;
    };
    start();
    const sub = AppState.addEventListener('change', (next) => {
      appStateRef.current = next;
      if (next === 'active') {
        start();
        void load(false);
      } else {
        stop();
      }
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [load]);

  return { data, loading, refreshing, error, fetchedAt, refresh };
}
