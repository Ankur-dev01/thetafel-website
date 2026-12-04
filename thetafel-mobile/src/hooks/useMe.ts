// Thin convenience hook around the /me store. Prefer this over importing
// `useMeStore` directly from screens.

import type { MeTab } from '@/api/me';
import { canOpenAppTab } from '@/lib/appTabs';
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

/** APP-12: accepting a pending order needs `order.accept` (owner/manager/
 *  service). A server that predates the key (undefined) counts as allowed;
 *  the server enforces it either way. */
export function useCanAcceptOrders(): boolean {
  const me = useMeStore((s) => s.data);
  return !!me && me.can.orders_accept !== false;
}

/** APP-12: cancelling needs `order.cancel` (owner/manager/service). */
export function useCanCancelOrders(): boolean {
  const me = useMeStore((s) => s.data);
  return !!me && me.can.orders_cancel !== false;
}

/** True iff the route guard (the tab bar, `AppTabs`) lets this user open
 *  `tab` and the screens under it. Use it to hide links into another tab:
 *  a push to an unregistered tab silently does nothing. */
export function useCanOpenAppTab(tab: MeTab): boolean {
  const me = useMeStore((s) => s.data);
  return canOpenAppTab(me, tab);
}

/** True iff a given tab key is in `me.tabs`. */
export function useHasTab(name: 'today' | 'bookings' | 'orders' | 'tables' | 'menu' | 'settings') {
  const me = useMeStore();
  return !!me.data?.tabs.includes(name);
}
