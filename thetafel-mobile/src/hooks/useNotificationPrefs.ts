// Notification preferences (new-order sound + haptics toggles, shared via
// `notificationPrefsStore`) plus the OS permission state and, on Android,
// whether the orders channel can actually make a sound (APP-11).

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  getNotificationPermission,
  getOrdersChannelAudible,
  requestNotificationPermission,
  type NotificationPermission,
} from '@/lib/notifications';
import { registerCurrentToken } from '@/lib/push';
import { useMeStore } from '@/state/meStore';
import {
  effectiveChimeEnabled,
  useNotificationPrefsStore,
} from '@/state/notificationPrefsStore';

export type NotificationPrefsState = {
  chimeEnabled: boolean;
  hapticsEnabled: boolean;
  permission: NotificationPermission;
  /** false when the OS has muted/blocked the orders channel (Android); null = unknown/n.a. */
  ordersChannelAudible: boolean | null;
  loading: boolean;
  setChimeEnabled: (value: boolean) => void;
  setHapticsEnabled: (value: boolean) => void;
  requestPermission: () => Promise<void>;
};

export function useNotificationPrefs(): NotificationPrefsState {
  const isKitchen = useMeStore((s) => s.data?.kitchen_mode === true);
  const loaded = useNotificationPrefsStore((s) => s.loaded);
  const chimeStored = useNotificationPrefsStore((s) => s.chimeStored);
  const hapticsEnabled = useNotificationPrefsStore((s) => s.hapticsEnabled);
  const setChimeEnabled = useNotificationPrefsStore((s) => s.setChime);
  const setHapticsEnabled = useNotificationPrefsStore((s) => s.setHaptics);
  const [permission, setPermission] = useState<NotificationPermission>('undetermined');
  const [ordersChannelAudible, setOrdersChannelAudible] = useState<boolean | null>(null);
  const [permLoaded, setPermLoaded] = useState(false);
  const permissionRef = useRef<NotificationPermission>('undetermined');
  useEffect(() => {
    permissionRef.current = permission;
  }, [permission]);

  useEffect(() => {
    let cancelled = false;
    void useNotificationPrefsStore.getState().load();
    (async () => {
      const [perm, audible] = await Promise.all([
        getNotificationPermission(),
        getOrdersChannelAudible(),
      ]);
      if (cancelled) return;
      setPermission(perm);
      setOrdersChannelAudible(audible);
      setPermLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Coming back from system settings: re-read the permission and channel
  // state, and register the push token if it was just turned on (APP-8).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      void getNotificationPermission().then((perm) => {
        if (perm === 'granted' && permissionRef.current !== 'granted') {
          void registerCurrentToken();
        }
        setPermission(perm);
      });
      void getOrdersChannelAudible().then(setOrdersChannelAudible);
    });
    return () => sub.remove();
  }, []);

  const requestPermission = useCallback(async () => {
    // Asks the OS directly (this is an explicit tap), then registers the
    // token so push works right away — before APP-8 a grant here left the
    // device without a server-side token until the next app start.
    await requestNotificationPermission();
    const status = await getNotificationPermission();
    setPermission(status);
    setOrdersChannelAudible(await getOrdersChannelAudible());
    if (status === 'granted') await registerCurrentToken();
  }, []);

  return {
    chimeEnabled: effectiveChimeEnabled(chimeStored, isKitchen),
    hapticsEnabled,
    permission,
    ordersChannelAudible,
    loading: !loaded || !permLoaded,
    setChimeEnabled,
    setHapticsEnabled,
    requestPermission,
  };
}
