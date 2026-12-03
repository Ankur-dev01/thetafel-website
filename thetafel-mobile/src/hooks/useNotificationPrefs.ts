// Local-only notification preferences (chime + haptics toggles) plus the
// OS permission state. Persisted with AsyncStorage — a device preference,
// not restaurant data, so it never touches the dashboard API or Supabase.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  getNotificationPermission,
  requestNotificationPermission,
  type NotificationPermission,
} from '@/lib/notifications';
import { registerCurrentToken } from '@/lib/push';

const CHIME_KEY = 'tafel.prefs.chimeEnabled';
const HAPTICS_KEY = 'tafel.prefs.hapticsEnabled';

export type NotificationPrefsState = {
  chimeEnabled: boolean;
  hapticsEnabled: boolean;
  permission: NotificationPermission;
  loading: boolean;
  setChimeEnabled: (value: boolean) => void;
  setHapticsEnabled: (value: boolean) => void;
  requestPermission: () => Promise<void>;
};

export function useNotificationPrefs(): NotificationPrefsState {
  const [chimeEnabled, setChimeEnabledState] = useState(true);
  const [hapticsEnabled, setHapticsEnabledState] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission>('undetermined');
  const [loading, setLoading] = useState(true);
  const permissionRef = useRef<NotificationPermission>('undetermined');
  useEffect(() => {
    permissionRef.current = permission;
  }, [permission]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [chimeRaw, hapticsRaw, perm] = await Promise.all([
        AsyncStorage.getItem(CHIME_KEY),
        AsyncStorage.getItem(HAPTICS_KEY),
        getNotificationPermission(),
      ]);
      if (cancelled) return;
      if (chimeRaw != null) setChimeEnabledState(chimeRaw === '1');
      if (hapticsRaw != null) setHapticsEnabledState(hapticsRaw === '1');
      setPermission(perm);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Coming back from system settings: re-read the permission, and register
  // the push token if it was just turned on (APP-8).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      void getNotificationPermission().then((perm) => {
        if (perm === 'granted' && permissionRef.current !== 'granted') {
          void registerCurrentToken();
        }
        setPermission(perm);
      });
    });
    return () => sub.remove();
  }, []);

  const setChimeEnabled = useCallback((value: boolean) => {
    setChimeEnabledState(value);
    AsyncStorage.setItem(CHIME_KEY, value ? '1' : '0').catch(() => {});
  }, []);

  const setHapticsEnabled = useCallback((value: boolean) => {
    setHapticsEnabledState(value);
    AsyncStorage.setItem(HAPTICS_KEY, value ? '1' : '0').catch(() => {});
  }, []);

  const requestPermission = useCallback(async () => {
    // Asks the OS directly (this is an explicit tap), then registers the
    // token so push works right away — before APP-8 a grant here left the
    // device without a server-side token until the next app start.
    await requestNotificationPermission();
    const status = await getNotificationPermission();
    setPermission(status);
    if (status === 'granted') await registerCurrentToken();
  }, []);

  return {
    chimeEnabled,
    hapticsEnabled,
    permission,
    loading,
    setChimeEnabled,
    setHapticsEnabled,
    requestPermission,
  };
}
