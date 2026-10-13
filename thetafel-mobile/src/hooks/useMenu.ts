// Menu data hook.
//
// Read layer:
//   - Attempts `GET /api/dashboard/menu` (endpoint doesn't exist yet).
//   - In __DEV__, falls back to the synthetic fixture on
//     UNAUTHENTICATED / NOT_FOUND / SERVER errors so the UI is testable.
//   - In production, propagates the error so the UI renders a clear
//     "Menu data is not connected yet" state.
//
// Mutation layer:
//   - Every mutation hits the real endpoint via the Bearer client.
//   - Optimistic ONLY for toggle86 and toggleVisibility (PRD line);
//     everything else is pessimistic and refreshes after success.
//   - 401 → "Not connected to production yet." (returned inside the error
//     so callers can surface toast messages consistently).
//   - Fixture is never mutated locally.

import { useCallback, useEffect, useRef, useState } from 'react';

import { TafelApiError } from '@/api';
import {
  createCategory,
  createItem,
  createVariant,
  deleteCategory,
  deleteItem,
  deleteItemPhoto,
  deleteVariant,
  getMenu,
  reorderCategories,
  reorderItems,
  toggle86,
  toggleVisibility as toggleVisibilityApi,
  updateCategory,
  updateItem,
  updateVariant,
  uploadItemPhoto,
  type PhotoAsset,
} from '@/api/menu';

import type {
  CategoryPatch,
  ItemPatch,
  MenuPayload,
  VariantPatch,
} from '@/lib/menu/types';

export type MenuSource = 'live' | 'fixture';

export type MenuMutationResult = { ok: true } | { ok: false; error: TafelApiError };

export type MenuState = {
  data: MenuPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: TafelApiError | null;
  source: MenuSource | null;
  fetchedAt: Date | null;

  refresh: () => Promise<void>;

  // Categories
  createCategory: (patch: CategoryPatch) => Promise<MenuMutationResult>;
  updateCategory: (id: string, patch: CategoryPatch) => Promise<MenuMutationResult>;
  deleteCategory: (id: string) => Promise<MenuMutationResult>;
  reorderCategories: (orderedIds: string[]) => Promise<MenuMutationResult>;

  // Items
  createItem: (patch: ItemPatch) => Promise<MenuMutationResult>;
  updateItem: (id: string, patch: ItemPatch) => Promise<MenuMutationResult>;
  deleteItem: (id: string) => Promise<MenuMutationResult>;
  reorderItems: (categoryId: string, orderedIds: string[]) => Promise<MenuMutationResult>;

  // Optimistic
  setAvailability: (id: string, next: boolean) => Promise<MenuMutationResult>;
  setVisibility: (
    id: string,
    changes: { visible_takeaway?: boolean; visible_qr?: boolean },
  ) => Promise<MenuMutationResult>;

  // Photos
  uploadPhoto: (id: string, asset: PhotoAsset) => Promise<MenuMutationResult>;
  deletePhoto: (id: string) => Promise<MenuMutationResult>;

  // Variants
  createVariant: (itemId: string, patch: VariantPatch) => Promise<MenuMutationResult>;
  updateVariant: (itemId: string, variantId: string, patch: VariantPatch) => Promise<MenuMutationResult>;
  deleteVariant: (itemId: string, variantId: string) => Promise<MenuMutationResult>;
};

export function useMenu(): MenuState {
  const [data, setData] = useState<MenuPayload | null>(null);
  const [source, setSource] = useState<MenuSource | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<TafelApiError | null>(null);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);

  const activeReq = useRef(0);

  const load = useCallback(async (isRefresh: boolean) => {
    const reqId = ++activeReq.current;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const payload = await getMenu();
      if (reqId !== activeReq.current) return;
      setData(payload);
      setSource('live');
      setFetchedAt(new Date());
    } catch (err) {
      if (reqId !== activeReq.current) return;
      const apiErr =
        err instanceof TafelApiError
          ? err
          : new TafelApiError('UNKNOWN', String(err), 0);
      // Dev-only fallback — matches useToday's policy: only serve the local
      // fixture when the client has NO session (UNAUTHENTICATED) so a signed-
      // out dev build can still render the UI. A deployed backend returning
      // NOT_FOUND / SERVER / anything else is a real failure and must surface
      // as an error state — never silently masked by fake production-looking
      // data.
      if (__DEV__ && apiErr.kind === 'UNAUTHENTICATED') {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { makeMenuFixture } = require('@/api/dev/menuFixture') as typeof import('@/api/dev/menuFixture');
        setData(makeMenuFixture());
        setSource('fixture');
        setError(null);
        setFetchedAt(new Date());
      } else {
        setError(apiErr);
      }
    } finally {
      if (reqId === activeReq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // Fire the initial fetch on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  // ─── Mutation helpers ───────────────────────────────────────────────────
  const wrap = useCallback(
    async (fn: () => Promise<void>): Promise<MenuMutationResult> => {
      try {
        await fn();
      } catch (err) {
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        return { ok: false, error: apiErr };
      }
      await load(true);
      return { ok: true };
    },
    [load],
  );

  // Optimistic pattern for toggles — we snapshot, apply, and revert on error.
  const optimisticToggle = useCallback(
    async (
      id: string,
      mutate: (item: MenuPayload['items'][number]) => MenuPayload['items'][number],
      fn: () => Promise<void>,
    ): Promise<MenuMutationResult> => {
      const prev = data;
      if (prev) {
        setData({
          ...prev,
          items: prev.items.map((it) => (it.id === id ? mutate(it) : it)),
        });
      }
      try {
        await fn();
      } catch (err) {
        // Revert on failure. We keep the possibly-stale snapshot rather
        // than triggering a full refresh — a refresh would show the fixture
        // shape again and mask the actual error.
        if (prev) setData(prev);
        const apiErr =
          err instanceof TafelApiError
            ? err
            : new TafelApiError('UNKNOWN', String(err), 0);
        return { ok: false, error: apiErr };
      }
      // On real success, sync with the server.
      await load(true);
      return { ok: true };
    },
    [data, load],
  );

  return {
    data,
    loading,
    refreshing,
    error,
    source,
    fetchedAt,
    refresh,

    createCategory: (p) => wrap(() => createCategory(p)),
    updateCategory: (id, p) => wrap(() => updateCategory(id, p)),
    deleteCategory: (id) => wrap(() => deleteCategory(id)),
    reorderCategories: (ids) => wrap(() => reorderCategories(ids)),

    createItem: (p) => wrap(() => createItem(p)),
    updateItem: (id, p) => wrap(() => updateItem(id, p)),
    deleteItem: (id) => wrap(() => deleteItem(id)),
    reorderItems: (cat, ids) => wrap(() => reorderItems(cat, ids)),

    setAvailability: (id, next) =>
      optimisticToggle(id, (it) => ({ ...it, available: next }), () => toggle86(id, next)),
    setVisibility: (id, changes) =>
      optimisticToggle(
        id,
        (it) => ({
          ...it,
          visible_takeaway:
            changes.visible_takeaway === undefined
              ? it.visible_takeaway
              : changes.visible_takeaway,
          visible_qr:
            changes.visible_qr === undefined ? it.visible_qr : changes.visible_qr,
        }),
        () => toggleVisibilityApi(id, changes),
      ),

    uploadPhoto: (id, asset) => wrap(() => uploadItemPhoto(id, asset)),
    deletePhoto: (id) => wrap(() => deleteItemPhoto(id)),

    createVariant: (itemId, p) => wrap(() => createVariant(itemId, p)),
    updateVariant: (itemId, vId, p) => wrap(() => updateVariant(itemId, vId, p)),
    deleteVariant: (itemId, vId) => wrap(() => deleteVariant(itemId, vId)),
  };
}
