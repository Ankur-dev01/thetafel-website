// app/api/dashboard/menu/items/[id]/photo/upload/route.ts
//
// POST /api/dashboard/menu/items/{id}/photo/upload
//
// LEGACY (kept for app builds before APP-12 and as a fallback): bytes go
// through the function body, so anything over Vercel's 4.5 MB body limit is
// rejected at the edge. New clients use photo/upload-url + photo/attach.
// Content-Type: multipart/form-data, single field `photo`.
//
// Order matters here: the item is loaded and confirmed to belong to this
// restaurant BEFORE anything touches storage, so a 404 can never leave an
// orphaned object behind. Storage writes happen only once the upload has been
// validated, decoded, and re-encoded.
//
// Replace semantics: a new UUID-keyed pair is written first, the row is
// pointed at it, and only then is the previous pair considered for deletion.
// If two uploads race, the later DB write wins and the earlier pair is swept
// by whichever replace runs next — the row is never left pointing at an
// object that doesn't exist.

import { NextResponse, type NextRequest } from 'next/server';
import { resolveMenuMutationContext } from '@/lib/dashboard/menu/resolveMenuMutationContext';
import { MAX_SIZE_BYTES } from '@/lib/dashboard/menu/photoValidation';
import { attachPhotoBuffer } from '@/lib/dashboard/menu/photoAttach';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: itemId } = await ctx.params;

  const resolved = await resolveMenuMutationContext('menu.item.photo.edit');
  if (!resolved.ok) return resolved.response;
  const { supabase, restaurant, staff } = resolved.ctx;

  // Existence + ownership first — nothing is written to storage until this passes.
  const { data: item } = await supabase
    .from('menu_items')
    .select('id, name_nl, photo_path, photo_thumb_path')
    .eq('id', itemId)
    .eq('restaurant_id', restaurant.id)
    .maybeSingle();
  if (!item) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'no_file' }, { status: 400, headers: NO_STORE });
  }

  const file = formData.get('photo');
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: 'no_file' }, { status: 400, headers: NO_STORE });
  }
  // Cheap pre-check before buffering the whole body into memory.
  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: 'too_large' }, { status: 400, headers: NO_STORE });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await attachPhotoBuffer({
    restaurant,
    staffId: staff.id,
    item,
    buffer,
    declaredMime: file.type,
    via: 'multipart',
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  }

  return NextResponse.json(
    { ok: true, photo_path: result.photo_path, photo_thumb_path: result.photo_thumb_path },
    { status: 200, headers: NO_STORE },
  );
}
