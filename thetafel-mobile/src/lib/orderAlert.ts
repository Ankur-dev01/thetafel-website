// App-wide new-order alert (APP-11): one repeating chime + haptic for all
// unacknowledged new orders, while the app is open. Fed by
//   - the orders poll (`useOrderNotifier`): new order ids + status changes,
//   - foreground new-order pushes (`useOrderAlertSetup`),
//   - opening an order (`OrderDetailScreen`).
// The timing rules live in `orders/alertLoop.ts` (unit-tested).

import { AppState } from 'react-native';

import { haptics } from '@/lib/haptics';
import { playChimeSound } from '@/lib/chimeSound';
import { OrderAlertLoop, type AlertOrder } from '@/lib/orders/alertLoop';

let enabled = false;
let hapticsOn = true;

const loop = new OrderAlertLoop({
  ring: () => {
    // No sound while backgrounded: the push on `orders_alert_v1` covers that.
    if (AppState.currentState !== 'active') return;
    void playChimeSound();
    if (hapticsOn) haptics.warning();
  },
});

export const orderAlert = {
  /** Mirrors the "sound on new order" preference. Turning it off stops a ringing loop. */
  setEnabled(value: boolean): void {
    enabled = value;
    if (!value) loop.clear();
  },
  setHaptics(value: boolean): void {
    hapticsOn = value;
  },
  get enabled(): boolean {
    return enabled;
  },
  newOrder(id: string, status: string | null): void {
    if (!enabled) return;
    loop.add(id, status);
  },
  reconcile(active: readonly AlertOrder[]): void {
    loop.reconcile(active);
  },
  acknowledge(id: string): void {
    loop.acknowledge(id);
  },
  clear(): void {
    loop.clear();
  },
};
