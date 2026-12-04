// app/api/dashboard/branding/upload-url/route.ts
//
// POST /api/dashboard/branding/upload-url
// Body: { "kind": "logo" | "hero", "content_type": "image/jpeg" | "image/png" | "image/webp" }
// 200:  { ok, upload_url, path }
//
// APP-12: step 1 of a direct branding upload. Same auth + permission as the
// logo/hero routes (settings.branding.edit). The browser PUTs the file to
// `upload_url` (Supabase Storage, no Vercel body limit), then POSTs
// { path } to /api/dashboard/branding/{kind}, which finalizes it.

import { NextResponse, type NextRequest } from 'next/server';
import { resolveMenuMutationContext } from '@/lib/dashboard/menu/resolveMenuMutationContext';
import { createBrandingUploadUrl, type BrandingAssetKind } from '@/lib/dashboard/branding/assetUpload';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function POST(req: NextRequest) {
  const resolved = await resolveMenuMutationContext('settings.branding.edit');
  if (!resolved.ok) return resolved.response;
  const { restaurant } = resolved.ctx;

  const body = (await req.json().catch(() => null)) as { kind?: unknown; content_type?: unknown } | null;
  const kind = body?.kind;
  if (kind !== 'logo' && kind !== 'hero') {
    return NextResponse.json({ ok: false, code: 'bad_kind' }, { status: 400, headers: NO_STORE });
  }
  const signed = await createBrandingUploadUrl(
    restaurant.id,
    kind as BrandingAssetKind,
    typeof body?.content_type === 'string' ? body.content_type : '',
  );
  if ('error' in signed) {
    const status = signed.error === 'invalid_type' ? 400 : 500;
    return NextResponse.json({ ok: false, code: signed.error }, { status, headers: NO_STORE });
  }
  return NextResponse.json(
    { ok: true, upload_url: signed.uploadUrl, path: signed.path },
    { status: 200, headers: NO_STORE },
  );
}
