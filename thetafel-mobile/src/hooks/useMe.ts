// Thin convenience hook around the /me store. Prefer this over importing
// `useMeStore` directly from screens.

import { useMeStore } from '@/state/meStore';

export function useMe() {
  return useMeStore();
}

/** Permission check: `useCan('order_refund')` returns true/false. Returns
 *  `false` while /me is still loading so no gated action is accidentally
 *  shown mid-flight. */
export function useCan(key: Parameters<typeof canFromState>[1]): boolean {
  const me = useMeStore();
  return canFromState(me.data, key);
}

export function canFromState(
  data: ReturnType<typeof useMeStore.getState>['data'],
  key: keyof NonNullable<typeof data>['can'],
): boolean {
  if (!data) return false;
  return data.can[key] === true;
}

/** True iff a given tab key is in `me.tabs`. */
export function useHasTab(name: 'today' | 'bookings' | 'orders' | 'tables' | 'menu' | 'settings') {
  const me = useMeStore();
  return !!me.data?.tabs.includes(name);
}
