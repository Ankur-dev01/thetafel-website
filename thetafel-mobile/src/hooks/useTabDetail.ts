// One tab with its orders and items (GET /api/dashboard/tabs/[id]), plus
// the two close actions.
//
// The detail endpoint also returns closed tabs. Before this hook the tab
// screen looked the tab up in the open-tabs list, so right after a
// successful settle it showed "Tab not found". Now it shows the closed tab.

import { useCallback, useEffect, useRef, useState } from 'react';

import { TafelApiError } from '@/api';
import { getTabDetail, settleTab, writeOffTab } from '@/api/tabs';
import { notifyDataChanged, onDataChanged } from '@/lib/dataChanges';
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import type { TabDetailPayload } from '@/lib/tabs/types';

import { usePolling } from './usePolling';
import type { MutationResult } from './useTabs';

export type TabDetailState = {
  data: TabDetailPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  refresh: () => Promise<void>;
  settle: () => Promise<MutationResult>;
  writeOff: (reason: string) => Promise<MutationResult>;
};

const POLL_INTERVAL_MS = 30_000;

function toApiError(err: unknown): TafelApiError {
  return err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
}

export function useTabDetail(id: string | undefined): TabDetailState {
  // Opened before: show that at once; the load below refreshes it silently.
  const [cached] = useState(() => readScreen<TabDetailPayload>(id ? screenKeys.tab(id) : null));
  const [data, setData] = useState<TabDetailPayload | null>(cached?.data ?? null);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const activeReq = useRef(0);
  const inFlight = useRef(false);
  const dataRef = useRef<TabDetailPayload | null>(cached?.data ?? null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      if (!id) {
        setLoading(false);
        return;
      }
      const reqId = ++activeReq.current;
      inFlight.current = true;
      if (mode === 'refresh') setRefreshing(true);
      else if (mode === 'initial') setLoading(!dataRef.current);
      try {
        const startedIn = screenGeneration();
        const payload = await getTabDetail(id);
        if (reqId !== activeReq.current) return;
        writeScreen(screenKeys.tab(id), payload, startedIn);
        dataRef.current = payload;
        setData(payload);
        setError(null);
      } catch (err) {
        if (reqId !== activeReq.current) return;
        const apiErr = toApiError(err);
        // A failed background poll keeps the tab on screen.
        if (!(mode === 'silent' && dataRef.current)) {
          if (apiErr.status === 404) {
            dataRef.current = null;
            setData(null);
          }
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
    [id],
  );

  const refresh = useCallback(() => load('refresh'), [load]);
  // A background poll never stacks on a request that is still running.
  const poll = useCallback(() => {
    if (!inFlight.current) void load('silent');
  }, [load]);

  useEffect(() => {
    void load(dataRef.current ? 'silent' : 'initial');
  }, [load]);

  // Only poll while the tab is open; a closed tab no longer changes.
  const isOpen = data?.tab.status === 'open';
  usePolling(poll, POLL_INTERVAL_MS, isOpen);

  // A new order or a close from another screen changes this tab.
  useEffect(
    () =>
      onDataChanged((kind) => {
        if (kind === 'orders' || kind === 'tabs') poll();
      }),
    [poll],
  );

  const wrap = useCallback(
    async (fn: () => Promise<void>): Promise<MutationResult> => {
      try {
        await fn();
      } catch (err) {
        return { ok: false, error: toApiError(err) };
      }
      await load('silent');
      notifyDataChanged('tabs'); // Tables, Today and Orders follow (APP-9)
      return { ok: true };
    },
    [load],
  );

  const settle = useCallback(
    () => (id ? wrap(() => settleTab(id)) : Promise.resolve<MutationResult>({ ok: false, error: new TafelApiError('UNKNOWN', 'no tab id', 0) })),
    [id, wrap],
  );
  const writeOff = useCallback(
    (reason: string) =>
      id
        ? wrap(() => writeOffTab(id, reason))
        : Promise.resolve<MutationResult>({ ok: false, error: new TafelApiError('UNKNOWN', 'no tab id', 0) }),
    [id, wrap],
  );

  return { data, loading, refreshing, error, refresh, settle, writeOff };
}
