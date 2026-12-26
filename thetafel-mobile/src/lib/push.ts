// Push-notification plumbing — contract §5.
//
// Responsibilities:
//   - Create the two Android channels at app start (`orders_alert_v1`, `bookings`).
//   - After login, on a real device, ask for the OS notification permission
//     (once), fetch the Expo push token, and POST it to the server.
//   - Re-POST on every app start while signed in, and whenever Expo
//     refreshes the token (addPushTokenListener).
//   - DELETE the token right before sign-out (and tolerate failure).
//   - Route taps: data.type → navigate to the right screen; unknown types
//     are ignored; if the app launched from a notification, hold the
//     navigation until /me is ready.
//   - (APP-11) Foreground order pushes are silenced by notifications.ts
//     while the in-app order alert is on, so sounds never double up.
//
// All of this is behind runtime checks: push is a no-op in Expo Go on
// Android, in the iOS simulator, on the web, and whenever the device
// reports it isn't physical (`Device.isDevice === false`). Nothing here
// can block login or logout; every call site logs and continues.

import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { registerPushToken, unregisterPushToken, type PushPlatform } from '@/api/push';
import { useAuthStore } from '@/state/authStore';
import { useMeStore } from '@/state/meStore';

import {
  ensureAndroidChannels,
  getNotificationPermission,
  loadNotificationsModule,
  requestNotificationPermission,
  type ExpoNotificationResponse,
  type NotificationPermission,
} from './notifications';

type TapData = {
  type?: unknown;
  id?: unknown;
};

let currentToken: string | null = null;
let permissionAsked = false;
let tokenListenerSub: { remove: () => void } | null = null;
let responseListenerSub: { remove: () => void } | null = null;
let pendingTap: ExpoNotificationResponse | null = null;

function readProjectId(): string | undefined {
  // Expo's recommendation is to read EAS projectId from `expoConfig.extra`
  // or from Constants.easConfig. We prefer the former since it survives
  // bare / dev-client builds.
  const extra = Constants.expoConfig?.extra as Record<string, unknown> | undefined;
  const eas = extra?.eas as { projectId?: unknown } | undefined;
  if (eas && typeof eas.projectId === 'string') return eas.projectId;
  const easCfg = (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig;
  return easCfg?.projectId;
}

function platformName(): PushPlatform | null {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return null;
}

function isPushSupported(): boolean {
  if (!Device.isDevice) return false;
  const p = platformName();
  if (!p) return false;
  return !!loadNotificationsModule();
}

function logPushError(step: string, err: unknown): void {
  // Contract §9: 400 invalid_token / 429 rate_limited / network errors
  // must never block the app. Keep the console footprint small.
  console.warn('[push]', step, err instanceof Error ? err.message : err);
}

export async function initPush(): Promise<void> {
  await ensureAndroidChannels();
}

async function fetchExpoToken(): Promise<string | null> {
  const mod = loadNotificationsModule();
  if (!mod) return null;
  try {
    const info = await mod.getExpoPushTokenAsync({ projectId: readProjectId() });
    return info.data;
  } catch (err) {
    logPushError('getExpoPushTokenAsync', err);
    return null;
  }
}

export async function registerCurrentToken(): Promise<void> {
  if (!isPushSupported()) return;
  const perm = await getNotificationPermission();
  if (perm !== 'granted') return;
  const token = await fetchExpoToken();
  if (!token) return;
  const platform = platformName();
  if (!platform) return;
  currentToken = token;
  try {
    await registerPushToken(token, platform);
    // Ids only — never the token itself (APP-8).
    const me = useMeStore.getState().data;
    console.log('[push] token registered', {
      user: me?.user.id ?? null,
      restaurant: me?.restaurant.id ?? null,
      platform,
    });
  } catch (err) {
    logPushError('register', err);
  }
}

// Called once per signed-in session on a real device, after /me is ready.
// On first call it also asks for permission — the UX wrapper (the
// explanation screen) is owned by the caller.
export async function requestPushPermissionAndRegister(): Promise<NotificationPermission> {
  if (!isPushSupported()) return 'denied';
  const current = await getNotificationPermission();
  if (current === 'granted') {
    await registerCurrentToken();
    return 'granted';
  }
  if (current === 'denied' && permissionAsked) {
    // User already said no in-session; respect it and don't prompt again.
    return 'denied';
  }
  permissionAsked = true;
  const next = await requestNotificationPermission();
  if (next === 'granted') await registerCurrentToken();
  return next;
}

export function attachPushTokenListener(): void {
  if (tokenListenerSub) return;
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    tokenListenerSub = mod.addPushTokenListener((info) => {
      currentToken = info.data;
      const platform = platformName();
      if (!platform) return;
      // Refresh server-side on the fresh token; swallow errors.
      void registerPushToken(info.data, platform).catch((err) =>
        logPushError('refresh', err),
      );
    });
  } catch (err) {
    logPushError('addPushTokenListener', err);
  }
}

function navigateFromTap(data: TapData): void {
  if (!data || typeof data !== 'object') return;
  const type = typeof data.type === 'string' ? data.type : null;
  const id = typeof data.id === 'string' ? data.id : null;
  if (!id) return;
  if (type === 'order') {
    router.push({ pathname: '/orders/[id]' as const, params: { id } }, { withAnchor: true });
  } else if (type === 'booking') {
    router.push({ pathname: '/bookings/[id]' as const, params: { id } }, { withAnchor: true });
  }
  // Unknown types are intentionally ignored (contract §5.6).
}

function tryFlushPendingTap(): void {
  if (!pendingTap) return;
  const me = useMeStore.getState();
  const auth = useAuthStore.getState();
  if (auth.status !== 'authenticated' || me.status !== 'ready') return;
  const data = pendingTap.notification.request.content.data as TapData | null;
  pendingTap = null;
  if (data) navigateFromTap(data);
}

export function attachPushTapListener(): void {
  if (responseListenerSub) return;
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    responseListenerSub = mod.addNotificationResponseReceivedListener((res) => {
      const data = res.notification.request.content.data as TapData | null;
      // If we're ready, navigate right away; otherwise park it until /me
      // lands (handled by the auth-change effect below).
      const me = useMeStore.getState();
      const auth = useAuthStore.getState();
      if (auth.status === 'authenticated' && me.status === 'ready') {
        if (data) navigateFromTap(data);
      } else {
        pendingTap = res;
      }
    });
    // Cold start: the app may have been launched by a notification tap.
    void mod.getLastNotificationResponseAsync().then((res) => {
      if (res && !pendingTap) {
        pendingTap = res;
        tryFlushPendingTap();
      }
    }).catch((err: unknown) => logPushError('getLastNotificationResponseAsync', err));
  } catch (err) {
    logPushError('addNotificationResponseReceivedListener', err);
  }
}

export function onAuthOrMeChanged(): void {
  tryFlushPendingTap();
}

export async function unregisterCurrentToken(): Promise<void> {
  const token = currentToken;
  if (!token) return;
  try {
    await unregisterPushToken(token);
  } catch (err) {
    logPushError('unregister', err);
  } finally {
    currentToken = null;
  }
}

export function teardownPushListeners(): void {
  tokenListenerSub?.remove();
  tokenListenerSub = null;
  responseListenerSub?.remove();
  responseListenerSub = null;
  permissionAsked = false;
}
