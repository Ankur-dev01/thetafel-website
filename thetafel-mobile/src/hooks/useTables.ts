// Tables data hook. 10 s polling while the Tables screen is focused and the
// app is in the foreground (matches orders / kitchen cadence per contract
// §5). Read-only — this hook never mutates; Settle / write-off still goes
// through useTabs since those are tab ops.
//
// `getTables` is accessible to owner / manager / service; kitchen gets 403
// and the central deactivated/forbidden handling in apiRequest surfaces
// that as a normal error.
//
// Before this rewrite `load` depended on `data`, and the mount effect
// depended on `load`. Every response created a new `load`, which re-ran the
// effect, which fetched again: an endless request loop (about two requests
// a second, even with another tab open). `load` is now stable and reads the
// current data through a ref; polling goes through the shared usePolling.

import { useCallback, useEffect, useRef, useState } from 'react';

import { TafelApiError } from '@/api';
import { getTables, type TablesResponse } from '@/api/tables';
import { onDataChanged } from '@/lib/dataChanges';
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';

import { usePolling } from './usePolling';

export type TablesState = {
  data: TablesResponse | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  fetchedAt: Date | null;
  refresh: () => Promise<void>;
};

const POLL_INTERVAL_MS = 10_000;

type LoadMode = 'initial' | 'refresh' | 'silent';

export function useTables(): TablesState {
  // Start from the last list; the load below refreshes it silently.
  const [cached] = useState(() => readScreen<TablesResponse>(screenKeys.tables));
  const [data, setData] = useState<TablesResponse | null>(cached?.data ?? null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(cached?.fetchedAt ?? null);
  const activeReq = useRef(0);
  const inFlight = useRef(false);
  const dataRef = useRef<TablesResponse | null>(cached?.data ?? null);

  const load = useCallback(async (mode: LoadMode) => {
    if (mode === 'refresh') setRefreshing(true);
    else if (mode === 'initial' && !dataRef.current) setLoading(true);
    const token = ++activeReq.current;
    inFlight.current = true;
    try {
      const startedIn = screenGeneration();
      const res = await getTables();
      if (token !== activeReq.current) return;
      writeScreen(screenKeys.tables, res, startedIn);
      dataRef.current = res;
      setData(res);
      setError(null);
      setFetchedAt(new Date());
    } catch (err) {
      if (token !== activeReq.current) return;
      const apiErr =
        err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
      // A failed background poll keeps the tables on screen (network blip);
      // the global offline banner already tells the operator. A first load
      // or a pull-to-refresh that fails shows the error.
      if (!(mode === 'silent' && dataRef.current)) setError(apiErr);
    } finally {
      if (token === activeReq.current) {
        inFlight.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  const refresh = useCallback(() => load('refresh'), [load]);
  // A background poll never stacks on a request that is still running.
  const poll = useCallback(() => {
    if (!inFlight.current) void load('silent');
  }, [load]);

  // First load, once.
  useEffect(() => {
    void load(dataRef.current ? 'silent' : 'initial');
  }, [load]);

  usePolling(poll, POLL_INTERVAL_MS);

  // A tab settled or written off, or an order placed, changes table occupancy.
  useEffect(
    () =>
      onDataChanged((kind) => {
        if (kind === 'tabs' || kind === 'orders') poll();
      }),
    [poll],
  );

  return { data, loading, refreshing, error, fetchedAt, refresh };
}
