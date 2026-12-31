// Tabs data hook with 30 s polling and typed mutation helpers.
//
// Mirrors the shape of `useOrders`: focus- and AppState-gated polling, __DEV__ fixture
// fallback only on UNAUTHENTICATED reads, mutations that NEVER fake success
// and refresh only after real server-side confirmation.

import { useCallback, useEffect, useRef, useState } from 'react';

import { notifyDataChanged, onDataChanged } from '@/lib/dataChanges';

import { TafelApiError } from '@/api';
import { getTabs, settleTab, writeOffTab } from '@/api/tabs';

import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import type { TabsPayload } from '@/lib/tabs/types';

import { usePolling } from './usePolling';

export type TabsSource = 'live' | 'fixture';

export type MutationResult = { ok: true } | { ok: false; error: TafelApiError };

export type TabsState = {
  data: TabsPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  source: TabsSource | null;
  fetchedAt: Date | null;

  refresh: () => Promise<void>;
  settle: (id: string) => Promise<MutationResult>;
  writeOff: (id: string, reason: string) => Promise<MutationResult>;
};

const POLL_INTERVAL_MS = 30_000;

export function useTabs(): TabsState {
  // Start from the last list; the load below refreshes it silently.
  const [cached] = useState(() => readScreen<TabsPayload>(screenKeys.tabs));
  const [data, setData] = useState<TabsPayload | null>(cached?.data ?? null);
  const [source, setSource] = useState<TabsSource | null>(cached ? 'live' : null);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(cached?.fetchedAt ?? null);

  const activeReq = useRef(0);
  const inFlight = useRef(false);
  const dataRef = useRef<TabsPayload | null>(cached?.data ?? null);

  // 'initial': skeleton while there is no data. 'refresh': pull-to-refresh
  // spinner. 'silent': background poll or sync after a change; no spinner,
  // and a failure keeps the tabs already on screen.
  const load = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    const reqId = ++activeReq.current;
    inFlight.current = true;
    if (mode === 'refresh') setRefreshing(true);
    else if (mode === 'initial') setLoading(!dataRef.current);
    if (mode !== 'silent') setError(null);
    try {
      const startedIn = screenGeneration();
      const payload = await getTabs();
      if (reqId !== activeReq.current) return;
      writeScreen(screenKeys.tabs, payload, startedIn);
      dataRef.current = payload;
      setData(payload);
      setSource('live');
      setError(null);
      setFetchedAt(new Date());
    } catch (err) {
      if (reqId !== activeReq.current) return;
      const apiErr =
        err instanceof TafelApiError
          ? err
          : new TafelApiError('UNKNOWN', String(err), 0);
      if (__DEV__ && apiErr.kind === 'UNAUTHENTICATED') {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { makeTabsFixture } = require('@/api/dev/tabsFixture') as typeof import('@/api/dev/tabsFixture');
        const fixture = makeTabsFixture();
        dataRef.current = fixture;
        setData(fixture);
        setSource('fixture');
        setError(null);
        setFetchedAt(new Date());
      } else if (mode === 'silent' && dataRef.current) {
        // Keep what is on screen; the offline banner covers lost connection.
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
  }, []);

  const refresh = useCallback(() => load('refresh'), [load]);
  // A background poll never stacks on a request that is still running.
  const poll = useCallback(() => {
    if (!inFlight.current) void load('silent');
  }, [load]);

  useEffect(() => {
    void load(dataRef.current ? 'silent' : 'initial');
  }, [load]);

  // Polls only while the screen is focused and the app is in the
  // foreground. Before, it polled every 30 s with the visible pull-to-refresh
  // spinner, even from a screen in the background.
  usePolling(poll, POLL_INTERVAL_MS);

  // A new order on a tab changes its total.
  useEffect(
    () =>
      onDataChanged((kind) => {
        if (kind === 'orders') poll();
      }),
    [poll],
  );

  const wrap = useCallback(
    async (fn: () => Promise<void>): Promise<MutationResult> => {
      try {
        await fn();
      } catch (err) {
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        return { ok: false, error: apiErr };
      }
      await load('silent');
      notifyDataChanged('tabs'); // Today + Orders follow (APP-9)
      return { ok: true };
    },
    [load],
  );

  const settle = useCallback((id: string) => wrap(() => settleTab(id)), [wrap]);
  const writeOff = useCallback(
    (id: string, reason: string) => wrap(() => writeOffTab(id, reason)),
    [wrap],
  );

  return {
    data,
    loading,
    refreshing,
    error,
    source,
    fetchedAt,
    refresh,
    settle,
    writeOff,
  };
}
