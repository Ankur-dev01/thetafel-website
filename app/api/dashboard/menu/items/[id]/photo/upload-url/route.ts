// app/api/dashboard/menu/items/[id]/photo/upload-url/route.ts
//
// POST /api/dashboard/menu/items/{id}/photo/upload-url
// Body: { "content_type": "image/jpeg" | "image/png" | "image/webp" }
// 200:  { ok, upload_url, path, token, max_bytes }
//
// Step 1 of the direct photo upload (APP-12). Same auth, rate limit, role
// permission and restaurant scope as the legacy multipart route; the item
// must belong to the caller's restaurant before any URL is issued. The URL
// is good for exactly one staging key under `{restaurantId}/incoming/`, so a
// leaked URL can neither overwrite a live photo nor write to another
// restaurant. The client then PUTs the bytes straight to Supabase Storage and
// calls photo/attach. See lib/dashboard/menu/photoAttach.ts.

import { NextResponse, type NextRequest } from 'next/server';
import { resolveMenuMutationContext } from '@/lib/dashboard/menu/resolveMenuMutationContext';
import { MAX_SIZE_BYTES } from '@/lib/dashboard/menu/photoValidation';
import { createIncomingUpload, isAllowedMime } from '@/lib/dashboard/menu/photoAttach';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: itemId } = await ctx.params;

  const resolved = await resolveMenuMutationContext('menu.item.photo.edit');
  if (!resolved.ok) return resolved.response;
  const { supabase, restaurant } = resolved.ctx;

  const body = (await req.json().catch(() => null)) as { content_type?: unknown } | null;
  const contentType = body?.content_type ?? 'image/jpeg';
  if (!isAllowedMime(contentType)) {
    return NextResponse.json({ error: 'bad_mime' }, { status: 400, headers: NO_STORE });
  }

  const { data: item } = await supabase
    .from('menu_items')
    .select('id')
    .eq('id', itemId)
    .eq('restaurant_id', restaurant.id)
    .maybeSingle();
  if (!item) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE });
  }

  const signed = await createIncomingUpload(restaurant.id, itemId, contentType);
  if (!signed) {
    return NextResponse.json({ error: 'upload_url_failed' }, { status: 500, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      ok: true,
      upload_url: signed.uploadUrl,
      path: signed.path,
      token: signed.token,
      max_bytes: MAX_SIZE_BYTES,
    },
    { status: 200, headers: NO_STORE },
  );
}
