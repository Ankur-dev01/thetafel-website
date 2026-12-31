// `me` store — one copy of /api/dashboard/me shared across the app.
//
// The server computes every permission; the client never derives role or
// plan information from the role name. See contract §4.
//
// Load points:
//   - After successful sign-in.
//   - On app cold-start once auth is `authenticated`.
//   - When the app returns to the foreground (handled in _layout.tsx).
//   - After the operator toggles Pause / Resume.
//   - After a failed load, until one succeeds (hooks/useMeRetry.ts).
//
// The last answer is also kept on the device (role, tabs, restaurant name and
// the user's own details, never guest data), so the next start shows the right
// tabs at once instead of after a round trip. The server still checks every
// request, and the fresh /me replaces the copy moments later.
//
// A `not_staff` / `restaurant_not_found` response triggers an automatic
// sign-out — the only client-side thing the deactivated branch can do.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { getMe, isDeactivatedError, type MeResponse } from '@/api/me';
import { TafelApiError } from '@/api/client';
import { setLanguageFromMe } from '@/i18n';
import { useAuthStore } from '@/state/authStore';

// Raise the number when MeResponse gains a field the app can't do without.
const STORAGE_KEY = 'tafel.me.v1';

type Status = 'idle' | 'loading' | 'ready' | 'error' | 'deactivated';

type MeState = {
  status: Status;
  data: MeResponse | null;
  error: TafelApiError | null;
  fetchedAt: Date | null;
  /** Show the copy from last time, if it belongs to this user. */
  restore: (userId: string) => Promise<void>;
  load: () => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
};

export const useMeStore = create<MeState>((set, get) => ({
  status: 'idle',
  data: null,
  error: null,
  fetchedAt: null,

  restore: async (userId) => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      const me = raw ? (JSON.parse(raw) as MeResponse) : null;
      if (!me || me.user?.id !== userId || !Array.isArray(me.tabs)) return;
      if (useAuthStore.getState().session?.user.id !== userId) return;
      // A fresh answer always wins; a failed load stays an error, so it retries.
      set((s) => (s.data ? s : { data: me, status: s.status === 'error' ? 'error' : 'ready' }));
    } catch {
      // No usable copy: the load below fills the store.
    }
  },

  load: async () => {
    // Loading state only shows on the first load (while `data` is null).
    // Subsequent refreshes keep the previous data on-screen until the
    // response lands.
    set((s) => ({ status: s.data ? s.status : 'loading', error: null }));
    try {
      const me = await getMe();
      set({
        status: 'ready',
        data: me,
        error: null,
        fetchedAt: new Date(),
      });
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(me)).catch(() => {});
      // Apply the server-side language preference once (contract §4:
      // me.user.language wins over device language).
      void setLanguageFromMe(me.user.language);
    } catch (err) {
      const apiErr =
        err instanceof TafelApiError
          ? err
          : new TafelApiError('UNKNOWN', String(err), 0);
      if (isDeactivatedError(apiErr)) {
        set({ status: 'deactivated', error: apiErr });
        // Side-effect: sign out so the auth gate shows the login screen on
        // next render. The deactivated message surfaces at the sign-in
        // screen via `errors.deactivated`.
        void useAuthStore.getState().signOut();
        return;
      }
      set({
        status: 'error',
        error: apiErr,
      });
    }
  },

  refresh: async () => {
    await get().load();
  },

  reset: () => {
    set({ status: 'idle', data: null, error: null, fetchedAt: null });
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  },
}));
