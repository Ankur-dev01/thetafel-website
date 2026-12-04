'use client';

// lib/dashboard/actions/menuItemActions.ts
//
// Client wrappers around the D4.3 item routes. Same shape as
// menuCategoryActions: POST, never optimistic about the server's answer,
// router.refresh() inside startTransition on success, one `pending` covering
// fetch + refresh so a button can't be re-clicked mid-round-trip.

import { useTransition, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ItemPatch, ValidationError } from '@/lib/dashboard/menu/itemValidation';

export type MenuItemResult =
  | { ok: true; changed?: boolean }
  | { ok: false; code: string; errors?: ValidationError[] };

export function useMenuItemActions() {
  const router = useRouter();
  const [refreshPending, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(path: string, body: unknown): Promise<MenuItemResult> {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({ error: 'unknown_error' }));
      if (res.ok) {
        startTransition(() => {
          router.refresh();
        });
        return { ok: true, changed: json.changed };
      }
      const code = json.error ?? 'unknown_error';
      setError(code);
      return { ok: false, code, errors: json.errors };
    } finally {
      setSubmitting(false);
    }
  }

  // APP-12: the photo bytes go straight from the browser to Supabase Storage
  // through a signed upload URL, never through a Vercel function body (which
  // caps at 4.5 MB). Three steps: ask for the URL, PUT the file, attach.
  async function uploadPhoto(itemId: string, file: File): Promise<MenuItemResult> {
    setError(null);
    setSubmitting(true);
    const fail = (code: string): MenuItemResult => {
      setError(code);
      return { ok: false, code };
    };
    try {
      const base = `/api/dashboard/menu/items/${itemId}/photo`;
      const urlRes = await fetch(`${base}/upload-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content_type: file.type }),
      });
      const urlJson = await urlRes.json().catch(() => ({ error: 'unknown_error' }));
      if (!urlRes.ok) return fail(urlJson.error ?? 'unknown_error');

      let put: Response;
      try {
        put = await fetch(urlJson.upload_url as string, {
          method: 'PUT',
          headers: { 'Content-Type': file.type, 'x-upsert': 'false' },
          body: file,
        });
      } catch {
        return fail('upload_failed');
      }
      if (!put.ok) return fail(put.status === 413 ? 'too_large' : put.status === 415 ? 'bad_mime' : 'upload_failed');

      const res = await fetch(`${base}/attach`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: urlJson.path }),
      });
      const json = await res.json().catch(() => ({ error: 'unknown_error' }));
      if (res.ok) {
        startTransition(() => {
          router.refresh();
        });
        return { ok: true };
      }
      return fail(json.error ?? 'unknown_error');
    } finally {
      setSubmitting(false);
    }
  }

  return {
    pending: submitting || refreshPending,
    error,
    createItem: (patch: ItemPatch) => post('/api/dashboard/menu/items/create', patch),
    updateItem: (id: string, patch: ItemPatch) => post(`/api/dashboard/menu/items/${id}/update`, patch),
    deleteItem: (id: string) => post(`/api/dashboard/menu/items/${id}/delete`, {}),
    toggle86: (id: string, available: boolean) =>
      post(`/api/dashboard/menu/items/${id}/toggle-86`, { available }),
    toggleVisibility: (id: string, changes: { visible_takeaway?: boolean; visible_qr?: boolean }) =>
      post(`/api/dashboard/menu/items/${id}/toggle-visibility`, changes),
    reorderItems: (categoryId: string, orderedIds: string[]) =>
      post('/api/dashboard/menu/items/reorder', { category_id: categoryId, ordered_ids: orderedIds }),
    uploadPhoto,
    deletePhoto: (id: string) => post(`/api/dashboard/menu/items/${id}/photo/delete`, {}),
  };
}
