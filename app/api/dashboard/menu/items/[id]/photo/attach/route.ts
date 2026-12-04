// app/api/dashboard/menu/items/[id]/photo/attach/route.ts
//
// POST /api/dashboard/menu/items/{id}/photo/attach
// Body: { "path": "<the path photo/upload-url returned>" }
// 200:  { ok, photo_path, photo_thumb_path }
//
// Step 2 of the direct photo upload (APP-12). The bytes are already in
// Storage; this reads them server-side (no client body through Vercel),
// runs the same validation + sharp processing as the legacy route, points
// the item at the new WebP pair and always deletes the staged object.

import { NextResponse, type NextRequest } from 'next/server';
import { resolveMenuMutationContext } from '@/lib/dashboard/menu/resolveMenuMutationContext';
import {
  attachPhotoBuffer,
  downloadIncoming,
  isIncomingKeyFor,
  mimeForIncomingKey,
  removeIncoming,
} from '@/lib/dashboard/menu/photoAttach';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: itemId } = await ctx.params;

  const resolved = await resolveMenuMutationContext('menu.item.photo.edit');
  if (!resolved.ok) return resolved.response;
  const { supabase, restaurant, staff } = resolved.ctx;

  const body = (await req.json().catch(() => null)) as { path?: unknown } | null;
  const path = body?.path;
  // Only a staging key issued for THIS restaurant and THIS item is accepted.
  if (!isIncomingKeyFor(path, restaurant.id, itemId)) {
    return NextResponse.json({ error: 'bad_path' }, { status: 400, headers: NO_STORE });
  }

  try {
    const { data: item } = await supabase
      .from('menu_items')
      .select('id, photo_path, photo_thumb_path')
      .eq('id', itemId)
      .eq('restaurant_id', restaurant.id)
      .maybeSingle();
    if (!item) {
      return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE });
    }

    const staged = await downloadIncoming(path);
    if (!staged.ok) {
      const status = staged.code === 'too_large' ? 400 : 404;
      return NextResponse.json({ error: staged.code }, { status, headers: NO_STORE });
    }

    const result = await attachPhotoBuffer({
      restaurant,
      staffId: staff.id,
      item,
      buffer: staged.buffer,
      declaredMime: mimeForIncomingKey(path),
      via: 'signed_upload',
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
    }
    return NextResponse.json(
      { ok: true, photo_path: result.photo_path, photo_thumb_path: result.photo_thumb_path },
      { status: 200, headers: NO_STORE },
    );
  } finally {
    // The staged original is never served; drop it whatever happened.
    await removeIncoming(path);
  }
}
