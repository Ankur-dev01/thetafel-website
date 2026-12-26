// Menu data hook.
//
// Read layer: one shared copy of GET /api/dashboard/menu (state/menuStore.ts)
// for every menu screen, loaded on first show and resynced silently when a
// menu screen gains focus.
//
// Mutation layer:
//   - Every mutation hits the real endpoint via the Bearer client.
//   - Optimistic ONLY for toggle86 and toggleVisibility (PRD line);
//     everything else is pessimistic and refreshes the shared copy after
//     success, so every open menu screen updates at once.
//   - Fixture is never mutated locally.

import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { TafelApiError } from '@/api';
import {
  createCategory,
  createItem,
  createVariant,
  deleteCategory,
  deleteItem,
  deleteItemPhoto,
  deleteVariant,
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

import { useMenuStore, type MenuSource } from '@/state/menuStore';

export type { MenuSource };

function toApiError(err: unknown): TafelApiError {
  return err instanceof TafelApiError ? err : new TafelApiError('UNKNOWN', String(err), 0);
}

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
  // One shared copy for every menu screen (see state/menuStore.ts).
  const data = useMenuStore((s) => s.data);
  const source = useMenuStore((s) => s.source);
  const loading = useMenuStore((s) => s.loading);
  const refreshing = useMenuStore((s) => s.refreshing);
  const error = useMenuStore((s) => s.error);
  const fetchedAt = useMenuStore((s) => s.fetchedAt);

  // Load on first show; afterwards resync silently whenever a menu screen
  // gains focus, so changes made elsewhere (another screen, the website)
  // are on screen when you come back.
  useFocusEffect(
    useCallback(() => {
      const { data: current, load } = useMenuStore.getState();
      void load(current ? 'silent' : 'initial');
    }, []),
  );

  const refresh = useCallback(() => useMenuStore.getState().load('refresh'), []);

  // ─── Mutation helpers ───────────────────────────────────────────────────
  const wrap = useCallback(
    async (fn: () => Promise<void>): Promise<MenuMutationResult> => {
      try {
        await fn();
      } catch (err) {
        return { ok: false, error: toApiError(err) };
      }
      await useMenuStore.getState().load('silent');
      return { ok: true };
    },
    [],
  );

  // Optimistic pattern for toggles — we snapshot, apply, and revert on error.
  const optimisticToggle = useCallback(
    async (
      id: string,
      mutate: (item: MenuPayload['items'][number]) => MenuPayload['items'][number],
      fn: () => Promise<void>,
    ): Promise<MenuMutationResult> => {
      const store = useMenuStore.getState();
      const prev = store.data;
      if (prev) {
        store.setData({
          ...prev,
          items: prev.items.map((it) => (it.id === id ? mutate(it) : it)),
        });
      }
      try {
        await fn();
      } catch (err) {
        if (prev) useMenuStore.getState().setData(prev);
        return { ok: false, error: toApiError(err) };
      }
      await useMenuStore.getState().load('silent');
      return { ok: true };
    },
    [],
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
