import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { supabase, wipeAuthStorage } from '@/lib/supabase';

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

function friendlyError(message: string | undefined): string {
  if (!message) return 'Something went wrong. Please try again.';
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials'))
    return 'Invalid email or password.';
  if (lower.includes('email not confirmed'))
    return 'Please verify your email before signing in.';
  if (lower.includes('rate') || lower.includes('too many'))
    return 'Too many attempts. Please wait a moment and try again.';
  if (lower.includes('network') || lower.includes('failed to fetch'))
    return 'Network error. Check your connection and try again.';
  return message;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'initializing',
  session: null,
  error: null,

  bootstrap: async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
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
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      const msg = friendlyError(error.message);
      set({ error: msg });
      return { ok: false, error: msg };
    }
    set({ session: data.session, status: statusFromSession(data.session) });
    return { ok: true };
  },

  requestPasswordReset: async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: 'https://thetafel.nl/auth/confirm?type=recovery' },
    );
    if (error) {
      // The website's forgot-password route also silently succeeds for
      // enumeration protection — mirror that here.
      return { ok: true };
    }
    return { ok: true };
  },

  refresh: async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session ?? null;
    set({ session, status: statusFromSession(session) });
  },

  signOut: async () => {
    try {
      await supabase.auth.signOut();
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
