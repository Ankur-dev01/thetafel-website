// Wires the in-app new-order alert (APP-11) to the user's preference and to
// foreground pushes. Mounted once, in AuthGate.

import { useEffect } from 'react';

import { addForegroundOrderListener, setInAppOrderAlert } from '@/lib/notifications';
import { orderAlert } from '@/lib/orderAlert';
import { useAuthStore } from '@/state/authStore';
import { useMeStore } from '@/state/meStore';
import {
  effectiveChimeEnabled,
  useNotificationPrefsStore,
} from '@/state/notificationPrefsStore';

export function useOrderAlertSetup(): void {
  const signedIn = useAuthStore((s) => s.status === 'authenticated');
  const meReady = useMeStore((s) => s.status === 'ready');
  const isKitchen = useMeStore((s) => s.data?.kitchen_mode === true);
  const canReadOrders = useMeStore((s) => s.data?.can.orders_read === true);
  const loaded = useNotificationPrefsStore((s) => s.loaded);
  const chimeStored = useNotificationPrefsStore((s) => s.chimeStored);
  const hapticsEnabled = useNotificationPrefsStore((s) => s.hapticsEnabled);

  useEffect(() => {
    void useNotificationPrefsStore.getState().load();
  }, []);

  // Only once /me is known: the default depends on the role.
  const enabled =
    signedIn && meReady && loaded && canReadOrders && effectiveChimeEnabled(chimeStored, isKitchen);

  useEffect(() => {
    orderAlert.setEnabled(enabled);
    setInAppOrderAlert(enabled);
  }, [enabled]);

  useEffect(() => {
    orderAlert.setHaptics(hapticsEnabled);
  }, [hapticsEnabled]);

  useEffect(() => {
    const detach = addForegroundOrderListener((orderId) => orderAlert.newOrder(orderId, null));
    return () => detach?.();
  }, []);
}
