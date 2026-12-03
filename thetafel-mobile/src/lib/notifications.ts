// Local-notification plumbing and the typed native-module shim shared with
// the push layer (`src/lib/push.ts`). Contract §5.5 declares two Android
// channels — `orders` (importance MAX) and `bookings` (importance HIGH) —
// both of which the app must create at start-up, before anything else.
//
// Expo Go on Android (SDK 53+) dropped remote push from expo-notifications;
// touching its APIs there throws, so we lazy-require the module and keep
// the surface area narrow. Non-push callers (the in-app chime) continue to
// work on Expo Go iOS; push itself falls back to a no-op on unsupported
// runtimes.

import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const ORDERS_CHANNEL_ID = 'orders';
export const BOOKINGS_CHANNEL_ID = 'bookings';

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

type NotificationChannelConfig = {
  name: string;
  importance: number;
  sound?: string;
  vibrationPattern?: number[];
};

type NotificationSubscription = { remove: () => void };

type NotificationBehavior = {
  shouldShowBanner: boolean;
  shouldShowList: boolean;
  shouldPlaySound: boolean;
  shouldSetBadge: boolean;
};

type ExpoNotification = {
  request: {
    content: {
      title?: string | null;
      body?: string | null;
      data?: Record<string, unknown> | null;
    };
  };
};

type ExpoNotificationResponse = {
  notification: ExpoNotification;
  actionIdentifier: string;
};

type ExpoPushTokenInfo = { data: string; type: 'expo' };

export type NotificationsModule = {
  setNotificationHandler: (config: {
    handleNotification: (n: ExpoNotification) => Promise<NotificationBehavior>;
  }) => void;
  setNotificationChannelAsync: (
    id: string,
    channel: NotificationChannelConfig,
  ) => Promise<unknown>;
  AndroidImportance: { HIGH: number; MAX: number };
  getPermissionsAsync: () => Promise<{ status: NotificationPermission; canAskAgain?: boolean }>;
  requestPermissionsAsync: () => Promise<{ status: NotificationPermission; canAskAgain?: boolean }>;
  scheduleNotificationAsync: (input: {
    content: { title: string; body?: string; sound?: string; data?: Record<string, unknown> };
    trigger: { channelId: string } | null;
  }) => Promise<unknown>;
  getExpoPushTokenAsync: (opts?: { projectId?: string }) => Promise<ExpoPushTokenInfo>;
  addPushTokenListener: (
    cb: (info: ExpoPushTokenInfo) => void,
  ) => NotificationSubscription;
  addNotificationResponseReceivedListener: (
    cb: (res: ExpoNotificationResponse) => void,
  ) => NotificationSubscription;
  getLastNotificationResponseAsync: () => Promise<ExpoNotificationResponse | null>;
};

export type { ExpoNotification, ExpoNotificationResponse };

const isExpoGoAndroid =
  Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient';
const notificationsUnsupported = Platform.OS === 'web' || isExpoGoAndroid;

let cachedModule: NotificationsModule | null = null;
let handlerInitialized = false;
// `foregroundSilent` is flipped on by the kitchen role so the OS banner we
// post for a new order stays mute — the in-app chime (useOrderNotifier) is
// already playing a sound, and we must not double up.
let foregroundSilent = false;

export function setForegroundSilent(value: boolean): void {
  foregroundSilent = value;
}

export function loadNotificationsModule(): NotificationsModule | null {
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
            shouldPlaySound: !foregroundSilent,
            shouldSetBadge: false,
          }),
        });
      } catch {
        // Some runtimes refuse this; downstream callers treat the module
        // as unsupported and no-op, so swallowing is correct.
      }
      handlerInitialized = true;
    }
    return mod;
  } catch {
    return null;
  }
}

let channelsReady = false;
export async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android' || channelsReady) return;
  const mod = loadNotificationsModule();
  if (!mod) return;
  // Contract §5.5: orders = importance MAX (sound + vibration), bookings =
  // importance HIGH (sound). The channel ids are what the server attaches
  // to each push, so they must match exactly.
  await mod.setNotificationChannelAsync(ORDERS_CHANNEL_ID, {
    name: 'Orders',
    importance: mod.AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
  });
  await mod.setNotificationChannelAsync(BOOKINGS_CHANNEL_ID, {
    name: 'Bookings',
    importance: mod.AndroidImportance.HIGH,
    sound: 'default',
  });
  channelsReady = true;
}

// On Android 13+ the OS reports POST_NOTIFICATIONS as "denied" until the app
// has asked for it, with canAskAgain = true. Before APP-8 that made every
// fresh install look like a final denial, so the permission gate never showed
// and the system prompt never appeared (no prompt → no token → no push).
// "denied" here means a real, final denial: the user must go to system
// settings. Anything we may still ask for is "undetermined".
export async function getNotificationPermission(): Promise<NotificationPermission> {
  const mod = loadNotificationsModule();
  if (!mod) return 'denied';
  try {
    const { status, canAskAgain } = await mod.getPermissionsAsync();
    if (status === 'denied' && canAskAgain === true) return 'undetermined';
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

// Fires a local notification immediately. Silently no-ops without
// permission or on unsupported runtimes.
export async function playChime(title: string, body?: string): Promise<void> {
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    const { status } = await mod.getPermissionsAsync();
    if (status !== 'granted') return;
    await ensureAndroidChannels();
    await mod.scheduleNotificationAsync({
      content: { title, body, sound: 'default' },
      trigger: Platform.OS === 'android' ? { channelId: ORDERS_CHANNEL_ID } : null,
    });
  } catch {
    // Never let a chime failure break order handling.
  }
}

// Settings-screen helper: lets staff verify the orders channel's sound
// without placing a real order.
export async function sendTestOrderNotification(
  title: string,
  body: string,
): Promise<boolean> {
  const mod = loadNotificationsModule();
  if (!mod) return false;
  try {
    const { status } = await mod.getPermissionsAsync();
    if (status !== 'granted') return false;
    await ensureAndroidChannels();
    await mod.scheduleNotificationAsync({
      content: { title, body, sound: 'default', data: { type: 'test' } },
      trigger: Platform.OS === 'android' ? { channelId: ORDERS_CHANNEL_ID } : null,
    });
    return true;
  } catch {
    return false;
  }
}
