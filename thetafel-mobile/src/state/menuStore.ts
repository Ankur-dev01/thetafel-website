// One shared copy of the menu (GET /api/dashboard/menu) for every menu screen.
//
// Before this store each screen (categories list, category detail, item
// editor) held its own copy via useMenu(). A change made on one screen only
// refreshed that screen, so going back showed the old list: a deleted item
// stayed visible and a new item was missing until a pull-to-refresh.
// Now every screen reads the same data and every mutation refreshes it once.

import { create } from 'zustand';

import { TafelApiError } from '@/api';
import { getMenu } from '@/api/menu';
import type { MenuPayload } from '@/lib/menu/types';

export type MenuSource = 'live' | 'fixture';

/**
 * - 'initial': first load, shows the skeleton while there is no data.
 * - 'refresh': pull-to-refresh, shows the spinner.
 * - 'silent': background sync (screen focus, after a mutation). No spinner,
 *   and a failure keeps the data already on screen.
 */
export type MenuLoadMode = 'initial' | 'refresh' | 'silent';

type MenuStoreState = {
  data: MenuPayload | null;
  source: MenuSource | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  fetchedAt: Date | null;
  load: (mode: MenuLoadMode) => Promise<void>;
  /** Apply a local change right away (optimistic toggles). */
  setData: (data: MenuPayload | null) => void;
  reset: () => void;
};

let activeReq = 0;

function toApiError(err: unknown): TafelApiError {
  return err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
}

const EMPTY = {
  data: null,
  source: null,
  loading: false,
  refreshing: false,
  error: null,
  fetchedAt: null,
} as const;

export const useMenuStore = create<MenuStoreState>((set, get) => ({
  ...EMPTY,

  load: async (mode) => {
    const reqId = ++activeReq;
    if (mode === 'refresh') set({ refreshing: true, error: null });
    else if (mode === 'initial') set({ loading: !get().data, error: null });
    try {
      const payload = await getMenu();
      if (reqId !== activeReq) return;
      set({ data: payload, source: 'live', error: null, fetchedAt: new Date() });
    } catch (err) {
      if (reqId !== activeReq) return;
      const apiErr = toApiError(err);
      // Dev-only: a signed-out dev build renders the local fixture so the UI
      // stays testable. Any other failure is real and must surface.
      if (__DEV__ && apiErr.kind === 'UNAUTHENTICATED') {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { makeMenuFixture } = require('@/api/dev/menuFixture') as typeof import('@/api/dev/menuFixture');
        set({ data: makeMenuFixture(), source: 'fixture', error: null, fetchedAt: new Date() });
      } else if (mode === 'silent' && get().data) {
        // Keep what is on screen; the next focus or a pull-to-refresh retries.
      } else {
        set({ error: apiErr });
      }
    } finally {
      if (reqId === activeReq) set({ loading: false, refreshing: false });
    }
  },

  setData: (data) => set({ data }),

  reset: () => {
    activeReq++;
    set({ ...EMPTY });
  },
}));
