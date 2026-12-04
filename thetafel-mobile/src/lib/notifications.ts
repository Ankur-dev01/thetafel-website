// Local-notification plumbing and the typed native-module shim shared with
// the push layer (`src/lib/push.ts`). Contract §5.5 declares two Android
// channels — `orders_alert_v1` (importance MAX, the bundled new-order chime)
// and `bookings` (importance HIGH, default sound) — both of which the app
// must create at start-up, before anything else.
//
// APP-11: Android fixes a channel's sound when the channel is first created,
// so the custom chime needs a NEW channel id. The old `orders` channel (OS
// default sound) is deleted at start-up. The chime file is bundled into
// res/raw by the expo-notifications config plugin (`sounds` in app.json).
//
// Expo Go on Android (SDK 53+) dropped remote push from expo-notifications;
// touching its APIs there throws, so we lazy-require the module and keep
// the surface area narrow. Non-push callers (the in-app chime) continue to
// work on Expo Go iOS; push itself falls back to a no-op on unsupported
// runtimes.

import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

export const ORDERS_CHANNEL_ID = 'orders_alert_v1';
/** Pre-APP-11 orders channel (OS default sound). Deleted at start-up. */
const LEGACY_ORDERS_CHANNEL_ID = 'orders';
/** Bundled chime: assets/sounds/new_order.wav (scripts/generate-new-order-chime.mjs). */
export const NEW_ORDER_SOUND = 'new_order.wav';
export const BOOKINGS_CHANNEL_ID = 'bookings';

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

type NotificationChannelConfig = {
  name: string;
  importance: number;
  sound?: string;
  vibrationPattern?: number[];
  enableVibrate?: boolean;
};

type NotificationChannelInfo = {
  importance: number;
  sound: 'default' | 'custom' | null;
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
  deleteNotificationChannelAsync: (id: string) => Promise<void>;
  getNotificationChannelAsync: (id: string) => Promise<NotificationChannelInfo | null>;
  AndroidImportance: { DEFAULT: number; HIGH: number; MAX: number };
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
  addNotificationReceivedListener: (
    cb: (n: ExpoNotification) => void,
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
// While the in-app order alert is on (APP-11), a new-order push that arrives
// with the app open plays the in-app chime instead of the OS sound, so the
// two never double up. Bookings and everything else keep the OS sound.
let inAppOrderAlert = false;

export function setInAppOrderAlert(value: boolean): void {
  inAppOrderAlert = value;
}

function isOrderPush(n: ExpoNotification): boolean {
  return n.request.content.data?.type === 'order';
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
          handleNotification: async (n) => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: !(inAppOrderAlert && isOrderPush(n)),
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
  // Contract §5.5: orders = importance MAX (bundled chime + vibration),
  // bookings = importance HIGH (default sound). The channel ids are what the
  // server attaches to each push, so they must match exactly.
  await mod.setNotificationChannelAsync(ORDERS_CHANNEL_ID, {
    name: 'Bestellingen',
    importance: mod.AndroidImportance.MAX,
    sound: NEW_ORDER_SOUND,
    enableVibrate: true,
    vibrationPattern: [0, 400, 200, 400],
  });
  try {
    await mod.deleteNotificationChannelAsync(LEGACY_ORDERS_CHANNEL_ID);
  } catch {
    // never created on this install, or already gone
  }
  // No `sound` key = the OS default notification sound. Passing 'default'
  // makes expo-notifications (SDK 57) look for a res/raw file named
  // "default" and log an error, although it falls back to the same sound.
  await mod.setNotificationChannelAsync(BOOKINGS_CHANNEL_ID, {
    name: 'Bookings',
    importance: mod.AndroidImportance.HIGH,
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
      content: { title, body, sound: NEW_ORDER_SOUND, data: { type: 'test' } },
      trigger: Platform.OS === 'android' ? { channelId: ORDERS_CHANNEL_ID } : null,
    });
    return true;
  } catch {
    return false;
  }
}

/** Foreground new-order pushes (data.type === 'order'), for the in-app alert. */
export function addForegroundOrderListener(cb: (orderId: string) => void): (() => void) | null {
  const mod = loadNotificationsModule();
  if (!mod) return null;
  try {
    const sub = mod.addNotificationReceivedListener((n) => {
      const id = n.request.content.data?.id;
      if (isOrderPush(n) && typeof id === 'string') cb(id);
    });
    return () => sub.remove();
  } catch {
    return null;
  }
}

/**
 * Android: can the orders channel actually alert with sound? false when the
 * user blocked or silenced it in system settings (importance below DEFAULT,
 * or sound removed). null when it can't be known (iOS, web, Expo Go,
 * no permission yet).
 */
export async function getOrdersChannelAudible(): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null;
  const mod = loadNotificationsModule();
  if (!mod) return null;
  try {
    await ensureAndroidChannels();
    const channel = await mod.getNotificationChannelAsync(ORDERS_CHANNEL_ID);
    if (!channel) return null;
    return channel.importance >= mod.AndroidImportance.DEFAULT && channel.sound !== null;
  } catch {
    return null;
  }
}

/** Opens the OS notification settings for this app (falls back to app settings). */
export async function openAppNotificationSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    const pkg = Constants.expoConfig?.android?.package ?? 'nl.thetafel.mobile';
    try {
      await Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [
        { key: 'android.provider.extra.APP_PACKAGE', value: pkg },
      ]);
      return;
    } catch {
      // fall through to the generic app settings screen
    }
  }
  await Linking.openSettings().catch(() => {});
}
