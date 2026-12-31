// Watches the active order ids across polls and fires a visible toast when
// an order shows up that this screen has not seen before. Ids, not
// created_at: the server leaves unaccepted orders out of the kitchen's list,
// so an order reaches the kitchen when it is accepted, possibly long after
// it was created, and that is the moment the kitchen must hear it. Silent for existing orders,
// silent on the very first payload, and silent while the fixture is in use
// (fixture data is stable — a "new" order there would be misleading).
//
// APP-11: new order ids are handed to the app-wide `orderAlert`, which plays
// the bundled chime (+ haptic) right away and every 15 s until the order is
// opened or moves on; every payload is also reconciled against it so status
// changes (from this phone or another) stop the chime. When the sound is off,
// a single haptic still marks the new order. Delivery while backgrounded is
// the push on the `orders_alert_v1` channel.

import { useEffect, useRef } from 'react';

import { useToast } from '@/components/composite';
import { useNotificationPrefs } from '@/hooks/useNotificationPrefs';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import type { OrdersPayload } from '@/lib/orders/types';
import { orderAlert } from '@/lib/orderAlert';

type Options = {
  source: 'live' | 'fixture' | null;
};

export function useOrderNotifier(
  data: OrdersPayload | null,
  { source }: Options,
): void {
  const toast = useToast();
  const { t } = useT();
  const { hapticsEnabled } = useNotificationPrefs();
  const seen = useRef<Set<string>>(new Set());
  const primed = useRef(false);
  const hapticsEnabledRef = useRef(hapticsEnabled);

  // Refs are written outside render (here, in their own effect) so the main
  // watcher effect below can read the latest preference without needing
  // hapticsEnabled in its own dependency array.
  useEffect(() => {
    hapticsEnabledRef.current = hapticsEnabled;
  }, [hapticsEnabled]);

  useEffect(() => {
    if (!data || source !== 'live') return;

    // Stop chiming for orders that were advanced, cancelled or completed.
    orderAlert.reconcile(data.active);

    // First live payload — remember what is already there without firing.
    if (!primed.current) {
      seen.current = new Set(data.active.map((o) => o.id));
      primed.current = true;
      return;
    }

    const newActive = data.active.filter((o) => !seen.current.has(o.id));
    for (const o of newActive) seen.current.add(o.id);
    if (newActive.length > 0) {
      const label =
        newActive.length === 1
          ? t('orders_toasts.newOrder', { ref: newActive[0].order_ref })
          : t('orders_toasts.newOrders', { count: newActive.length });
      toast.show(label, 'info');
      if (orderAlert.enabled) {
        for (const o of newActive) orderAlert.newOrder(o.id, o.status);
      } else if (hapticsEnabledRef.current) {
        haptics.success();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Reset when we switch source (e.g. fixture → live), so the first live
  // payload after switching primes without firing.
  useEffect(() => {
    if (source !== 'live') {
      primed.current = false;
      seen.current = new Set();
    }
  }, [source]);
}
