// Paginated guest list hook. Mirrors the website contract:
//   GET /api/dashboard/guests?q=&page=  (Plus+)
// Server page size is fixed at 50. We keep `rows` as the accumulated list
// across loaded pages for a "Load more" flow; `page` is the HIGHEST page
// loaded so far.

import { useCallback, useEffect, useRef, useState } from 'react';

import { TafelApiError } from '@/api';
import { getGuests, type GuestListPage, type GuestRow } from '@/api/guests';
import { onDataChanged } from '@/lib/dataChanges';
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';

export type GuestsState = {
  rows: GuestRow[];
  total: number;
  page: number;
  pageSize: number;
  query: string;
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  error: TafelApiError | null;
  setQuery: (q: string) => void;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
};

export function useGuests(initialQuery = ''): GuestsState {
  const [query, setQueryState] = useState(initialQuery);
  // Start from the last unfiltered list; the load below refreshes it silently.
  const [cached] = useState(() => (initialQuery === '' ? readScreen<GuestListPage>(screenKeys.guests) : null));
  const [rows, setRows] = useState<GuestRow[]>(cached?.data.rows ?? []);
  const [total, setTotal] = useState(cached?.data.total ?? 0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(cached?.data.pageSize ?? 50);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const activeReq = useRef(0);

  // silent: a background sync after a guest changed elsewhere; no spinner,
  // and a failure keeps the list on screen.
  const loadFirst = useCallback(async (q: string, isRefresh: boolean, silent = false) => {
    const reqId = ++activeReq.current;
    // This request supersedes any "load more" still running; its finally
    // won't run its own reset (stale request id), so clear the flag here.
    // Before, changing the search mid-load left the footer spinner stuck.
    setLoadingMore(false);
    if (!silent) {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
    }
    try {
      const startedIn = screenGeneration();
      const res = await getGuests({ q, page: 1 });
      if (reqId !== activeReq.current) return;
      if (q === '') writeScreen(screenKeys.guests, res, startedIn);
      setRows(res.rows);
      setTotal(res.total);
      setPage(res.page);
      setPageSize(res.pageSize);
      setError(null);
    } catch (err) {
      if (reqId !== activeReq.current) return;
      const apiErr =
        err instanceof TafelApiError
          ? err
          : new TafelApiError('UNKNOWN', String(err), 0);
      if (silent) return;
      setError(apiErr);
      // Clear rows on a hard failure so the error state is unambiguous.
      setRows([]);
      setTotal(0);
    } finally {
      if (reqId === activeReq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // Debounce query → first-page refetch. The very first one is silent when the
  // last list is already on screen.
  const firstLoad = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => {
      const silent = firstLoad.current && cached !== null && query === initialQuery;
      firstLoad.current = false;
      void loadFirst(query.trim(), false, silent);
    }, query === initialQuery ? 0 : 250);
    return () => clearTimeout(t);
  }, [query, initialQuery, loadFirst, cached]);

  const refresh = useCallback(async () => {
    await loadFirst(query.trim(), true);
  }, [query, loadFirst]);

  // A VIP flag or note changed on the guest detail screen: refresh the list
  // so going back shows it.
  const queryRef = useRef(query);
  useEffect(() => {
    queryRef.current = query;
  }, [query]);
  useEffect(
    () =>
      onDataChanged((kind) => {
        if (kind === 'guests') void loadFirst(queryRef.current.trim(), false, true);
      }),
    [loadFirst],
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || loading) return;
    if (rows.length >= total) return;
    const next = page + 1;
    const reqId = ++activeReq.current;
    setLoadingMore(true);
    try {
      const res = await getGuests({ q: query.trim(), page: next });
      if (reqId !== activeReq.current) return;
      // Append new rows, dedupe by id in case the list shifted server-side.
      setRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...res.rows.filter((r) => !seen.has(r.id))];
      });
      setTotal(res.total);
      setPage(res.page);
    } catch (err) {
      if (reqId !== activeReq.current) return;
      const apiErr =
        err instanceof TafelApiError
          ? err
          : new TafelApiError('UNKNOWN', String(err), 0);
      setError(apiErr);
    } finally {
      if (reqId === activeReq.current) setLoadingMore(false);
    }
  }, [loadingMore, loading, rows.length, total, page, query]);

  const setQuery = useCallback((q: string) => {
    setQueryState(q);
  }, []);

  return {
    rows,
    total,
    page,
    pageSize,
    query,
    loading,
    refreshing,
    loadingMore,
    error,
    setQuery,
    refresh,
    loadMore,
  };
}
