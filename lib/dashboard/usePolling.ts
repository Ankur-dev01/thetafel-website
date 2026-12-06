'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DASHBOARD_REFRESH_EVENT } from '@/lib/dashboard/liveRefresh';

/**
 * usePolling — client polling hook with exponential backoff.
 *
 * Fetches on mount, then every `intervalMs`. On failure, backs off
 * (2s → 5s → 15s → 30s cap) instead of hammering the failing endpoint.
 * After 3 consecutive failures, `isDisconnected` flips true so the caller
 * can render the "Verbinding verbroken" strip. Forces an immediate poll
 * when the window regains focus, and whenever requestDashboardRefresh()
 * fires (an action in this browser succeeded, or Realtime saw a change made
 * elsewhere); pauses entirely while the tab is hidden.
 *
 * `seed` is the server-rendered payload. `data` starts as the seed and is
 * re-seeded whenever the server hands down a new one (router.refresh(), a
 * navigation), so a fresh server render is never hidden behind an older
 * poll result. Before this, callers rendered `data ?? initial`: the first
 * poll fires on mount, so `data` was never null again and every
 * router.refresh() after a click was invisible until the next 30s poll.
 */

const BACKOFF_STEPS_MS = [2000, 5000, 15000, 30000];
const DISCONNECT_THRESHOLD = 3;

export type UsePollingOptions<T> = {
  intervalMs: number;
  seed?: T;
  onData: (data: T) => void;
  onError?: (err: unknown) => void;
};

export type UsePollingResult<T> = {
  data: T | null;
  isDisconnected: boolean;
  retry: () => void;
  /** Poll right now (skips the wait for the next interval). */
  refresh: () => void;
};

export function usePolling<T>(
  fetchFn: () => Promise<T>,
  options: UsePollingOptions<T>
): UsePollingResult<T> {
  const { intervalMs, onData, onError, seed } = options;

  const [data, setData] = useState<T | null>(seed ?? null);

  // Re-seed when the server renders a new payload (skip the first render:
  // useState already took it).
  const seedRef = useRef(seed);
  useEffect(() => {
    if (seed === undefined || seed === seedRef.current) return;
    seedRef.current = seed;
    setData(seed);
  }, [seed]);

  const intervalRef = useRef(intervalMs);
  useEffect(() => {
    intervalRef.current = intervalMs;
  }, [intervalMs]);
  const [isDisconnected, setIsDisconnected] = useState(false);

  const fetchFnRef = useRef(fetchFn);
  fetchFnRef.current = fetchFn;
  const onDataRef = useRef(onData);
  onDataRef.current = onData;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const abortRef = useRef<AbortController | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const failureCountRef = useRef(0);
  const pausedRef = useRef(false);

  const clearScheduled = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const runOnce = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const result = await fetchFnRef.current();
      if (ac.signal.aborted) return;
      failureCountRef.current = 0;
      setIsDisconnected(false);
      setData(result);
      onDataRef.current(result);
    } catch (err) {
      if (ac.signal.aborted) return;
      failureCountRef.current += 1;
      if (failureCountRef.current >= DISCONNECT_THRESHOLD) {
        setIsDisconnected(true);
      }
      onErrorRef.current?.(err);
    } finally {
      if (!ac.signal.aborted && !pausedRef.current) {
        scheduleNext();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scheduleNext = useCallback(() => {
    clearScheduled();
    const failures = failureCountRef.current;
    const delay =
      failures === 0
        ? intervalRef.current
        : BACKOFF_STEPS_MS[Math.min(failures - 1, BACKOFF_STEPS_MS.length - 1)];
    timeoutRef.current = window.setTimeout(() => {
      void runOnce();
    }, delay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = useCallback(() => {
    failureCountRef.current = 0;
    setIsDisconnected(false);
    clearScheduled();
    void runOnce();
  }, [clearScheduled, runOnce]);

  const refresh = useCallback(() => {
    if (pausedRef.current) return;
    clearScheduled();
    void runOnce();
  }, [clearScheduled, runOnce]);

  // A shorter interval (e.g. Realtime dropped, so polling is the only
  // source of updates again) takes effect now, not after the old delay.
  const appliedIntervalRef = useRef(intervalMs);
  useEffect(() => {
    if (appliedIntervalRef.current === intervalMs) return;
    appliedIntervalRef.current = intervalMs;
    if (pausedRef.current || failureCountRef.current > 0) return;
    scheduleNext();
  }, [intervalMs, scheduleNext]);

  useEffect(() => {
    pausedRef.current = false;
    void runOnce();

    function onVisibilityChange() {
      if (document.hidden) {
        pausedRef.current = true;
        clearScheduled();
        abortRef.current?.abort();
      } else {
        pausedRef.current = false;
        void runOnce();
      }
    }

    function onFocus() {
      if (!document.hidden) {
        clearScheduled();
        void runOnce();
      }
    }

    function onRefreshRequest() {
      if (!document.hidden) {
        clearScheduled();
        void runOnce();
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener(DASHBOARD_REFRESH_EVENT, onRefreshRequest);

    return () => {
      pausedRef.current = true;
      clearScheduled();
      abortRef.current?.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(DASHBOARD_REFRESH_EVENT, onRefreshRequest);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { data, isDisconnected, retry, refresh };
}
