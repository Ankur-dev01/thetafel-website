// Over-the-air updates (APP-10).
//
// expo-updates already checks on every cold start and applies a downloaded
// update on the NEXT cold start. A host leaves the app open for days, so we
// also check when the app launches and whenever it returns to the
// foreground. A found update is downloaded only; it takes effect the next
// time the app is fully closed and reopened. We never force a reload: that
// could interrupt someone mid-order.
//
// No-op in development, in Expo Go, and in any build without updates.

import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState } from 'react-native';

let inFlight = false;
let downloaded = false;

async function checkAndDownload(): Promise<void> {
  if (inFlight || downloaded) return;
  inFlight = true;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    const result = await Updates.fetchUpdateAsync();
    if (result.isNew) downloaded = true;
  } catch {
    // Offline, server unreachable, etc. The next foreground retries.
  } finally {
    inFlight = false;
  }
}

function updatesActive(): boolean {
  return (
    !__DEV__ &&
    Updates.isEnabled &&
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
  );
}

export function useOtaUpdates(): void {
  useEffect(() => {
    if (!updatesActive()) return undefined;
    void checkAndDownload();
    let appState = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && appState !== 'active') void checkAndDownload();
      appState = next;
    });
    return () => sub.remove();
  }, []);
}
