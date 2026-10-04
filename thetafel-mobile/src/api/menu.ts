// Typed wrappers for /api/dashboard/menu/*.
//
// GET /api/dashboard/menu — DOES NOT EXIST YET. This function calls it
// anyway (correct once the backend endpoint ships in Phase 9.1). Until then
// the request will 404 (or 401 if unauthenticated); the useMenu hook falls
// back to the __DEV__ fixture, and production shows a "read not connected"
// error state.

import { api } from './client';
import type {
  CategoryPatch,
  ItemPatch,
  MenuPayload,
  VariantPatch,
} from '@/lib/menu/types';

export function getMenu(): Promise<MenuPayload> {
  return api.get<MenuPayload>('/api/dashboard/menu');
}

// ─── Categories ────────────────────────────────────────────────────────────

export function createCategory(patch: CategoryPatch): Promise<void> {
  return api.post<void>('/api/dashboard/menu/categories/create', patch);
}

export function updateCategory(id: string, patch: CategoryPatch): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/categories/${encodeURIComponent(id)}/update`,
    patch,
  );
}

export function deleteCategory(id: string): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/categories/${encodeURIComponent(id)}/delete`,
    {},
  );
}

export function reorderCategories(orderedIds: string[]): Promise<void> {
  return api.post<void>('/api/dashboard/menu/categories/reorder', {
    ordered_ids: orderedIds,
  });
}

// ─── Items ─────────────────────────────────────────────────────────────────

export function createItem(patch: ItemPatch): Promise<void> {
  return api.post<void>('/api/dashboard/menu/items/create', patch);
}

export function updateItem(id: string, patch: ItemPatch): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(id)}/update`,
    patch,
  );
}

export function deleteItem(id: string): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(id)}/delete`,
    {},
  );
}

export function reorderItems(categoryId: string, orderedIds: string[]): Promise<void> {
  return api.post<void>('/api/dashboard/menu/items/reorder', {
    category_id: categoryId,
    ordered_ids: orderedIds,
  });
}

export function toggle86(id: string, available: boolean): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(id)}/toggle-86`,
    { available },
  );
}

// Server accepts one or both flags; we only send the ones being changed.
export function toggleVisibility(
  id: string,
  changes: { visible_takeaway?: boolean; visible_qr?: boolean },
): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(id)}/toggle-visibility`,
    changes,
  );
}

// ─── Photos ────────────────────────────────────────────────────────────────

export type PhotoAsset = {
  uri: string;
  mime: string;
  fileName?: string;
};

// Multipart upload — client.ts routes FormData bodies without touching
// Content-Type so the runtime supplies the multipart boundary.
export function uploadItemPhoto(id: string, asset: PhotoAsset): Promise<void> {
  const form = new FormData();
  // React Native's FormData accepts { uri, type, name } shape for file parts.
  // The type cast to unknown → Blob keeps TypeScript happy across DOM + RN.
  form.append(
    'photo',
    {
      uri: asset.uri,
      type: asset.mime,
      name: asset.fileName ?? `photo.${extensionFor(asset.mime)}`,
    } as unknown as Blob,
  );
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(id)}/photo/upload`,
    form,
  );
}

export function deleteItemPhoto(id: string): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(id)}/photo/delete`,
    {},
  );
}

function extensionFor(mime: string): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

// ─── Variants ──────────────────────────────────────────────────────────────

export function createVariant(itemId: string, patch: VariantPatch): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(itemId)}/variants/create`,
    patch,
  );
}

export function updateVariant(
  itemId: string,
  variantId: string,
  patch: VariantPatch,
): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(itemId)}/variants/${encodeURIComponent(variantId)}/update`,
    patch,
  );
}

export function deleteVariant(itemId: string, variantId: string): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(itemId)}/variants/${encodeURIComponent(variantId)}/delete`,
    {},
  );
}
