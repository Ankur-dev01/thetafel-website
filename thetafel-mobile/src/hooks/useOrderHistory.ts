// Past orders for one restaurant day (GET /api/dashboard/orders/history).
// Loads when the day changes; pull-to-refresh reloads. No polling: these
// days are over. A slow answer for a day the user already left is dropped.

import { useCallback, useEffect, useRef, useState } from 'react';

import { TafelApiError } from '@/api';
import { getOrderHistory } from '@/api/orders';
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import type { OrderHistoryPayload } from '@/lib/orders/types';

export type OrderHistoryState = {
  data: OrderHistoryPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  refresh: () => Promise<void>;
};

export function useOrderHistory(date: string): OrderHistoryState {
  const [data, setData] = useState<OrderHistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const reqRef = useRef(0);

  const load = useCallback(
    async (isRefresh: boolean) => {
      const reqId = ++reqRef.current;
      const key = screenKeys.orderHistory(date);
      // A day seen before shows at once and refreshes silently.
      const known = isRefresh ? null : readScreen<OrderHistoryPayload>(key);
      if (isRefresh) setRefreshing(true);
      else setLoading(!known);
      if (known) setData(known.data);
      setError(null);
      try {
        const startedIn = screenGeneration();
        const payload = await getOrderHistory(date);
        if (reqId !== reqRef.current) return;
        writeScreen(key, payload, startedIn);
        setData(payload);
      } catch (err) {
        if (reqId !== reqRef.current || known) return;
        setError(
          err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0),
        );
      } finally {
        if (reqId === reqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [date],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  return { data, loading, refreshing, error, refresh };
}
