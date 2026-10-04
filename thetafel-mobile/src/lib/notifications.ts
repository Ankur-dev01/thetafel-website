// Local, in-app notification plumbing — explicitly NOT push.
//
// What this covers (Phase 13, all client-only, zero backend/Supabase touch):
//   - requesting/reading the OS notification permission
//   - firing an immediate local notification (trigger: null) so a new
//     order/booking makes a sound + shows a banner even while the app is
//     foregrounded, using the OS's own default notification sound — no
//     bundled audio asset exists in this repo yet, so this is the only
//     "chime" that's honestly implementable right now (PRD §23 originally
//     specified a custom expo-av sound; that needs a real audio asset,
//     which nobody has supplied).
//
// What this does NOT cover, on purpose: real push (server → device,
// needed for delivery while the app is backgrounded/killed per PRD §23,
// §50.5). That requires a device-token registration endpoint, a table to
// store tokens, and a send-side webhook or Supabase edge function — none
// of which exist and none of which this phase is allowed to create (see
// PRD §51 Q4, flagged as a Phase 13+ backend dependency).
//
// Expo Go on Android (SDK 53+) removed remote-push support from
// expo-notifications; touching its APIs there throws with
// "Android Push notifications ... removed from Expo Go". We treat that
// runtime as unsupported and lazy-load the native module only when the
// runtime is known-good, so importing this file never evaluates the
// native module on Expo Go Android. Full local-notification behavior is
// restored automatically in a dev client / EAS build / iOS Expo Go.

import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const ORDERS_CHANNEL_ID = 'orders';

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

// Narrow surface of expo-notifications we actually use — kept local so we
// never leak the concrete module type into callers, and so a lazy require
// stays type-safe.
type NotificationsModule = {
  setNotificationHandler: (config: {
    handleNotification: () => Promise<{
      shouldShowBanner: boolean;
      shouldShowList: boolean;
      shouldPlaySound: boolean;
      shouldSetBadge: boolean;
    }>;
  }) => void;
  setNotificationChannelAsync: (
    id: string,
    channel: {
      name: string;
      importance: number;
      sound?: string;
      vibrationPattern?: number[];
    },
  ) => Promise<unknown>;
  AndroidImportance: { HIGH: number };
  getPermissionsAsync: () => Promise<{ status: NotificationPermission }>;
  requestPermissionsAsync: () => Promise<{ status: NotificationPermission }>;
  scheduleNotificationAsync: (input: {
    content: { title: string; body?: string; sound?: string };
    trigger: { channelId: string } | null;
  }) => Promise<unknown>;
};

const isExpoGoAndroid =
  Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient';
const notificationsUnsupported = Platform.OS === 'web' || isExpoGoAndroid;

// Lazy holder. We only require('expo-notifications') on runtimes where
// its APIs are known to work, so Expo Go on Android never triggers the
// native-module init that throws the remote-push-removed error.
let cachedModule: NotificationsModule | null = null;
let handlerInitialized = false;

function loadNotificationsModule(): NotificationsModule | null {
  if (notificationsUnsupported) return null;
  if (cachedModule) return cachedModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-notifications') as NotificationsModule;
    cachedModule = mod;
    if (!handlerInitialized) {
      try {
        mod.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          }),
        });
      } catch {
        // Some runtimes can still refuse this; the callers below already
        // treat that as "unsupported" and no-op — never rethrow.
      }
      handlerInitialized = true;
    }
    return mod;
  } catch {
    return null;
  }
}

let androidChannelReady = false;
async function ensureAndroidChannel(mod: NotificationsModule): Promise<void> {
  if (Platform.OS !== 'android' || androidChannelReady) return;
  await mod.setNotificationChannelAsync(ORDERS_CHANNEL_ID, {
    name: 'Orders',
    importance: mod.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
  });
  androidChannelReady = true;
}

export async function getNotificationPermission(): Promise<NotificationPermission> {
  const mod = loadNotificationsModule();
  if (!mod) return 'denied';
  try {
    const { status } = await mod.getPermissionsAsync();
    return status;
  } catch {
    return 'denied';
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  const mod = loadNotificationsModule();
  if (!mod) return 'denied';
  try {
    const { status } = await mod.requestPermissionsAsync();
    return status;
  } catch {
    return 'denied';
  }
}

// Fires a local notification right now. Silently no-ops without permission
// or on unsupported runtimes, so callers (e.g. the order notifier) don't
// need to gate every call on permission state themselves.
export async function playChime(title: string, body?: string): Promise<void> {
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    const { status } = await mod.getPermissionsAsync();
    if (status !== 'granted') return;
    await ensureAndroidChannel(mod);
    await mod.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
      },
      // `{ channelId }` alone fires immediately (like `trigger: null`) while
      // also routing the notification through the Android channel that has
      // sound configured — `content.channelId` isn't a valid field, the
      // channel has to be selected via the trigger. iOS ignores channelId.
      trigger: Platform.OS === 'android' ? { channelId: ORDERS_CHANNEL_ID } : null,
    });
  } catch {
    // Never let a chime failure break order handling.
  }
}
