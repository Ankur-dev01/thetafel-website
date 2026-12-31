// Analytics hook. Mirrors the Guests / Bookings hook pattern:
//   - initial load + refresh + race-protected active-request counter
//   - selected range (7/30/90 presets in v1; the API accepts custom too)
//   - previous payload is kept visible while a range change is in flight so
//     the screen doesn't flash to empty when switching ranges

import { useCallback, useEffect, useRef, useState } from 'react';

import { TafelApiError } from '@/api';
import { getAnalytics } from '@/api/analytics';
import { useT } from '@/i18n';
import { readScreen, screenGeneration, screenKeys, writeScreen } from '@/lib/screenCache';
import type { AnalyticsResponse } from '@/types/analytics';

export type AnalyticsRange = '7' | '30' | '90';

export type AnalyticsState = {
  data: AnalyticsResponse | null;
  loading: boolean;
  refreshing: boolean;
  changingRange: boolean;
  error: TafelApiError | null;
  range: AnalyticsRange;
  setRange: (r: AnalyticsRange) => void;
  refresh: () => Promise<void>;
};

export function useAnalytics(initialRange: AnalyticsRange = '30'): AnalyticsState {
  const [range, setRangeState] = useState<AnalyticsRange>(initialRange);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [changingRange, setChangingRange] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const activeReq = useRef(0);
  const hasData = useRef(false);
  const { i18n } = useT();
  const locale: 'nl' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'nl';

  const load = useCallback(
    async (target: AnalyticsRange, mode: 'initial' | 'refresh' | 'range') => {
      const reqId = ++activeReq.current;
      const key = screenKeys.analytics(target, locale);
      const known = mode === 'refresh' ? null : readScreen<AnalyticsResponse>(key);
      if (known) {
        // Seen before: show it at once and refresh silently.
        setData(known.data);
        hasData.current = true;
        setLoading(false);
        setChangingRange(false);
      } else if (mode === 'refresh') setRefreshing(true);
      else if (mode === 'range') setChangingRange(true);
      else setLoading(true);
      setError(null);
      try {
        const startedIn = screenGeneration();
        const res = await getAnalytics({ range: target, locale });
        if (reqId !== activeReq.current) return;
        writeScreen(key, res, startedIn);
        setData(res);
        hasData.current = true;
      } catch (err) {
        if (reqId !== activeReq.current || known) return;
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        setError(apiErr);
        // Only clear data on the initial load so a range-change network blip
        // doesn't erase what the user is already looking at. Pull-to-refresh
        // also keeps the stale payload for the same reason.
        if (!hasData.current) setData(null);
      } finally {
        if (reqId === activeReq.current) {
          setLoading(false);
          setRefreshing(false);
          setChangingRange(false);
        }
      }
    },
    [locale],
  );

  // Re-runs on a range change and on a language switch (load changes with locale).
  useEffect(() => {
    load(range, hasData.current ? 'range' : 'initial');
  }, [range, load]);

  const refresh = useCallback(async () => {
    await load(range, 'refresh');
  }, [range, load]);

  const setRange = useCallback((r: AnalyticsRange) => {
    setRangeState(r);
  }, []);

  return {
    data,
    loading,
    refreshing,
    changingRange,
    error,
    range,
    setRange,
    refresh,
  };
}
