// Kitchen-mode activator.
//
// When `me.kitchen_mode` is true (contract §4; set by the server for the
// `kitchen` role), we:
//   - keep the screen awake while the Orders queue is on screen
//     (via expo-keep-awake) so a quiet kitchen doesn't dim out mid-shift;
//   - expose a flag the Orders UI uses to swap in larger cards + bigger
//     advance buttons.
//
// Everything else kitchen-related is already handled by the server-driven
// shell: `me.tabs = ['orders', 'settings']` collapses the tab bar to the
// queue + settings → account (P0-2), and the repeating new-order chime
// (`orderAlert`, on by default for kitchen since APP-11) is fed by
// `useOrderNotifier` on every polled payload and by foreground pushes.

import { useKeepAwake } from 'expo-keep-awake';

import { useMeStore } from '@/state/meStore';

const KEEP_AWAKE_TAG = 'tafel-kitchen';

export function useKitchenMode(): { isKitchen: boolean } {
  const isKitchen = useMeStore((s) => s.data?.kitchen_mode === true);
  // `useKeepAwake` is a no-op when passed `null` as a tag, so we gate it
  // by passing a conditional tag — Expo's hook pattern. (Available in
  // expo-keep-awake since SDK 48.)
  useKeepAwake(isKitchen ? KEEP_AWAKE_TAG : undefined);
  return { isKitchen };
}
