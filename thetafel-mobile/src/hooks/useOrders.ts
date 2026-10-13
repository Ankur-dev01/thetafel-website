// Orders data hook with 10s polling and typed mutation helpers.
//
// Poll behavior:
//   - Every 10 s while the app is foregrounded (AppState 'active').
//   - The website polls on this cadence too (contract §5 Orders).
//   - Kitchen mode uses the same interval; new-order chime is handled
//     by the kitchen screen, not here.
//   - Pauses when the app goes to background; resumes on foreground.
//   - Manual pull-to-refresh coexists with polling.
//
// Fixture behavior:
//   - Read-only. In __DEV__, on an UNAUTHENTICATED response, we fall back
//     to a synthetic OrdersPayload with a visible banner.
//   - Mutations are NEVER faked. A 401 on a mutation always surfaces
//     "Not connected to production yet." — the fixture is not mutated.

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { TafelApiError } from '@/api';
import {
  advanceOrder,
  cancelOrder,
  getOrders,
  refundOrder,
} from '@/api/orders';

import type { OrderStatus, OrdersPayload } from '@/lib/orders/types';

export type OrdersSource = 'live' | 'fixture';

export type MutationResult = { ok: true } | { ok: false; error: TafelApiError };

export type OrdersState = {
  data: OrdersPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  source: OrdersSource | null;
  fetchedAt: Date | null;

  refresh: () => Promise<void>;

  advance: (id: string, to: OrderStatus) => Promise<MutationResult>;
  cancel: (id: string, reason?: string) => Promise<MutationResult>;
  refund: (id: string, reason?: string) => Promise<MutationResult>;
};

const POLL_INTERVAL_MS = 10_000;

export function useOrders(): OrdersState {
  const [data, setData] = useState<OrdersPayload | null>(null);
  const [source, setSource] = useState<OrdersSource | null>(null);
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
      const payload = await getOrders();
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
        const { makeOrdersFixture } = require('@/api/dev/ordersFixture') as typeof import('@/api/dev/ordersFixture');
        setData(makeOrdersFixture());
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

  // Initial load + polling lifecycle.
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
        if (prev !== 'active') void load(true); // refresh once on foreground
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

  // ─── Mutations ─────────────────────────────────────────────────────────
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
      await load(true); // refresh only after real success
      return { ok: true };
    },
    [load],
  );

  const advance = useCallback(
    (id: string, to: OrderStatus) => wrap(() => advanceOrder(id, to)),
    [wrap],
  );
  const cancel = useCallback(
    (id: string, reason?: string) => wrap(() => cancelOrder(id, reason)),
    [wrap],
  );
  const refund = useCallback(
    (id: string, reason?: string) => wrap(() => refundOrder(id, reason)),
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
    advance,
    cancel,
    refund,
  };
}
