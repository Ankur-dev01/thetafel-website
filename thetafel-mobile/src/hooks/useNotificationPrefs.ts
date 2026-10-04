// Local-only notification preferences (chime + haptics toggles) plus the
// OS permission state. Persisted with AsyncStorage — a device preference,
// not restaurant data, so it never touches the dashboard API or Supabase.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import {
  getNotificationPermission,
  requestNotificationPermission,
  type NotificationPermission,
} from '@/lib/notifications';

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

  const setChimeEnabled = useCallback((value: boolean) => {
    setChimeEnabledState(value);
    AsyncStorage.setItem(CHIME_KEY, value ? '1' : '0').catch(() => {});
  }, []);

  const setHapticsEnabled = useCallback((value: boolean) => {
    setHapticsEnabledState(value);
    AsyncStorage.setItem(HAPTICS_KEY, value ? '1' : '0').catch(() => {});
  }, []);

  const requestPermission = useCallback(async () => {
    const status = await requestNotificationPermission();
    setPermission(status);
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
