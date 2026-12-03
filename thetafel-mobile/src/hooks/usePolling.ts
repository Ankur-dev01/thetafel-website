// Shared "keep this screen fresh" lifecycle (APP-8).
//
// Before APP-8 only Orders polled; Today and Bookings loaded once, so their
// data and the "Updated HH:MM" label froze until a manual pull-to-refresh.
//
// `poll` is called:
//   - every `intervalMs` while the screen is focused AND the app is active;
//   - once, immediately, when the app comes back to the foreground;
//   - once, immediately, when the screen gains focus — except right after
//     mount, where the owning hook's initial load is still fresh. (Tabs can
//     be mounted long before they are first shown.)
// Polling stops while the app is backgrounded or the screen is blurred.
//
// Callers should make `poll` a silent refresh (no spinner) — pull-to-refresh
// keeps its own visible refresh.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** A first focus this soon after mount skips the refresh: the initial load just ran. */
const FRESH_MS = 5_000;

export function usePolling(poll: () => void, intervalMs: number, enabled = true): void {
  const pollRef = useRef(poll);
  useEffect(() => {
    pollRef.current = poll;
  }, [poll]);
  const focusedBefore = useRef(false);
  const mountedAt = useRef(0);
  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return undefined;
      let timer: ReturnType<typeof setInterval> | null = null;
      let appState = AppState.currentState;

      const stop = () => {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
      };
      const start = () => {
        stop();
        timer = setInterval(() => pollRef.current(), intervalMs);
      };

      const justMounted = !focusedBefore.current && Date.now() - mountedAt.current < FRESH_MS;
      if (!justMounted) pollRef.current();
      focusedBefore.current = true;
      if (appState === 'active') start();

      const sub = AppState.addEventListener('change', (next) => {
        const prev = appState;
        appState = next;
        if (next === 'active') {
          if (prev !== 'active') pollRef.current();
          start();
        } else {
          stop();
        }
      });

      return () => {
        stop();
        sub.remove();
      };
    }, [enabled, intervalMs]),
  );
}
