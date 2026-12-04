// Typed wrappers for /api/dashboard/menu/*.
//
// GET /api/dashboard/menu — DOES NOT EXIST YET. This function calls it
// anyway (correct once the backend endpoint ships in Phase 9.1). Until then
// the request will 404 (or 401 if unauthenticated); the useMenu hook falls
// back to the __DEV__ fixture, and production shows a "read not connected"
// error state.

import { fetch as expoFetch } from 'expo/fetch';
import { File } from 'expo-file-system';

import { api, TafelApiError, transportError } from './client';
import { storageUploadErrorCode } from '@/lib/menu/storageUploadError';
import { preparePhoto, type PreparedPhoto } from '@/lib/menu/preparePhoto';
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

// Direct upload (APP-12). The bytes never pass through a Vercel function:
//   1. shrink + re-encode on the phone (≤1600 px JPEG, usually < 1 MB),
//   2. ask our API for a signed upload URL (auth, role and restaurant scope
//      are checked there),
//   3. PUT the JPEG straight to Supabase Storage,
//   4. tell our API to attach the staged object to the item.
// Every failure is a TafelApiError with a code that lib/apiErrors.ts maps to
// a real message (too large / wrong type / no permission / server / offline).
export async function uploadItemPhoto(id: string, asset: PhotoAsset): Promise<void> {
  const base = `/api/dashboard/menu/items/${encodeURIComponent(id)}/photo`;

  let prepared: PreparedPhoto;
  try {
    prepared = await preparePhoto(asset.uri);
  } catch {
    throw new TafelApiError('UNKNOWN', 'Photo could not be read.', 0, undefined, 'corrupt');
  }

  try {
    const signed = await api.post<{ upload_url: string; path: string; max_bytes: number }>(
      `${base}/upload-url`,
      { content_type: prepared.mime },
    );

    const file = new File(prepared.uri);
    if (typeof file.size === 'number' && file.size > signed.max_bytes) {
      throw new TafelApiError('UNKNOWN', 'Photo too large.', 413, undefined, 'too_large');
    }

    let res: Response;
    try {
      res = (await expoFetch(signed.upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': prepared.mime, 'x-upsert': 'false' },
        body: file,
      })) as unknown as Response;
    } catch (err) {
      throw await transportError(err);
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      const code = storageUploadErrorCode(res.status, body);
      throw new TafelApiError(res.status >= 500 ? 'SERVER' : 'UNKNOWN', code, res.status, undefined, code);
    }

    await api.post<void>(`${base}/attach`, { path: signed.path });
  } finally {
    // The re-encoded copy lives in the cache dir; drop it either way.
    try {
      new File(prepared.uri).delete();
    } catch {
      // already gone
    }
  }
}

export function deleteItemPhoto(id: string): Promise<void> {
  return api.post<void>(
    `/api/dashboard/menu/items/${encodeURIComponent(id)}/photo/delete`,
    {},
  );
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
