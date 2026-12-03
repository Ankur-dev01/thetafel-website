// Shared "keep this screen fresh" lifecycle (APP-8).
//
// Before APP-8 only Orders polled; Today and Bookings loaded once, so their
// data and the "Updated HH:MM" label froze until a manual pull-to-refresh.
//
// `poll` is called:
//   - every `intervalMs` while the screen is focused AND the app is active;
//   - once, immediately, when the app comes back to the foreground;
//   - once, immediately, when the screen regains focus (not on first mount:
//     the owning hook already does its initial load).
// Polling stops while the app is backgrounded or the screen is blurred.
//
// Callers should make `poll` a silent refresh (no spinner) — pull-to-refresh
// keeps its own visible refresh.

import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

export function usePolling(poll: () => void, intervalMs: number, enabled = true): void {
  const pollRef = useRef(poll);
  useEffect(() => {
    pollRef.current = poll;
  }, [poll]);
  const focusedBefore = useRef(false);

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

      if (focusedBefore.current) pollRef.current();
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
