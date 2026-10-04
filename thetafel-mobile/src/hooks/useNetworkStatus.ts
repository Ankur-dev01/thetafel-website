// Thin wrapper around @react-native-community/netinfo's own `useNetInfo`
// hook (PRD §28). Only derives the one boolean the offline banner needs —
// `isConnected === false` is the reliable cross-platform signal; treating
// `null`/undetermined as online avoids a false "offline" flash on cold
// start before the first reading arrives.

import { useNetInfo } from '@react-native-community/netinfo';

export function useIsOffline(): boolean {
  const { isConnected } = useNetInfo();
  return isConnected === false;
}
