// Tabs data hook with 30 s polling and typed mutation helpers.
//
// Mirrors the shape of `useOrders`: AppState-gated polling, __DEV__ fixture
// fallback only on UNAUTHENTICATED reads, mutations that NEVER fake success
// and refresh only after real server-side confirmation.

import { useCallback, useEffect, useRef, useState } from 'react';
import { notifyDataChanged } from '@/lib/dataChanges';
import { AppState, type AppStateStatus } from 'react-native';

import { TafelApiError } from '@/api';
import { getTabs, settleTab, writeOffTab } from '@/api/tabs';

import type { TabsPayload } from '@/lib/tabs/types';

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
  const [data, setData] = useState<TabsPayload | null>(null);
  const [source, setSource] = useState<TabsSource | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);

  const activeReq = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  const load = useCallback(async (isRefresh: boolean) => {
    const reqId = ++activeReq.current;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const payload = await getTabs();
      if (reqId !== activeReq.current) return;
      setData(payload);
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
        const { makeTabsFixture } = require('@/api/dev/tabsFixture') as typeof import('@/api/dev/tabsFixture');
        setData(makeTabsFixture());
        setSource('fixture');
        setError(null);
        setFetchedAt(new Date());
      } else {
        setError(apiErr);
      }
    } finally {
      if (reqId === activeReq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(false);

    function startPoll() {
      stopPoll();
      timerRef.current = setInterval(() => {
        void load(true);
      }, POLL_INTERVAL_MS);
    }
    function stopPoll() {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    if (appStateRef.current === 'active') startPoll();

    const sub = AppState.addEventListener('change', (next) => {
      const prev = appStateRef.current;
      appStateRef.current = next;
      if (next === 'active') {
        if (prev !== 'active') void load(true);
        startPoll();
      } else {
        stopPoll();
      }
    });

    return () => {
      stopPoll();
      sub.remove();
    };
  }, [load]);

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
      await load(true);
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
