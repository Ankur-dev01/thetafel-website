import type { Session } from '@supabase/supabase-js';
import NetInfo from '@react-native-community/netinfo';
import { create } from 'zustand';

import { getLocale } from '@/i18n';
import { readStoredSession, supabase, wipeAuthStorage } from '@/lib/supabase';

export type AuthStatus =
  | 'initializing' // cold start, restoring from SecureStore
  | 'unauthenticated'
  | 'awaiting_verification' // signed in but email not confirmed
  | 'authenticated';

type AuthState = {
  status: AuthStatus;
  session: Session | null;
  error: string | null;

  bootstrap: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  setSession: (session: Session | null) => void;
};

function statusFromSession(session: Session | null): AuthStatus {
  if (!session) return 'unauthenticated';
  const emailConfirmed =
    !!session.user.email_confirmed_at ||
    !!session.user.confirmed_at ||
    !!session.user.phone_confirmed_at;
  return emailConfirmed ? 'authenticated' : 'awaiting_verification';
}

// APP-12: returns an i18n key (the login screen translates it) — this used to
// return English text, and every fetch failure read "Network error".
async function friendlyError(err: { message?: string; name?: string; status?: number } | null | undefined): Promise<string> {
  const message = err?.message;
  if (!message && !err?.name) return 'errors.generic';
  const lower = (message ?? '').toLowerCase();
  if (lower.includes('invalid login credentials')) return 'auth.errors.invalid_credentials';
  if (lower.includes('email not confirmed')) return 'auth.errors.email_not_confirmed';
  if (lower.includes('rate') || lower.includes('too many') || err?.status === 429) return 'errors.rate_limited';
  if (err?.name === 'AuthRetryableFetchError' || lower.includes('network') || lower.includes('failed to fetch')) {
    return (await isDeviceOffline()) ? 'errors.offline' : 'errors.unreachable';
  }
  return 'errors.generic';
}

async function isDeviceOffline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected === false;
  } catch {
    return false;
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'initializing',
  session: null,
  error: null,

  bootstrap: async () => {
    // Open the app on the stored session right away. An access token lasts an
    // hour, so most starts need a new one first; waiting for that held up the
    // whole app, and without internet it ended on the login screen.
    const stored = await readStoredSession();
    if (stored) set({ status: statusFromSession(stored), session: stored, error: null });
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        // Couldn't reach the server: stay signed in, requests try again. Any
        // other error means the session is really over.
        if (stored && error.name === 'AuthRetryableFetchError') return;
        set({ status: 'unauthenticated', session: null, error: null });
        return;
      }
      const session = data.session ?? null;
      set({ status: statusFromSession(session), session, error: null });
    } catch {
      set({ status: 'unauthenticated', session: null, error: null });
    }
  },

  signIn: async (email, password) => {
    set({ error: null });
    let result: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>;
    try {
      result = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
    } catch (thrown) {
      const msg = await friendlyError(thrown as { message?: string; name?: string });
      set({ error: msg });
      return { ok: false, error: msg };
    }
    const { data, error } = result;
    if (error) {
      const msg = await friendlyError(error);
      set({ error: msg });
      return { ok: false, error: msg };
    }
    set({ session: data.session, status: statusFromSession(data.session) });
    return { ok: true };
  },

  requestPasswordReset: async (email) => {
    // Contract §6: `POST /api/auth/forgot-password { email, locale }`.
    //   - Always returns 200 (no email enumeration), 429 when rate limited.
    //   - The server owns the redirect URL — the apex `/auth/confirm` link
    //     that is on Supabase Auth's allow-list — so the app doesn't carry
    //     that dependency any more.
    // We treat EVERY outcome as success in the UI (neutral "If this email
    // exists, we've sent a reset link" message), matching the website.
    const base =
      process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') ||
      'https://www.thetafel.nl';
    try {
      await fetch(`${base}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), locale: getLocale() }),
      });
    } catch {
      // Even on a network blip, surface the neutral success so no attacker
      // can distinguish a reachable from an unreachable address.
    }
    return { ok: true };
  },

  refresh: async () => {
    // APP-12: a storage read failure keeps the current state instead of
    // rejecting into the caller's onPress.
    try {
      const { data } = await supabase.auth.getSession();
      const session = data.session ?? null;
      set({ session, status: statusFromSession(session) });
    } catch {
      // keep current state
    }
  },

  signOut: async () => {
    // Contract §5.1: unregister the device's push token BEFORE the Bearer
    // token is torn down. If it fails (offline, expired session), press
    // on with sign-out anyway — the server cleans up stale tokens itself.
    try {
      // Loaded lazily (APP-4): a top-level import closed the require cycle
      // meStore -> api/me -> api/client -> authStore -> lib/push -> meStore.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { unregisterCurrentToken } = require('@/lib/push') as typeof import('@/lib/push');
      await unregisterCurrentToken();
    } catch {
      // never block logout on this
    }
    try {
      // This device only, like the website. The default scope also ends the
      // owner's sessions on every other phone, tablet and browser.
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // fall through — we still wipe local storage
    }
    await wipeAuthStorage();
    set({ status: 'unauthenticated', session: null, error: null });
  },

  setSession: (session) => {
    set({ session, status: statusFromSession(session) });
  },
}));

let listenerAttached = false;
export function attachAuthListener(): void {
  if (listenerAttached) return;
  listenerAttached = true;
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      useAuthStore.setState({ status: 'unauthenticated', session: null });
      return;
    }
    if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
      useAuthStore.getState().setSession(session ?? null);
    }
  });
}
