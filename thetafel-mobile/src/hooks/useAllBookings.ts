// All-bookings list (APP-9): bookings across every day, 50 per page from
// `GET /api/dashboard/bookings/list`, with scope (upcoming / past), status
// and a server-side search. Infinite scroll via loadMore(), pull-to-refresh
// via refresh(), and the same silent 30 s poll as the day view.

import { useCallback, useEffect, useRef, useState } from 'react';

import { TafelApiError } from '@/api';
import { getBookingsList, type BookingsListPage, type BookingsListScope } from '@/api/bookings';
import { onDataChanged } from '@/lib/dataChanges';
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import type { DayBooking } from '@/lib/bookings/types';

import { usePolling } from './usePolling';

const POLL_INTERVAL_MS = 30_000;
const SEARCH_DEBOUNCE_MS = 350;
/** A silent poll re-reads at most this many pages (200 rows). */
const MAX_POLL_PAGES = 4;

export type AllBookingsFilters = {
  scope: BookingsListScope;
  status: string | null;
  search: string;
};

export type AllBookingsState = {
  filters: AllBookingsFilters;
  setScope: (scope: BookingsListScope) => void;
  setStatus: (status: string | null) => void;
  setSearch: (search: string) => void;
  bookings: DayBooking[];
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: TafelApiError | null;
  fetchedAt: Date | null;
  refresh: () => Promise<void>;
  loadMore: () => void;
};

function toApiError(err: unknown): TafelApiError {
  return err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
}

/** `enabled` = the "All" view is showing; nothing loads or polls before that. */
export function useAllBookings(enabled: boolean): AllBookingsState {
  const [scope, setScope] = useState<BookingsListScope>('upcoming');
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState(''); // debounced search
  const [bookings, setBookings] = useState<DayBooking[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
  // Bumped by every first-page load; stale responses (old filters) are dropped.
  const generation = useRef(0);
  const busy = useRef(false);
  const rowsRef = useRef(0);
  useEffect(() => {
    rowsRef.current = bookings.length;
  }, [bookings.length]);

  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [search]);

  /** First page for the current filters. */
  const loadFirst = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const gen = ++generation.current;
      busy.current = true;
      const key = screenKeys.bookingsList(scope, status, query);
      const known = mode === 'initial' ? readScreen<BookingsListPage>(key) : null;
      if (mode === 'refresh') setRefreshing(true);
      else if (known) {
        // Seen before with these filters: show that while it refreshes.
        setBookings(known.data.bookings);
        setNextOffset(known.data.next_offset);
        setFetchedAt(known.fetchedAt);
        setLoading(false);
      } else {
        // New filters: drop the old rows so they never show under the new chips.
        setBookings([]);
        setNextOffset(null);
        setLoading(true);
      }
      setError(null);
      try {
        const startedIn = screenGeneration();
        const page = await getBookingsList({ scope, status, q: query });
        if (gen !== generation.current) return;
        writeScreen(key, page, startedIn);
        setBookings(page.bookings);
        setNextOffset(page.next_offset);
        setFetchedAt(new Date());
      } catch (err) {
        if (gen !== generation.current) return;
        if (!known) setError(toApiError(err));
      } finally {
        if (gen === generation.current) {
          busy.current = false;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [scope, status, query],
  );

  useEffect(() => {
    if (!enabled) return;
    // Same initial-load pattern as useBookings.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadFirst('initial');
  }, [enabled, loadFirst]);

  const refresh = useCallback(() => loadFirst('refresh'), [loadFirst]);

  const loadMore = useCallback(() => {
    if (busy.current || nextOffset == null) return;
    const gen = generation.current;
    busy.current = true;
    setLoadingMore(true);
    getBookingsList({ scope, status, q: query, offset: nextOffset })
      .then((page) => {
        if (gen !== generation.current) return;
        setBookings((prev) => {
          const seen = new Set(prev.map((b) => b.id));
          return [...prev, ...page.bookings.filter((b) => !seen.has(b.id))];
        });
        setNextOffset(page.next_offset);
      })
      .catch(() => {
        // Keep the rows already loaded; reaching the end again retries.
      })
      .finally(() => {
        if (gen === generation.current) {
          busy.current = false;
          setLoadingMore(false);
        }
      });
  }, [scope, status, query, nextOffset]);

  // Silent refresh: re-read the pages already on screen (capped), so a
  // status change made elsewhere shows up without losing the scroll depth.
  const poll = useCallback(async () => {
    if (busy.current) return;
    const gen = generation.current;
    busy.current = true;
    try {
      const pages = Math.min(MAX_POLL_PAGES, Math.max(1, Math.ceil(rowsRef.current / 50)));
      const rows: DayBooking[] = [];
      let offset: number | null = 0;
      for (let i = 0; i < pages && offset != null; i++) {
        const page = await getBookingsList({ scope, status, q: query, offset });
        rows.push(...page.bookings);
        offset = page.next_offset;
      }
      if (gen !== generation.current) return;
      setBookings(rows);
      setError(null);
      setNextOffset(offset);
      setFetchedAt(new Date());
    } catch {
      // Keep what is on screen; the next poll or a pull-to-refresh retries.
    } finally {
      if (gen === generation.current) busy.current = false;
    }
  }, [scope, status, query]);

  usePolling(() => void poll(), POLL_INTERVAL_MS, enabled);

  useEffect(() => {
    if (!enabled) return undefined;
    return onDataChanged((kind) => {
      if (kind === 'bookings') void poll();
    });
  }, [enabled, poll]);

  return {
    filters: { scope, status, search },
    setScope,
    setStatus,
    setSearch,
    bookings,
    loading,
    refreshing,
    loadingMore,
    hasMore: nextOffset != null,
    error,
    fetchedAt,
    refresh,
    loadMore,
  };
}
