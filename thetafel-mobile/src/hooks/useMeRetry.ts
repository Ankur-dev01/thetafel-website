// Keeps trying to load /me after a failure, until it works.
//
// /me decides which tabs and settings rows exist. When the app was opened
// without internet that load failed and nothing tried again: the settings
// list stayed empty until the person left the app and came back.
//
// While the last load failed: try again as soon as the connection returns,
// and every RETRY_MS while online (the server can be the one that was down).
// Nothing runs in the background; AuthGate reloads /me on return anyway.

import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useMeStore } from '@/state/meStore';

const RETRY_MS = 10_000;

export function useMeRetry(signedIn: boolean): void {
  // An expired session can't be fixed by asking again.
  const failed = useMeStore((s) => s.status === 'error' && s.error?.kind !== 'UNAUTHENTICATED');

  useEffect(() => {
    if (!signedIn || !failed) return undefined;

    let running = false;
    const retry = async () => {
      if (running || AppState.currentState !== 'active') return;
      running = true;
      await useMeStore.getState().load();
      running = false;
    };

    // The listener fires once right away with the current state. Only a real
    // offline → online change may trigger a load, or this would loop.
    let wasOffline = false;
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offline = state.isConnected === false;
      if (wasOffline && !offline) void retry();
      wasOffline = offline;
    });
    // Ask the device again each time: a missed "back online" event must not
    // leave the app stuck. While it is offline there is nothing to try.
    const timer = setInterval(() => {
      void NetInfo.refresh().then(
        (state) => (state.isConnected === false ? undefined : retry()),
        () => retry(),
      );
    }, RETRY_MS);

    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [signedIn, failed]);
}
