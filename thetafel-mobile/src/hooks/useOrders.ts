// Orders data hook with 10s polling and typed mutation helpers.
//
// Poll behavior:
//   - Every 10 s while the screen is focused and the app is foregrounded,
//     plus once immediately on returning to the foreground (usePolling).
//   - Kitchen mode uses the same interval; new-order chime is handled
//     by the kitchen screen, not here.
//   - Polls are silent (APP-8): no pull-to-refresh spinner every 10 s.
//   - Manual pull-to-refresh coexists with polling.
//
// Fixture behavior:
//   - Read-only. In __DEV__, on an UNAUTHENTICATED response, we fall back
//     to a synthetic OrdersPayload with a visible banner.
//   - Mutations are NEVER faked. A 401 on a mutation always surfaces
//     "Not connected to production yet." — the fixture is not mutated.

import { useCallback, useEffect, useRef, useState } from 'react';
import { notifyDataChanged, onDataChanged } from '@/lib/dataChanges';

import { TafelApiError } from '@/api';
import {
  advanceOrder,
  cancelOrder,
  getOrders,
  refundOrder,
} from '@/api/orders';

import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import type { OrderStatus, OrdersPayload } from '@/lib/orders/types';

import { usePolling } from './usePolling';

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
  // Start from the last list; the load below refreshes it silently. `source`
  // stays null until the server answers: the new-order chime must not compare
  // against an old list (useOrderNotifier).
  const [cached] = useState(() => readScreen<OrdersPayload>(screenKeys.orders));
  const [data, setData] = useState<OrdersPayload | null>(cached?.data ?? null);
  const [source, setSource] = useState<OrdersSource | null>(null);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(cached?.fetchedAt ?? null);

  const activeReq = useRef(0);
  const inFlight = useRef(false);
  const dataRef = useRef<OrdersPayload | null>(cached?.data ?? null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // silent = background poll: no spinner, skipped while another load runs,
  // and a failure keeps the data already on screen.
  const load = useCallback(async (isRefresh: boolean, silent = false) => {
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
      const payload = await getOrders();
      if (reqId !== activeReq.current) return;
      writeScreen(screenKeys.orders, payload, startedIn);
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
        const { makeOrdersFixture } = require('@/api/dev/ordersFixture') as typeof import('@/api/dev/ordersFixture');
        setData(makeOrdersFixture());
        setSource('fixture');
        setError(null);
        setFetchedAt(new Date());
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
  }, []);

  const refresh = useCallback(() => load(true), [load]);

  // Initial load; then silent polls while the screen is open.
  useEffect(() => {
    if (dataRef.current) load(true, true);
    else load(false);
  }, [load]);
  const poll = useCallback(() => void load(true, true), [load]);
  usePolling(poll, POLL_INTERVAL_MS);
  // A tab closed elsewhere completes its orders: refresh silently (APP-9).
  useEffect(() => onDataChanged((kind) => {
    if (kind === 'tabs') poll();
  }), [poll]);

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
      notifyDataChanged('orders'); // Today's counts follow (APP-9)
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
