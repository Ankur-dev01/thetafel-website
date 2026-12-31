import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

// ── Config ─────────────────────────────────────────────────────────────────
// Public values come from EXPO_PUBLIC_* env vars (bundled into the JS build).
// Falls back to Constants.expoConfig?.extra for release/OTA scenarios.
// Static process.env.EXPO_PUBLIC_* access is required so Metro can inline the
// value at bundle time — a dynamic process.env[key] read cannot be statically
// analyzed and leaves the value undefined in built binaries.
function fromExtra(key: string): string | undefined {
  const v = (Constants.expoConfig?.extra as Record<string, unknown> | undefined)?.[key];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

const SUPABASE_URL =
  (process.env.EXPO_PUBLIC_SUPABASE_URL &&
  process.env.EXPO_PUBLIC_SUPABASE_URL.length > 0
    ? process.env.EXPO_PUBLIC_SUPABASE_URL
    : undefined) ?? fromExtra('EXPO_PUBLIC_SUPABASE_URL');

const SUPABASE_ANON_KEY =
  (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY &&
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY.length > 0
    ? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
    : undefined) ?? fromExtra('EXPO_PUBLIC_SUPABASE_ANON_KEY');

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  // Surface loudly during development. In production the app will still boot
  // but auth calls will 400 — the AuthGate will render an ErrorState.
  console.warn(
    '[tafel] Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY.',
  );
}

// ── Storage adapter ────────────────────────────────────────────────────────
// SecureStore on iOS/Android → Keychain / Keystore (PRD §12, §29).
// SecureStore has a 2048-byte per-item limit; Supabase persists a JSON blob
// that can exceed this during refresh flurries. We split the payload if
// needed. Web falls back to AsyncStorage (LocalStorage under the hood).
const CHUNK_SIZE = 1800;

async function secureSet(key: string, value: string): Promise<void> {
  const total = Math.ceil(value.length / CHUNK_SIZE);
  await SecureStore.setItemAsync(`${key}__meta`, String(total));
  for (let i = 0; i < total; i++) {
    await SecureStore.setItemAsync(
      `${key}__${i}`,
      value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
    );
  }
}

async function secureGet(key: string): Promise<string | null> {
  const meta = await SecureStore.getItemAsync(`${key}__meta`);
  if (!meta) return null;
  const total = parseInt(meta, 10);
  if (!Number.isFinite(total) || total <= 0) return null;
  const parts: string[] = [];
  for (let i = 0; i < total; i++) {
    const p = await SecureStore.getItemAsync(`${key}__${i}`);
    if (p == null) return null;
    parts.push(p);
  }
  return parts.join('');
}

async function secureRemove(key: string): Promise<void> {
  const meta = await SecureStore.getItemAsync(`${key}__meta`);
  if (!meta) return;
  const total = parseInt(meta, 10);
  await SecureStore.deleteItemAsync(`${key}__meta`);
  if (Number.isFinite(total) && total > 0) {
    for (let i = 0; i < total; i++) {
      await SecureStore.deleteItemAsync(`${key}__${i}`);
    }
  }
}

const NativeSecureStorage = {
  getItem: (key: string) => secureGet(key),
  setItem: (key: string, value: string) => secureSet(key, value),
  removeItem: (key: string) => secureRemove(key),
};

const WebStorage = {
  getItem: (key: string) => AsyncStorage.getItem(key),
  setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
  removeItem: (key: string) => AsyncStorage.removeItem(key),
};

const storage = Platform.OS === 'web' ? WebStorage : NativeSecureStorage;

// ── Client ─────────────────────────────────────────────────────────────────
export const supabase: SupabaseClient = createClient(
  SUPABASE_URL ?? 'https://invalid.supabase.co',
  SUPABASE_ANON_KEY ?? 'invalid',
  {
    auth: {
      storage,
      storageKey: 'tafel.auth',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Refresh tokens only while the app is in the foreground (Supabase docs recipe
// for React Native — avoids background timers when the OS suspends JS).
let appStateSubscribed = false;
function subscribeToAppState() {
  if (appStateSubscribed || Platform.OS === 'web') return;
  appStateSubscribed = true;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
  supabase.auth.startAutoRefresh();
}
subscribeToAppState();

/** The session as the SDK stored it, possibly expired. Never goes online. */
export async function readStoredSession(): Promise<Session | null> {
  try {
    const raw = await storage.getItem('tafel.auth');
    const session = raw ? (JSON.parse(raw) as Session) : null;
    return session?.access_token && session.refresh_token && session.user?.id ? session : null;
  } catch {
    return null;
  }
}

// Wipes every SecureStore item Supabase may have written under our storageKey.
export async function wipeAuthStorage(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem('tafel.auth');
    return;
  }
  await secureRemove('tafel.auth');
}
