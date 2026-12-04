import 'server-only'

import { randomUUID } from 'node:crypto'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { sniffMime } from '@/lib/dashboard/menu/photoValidation'

// lib/dashboard/branding/assetUpload.ts
//
// Shared upload/remove logic for the two D5.7 branding asset routes (logo,
// hero). Mirrors app/api/v1/restaurants/photo/route.ts's upload shape
// (direct passthrough, no re-encode) rather than the menu-photo sharp
// pipeline — branding assets are restaurant-supplied final artwork, not
// something we need to normalize into a fixed thumb/full pair.
//
// The object path includes the extension (`{restaurantId}/logo.{ext}`), so
// a re-upload that changes format (e.g. JPEG -> PNG) would otherwise leave
// the old file behind unreferenced — cleanupOtherExtensions handles that.

export const RESTAURANT_ASSETS_BUCKET = 'restaurant-assets'
export const MAX_ASSET_BYTES = 5 * 1024 * 1024 // 5MB — matches the bucket's limit

const ALLOWED_ASSET_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
const ALL_EXTENSIONS = ['jpg', 'png', 'webp'] as const

export type BrandingAssetKind = 'logo' | 'hero'

export function extensionForMime(mime: string): string | null {
  return ALLOWED_ASSET_MIME[mime] ?? null
}

export type UploadAssetResult =
  | { ok: true; url: string }
  | { ok: false; error: 'invalid_type' | 'too_large' | 'upload_failed' }

export async function uploadBrandingAsset(
  restaurantId: string,
  kind: BrandingAssetKind,
  file: File
): Promise<UploadAssetResult> {
  const ext = extensionForMime(file.type)
  if (!ext) return { ok: false, error: 'invalid_type' }
  if (file.size > MAX_ASSET_BYTES) return { ok: false, error: 'too_large' }
  return storeBrandingAsset(restaurantId, kind, await file.arrayBuffer(), file.type, ext)
}

async function storeBrandingAsset(
  restaurantId: string,
  kind: BrandingAssetKind,
  bytes: ArrayBuffer | Buffer,
  mime: string,
  ext: string
): Promise<UploadAssetResult> {
  const admin = await createSupabaseServerClientAdmin()
  const bucket = admin.storage.from(RESTAURANT_ASSETS_BUCKET)
  const objectPath = `${restaurantId}/${kind}.${ext}`

  const { error: uploadError } = await bucket.upload(objectPath, bytes, {
    contentType: mime,
    upsert: true,
  })
  if (uploadError) {
    console.error('[brandingAsset] upload failed', uploadError)
    return { ok: false, error: 'upload_failed' }
  }

  await cleanupOtherExtensions(restaurantId, kind, ext)

  const { data: publicUrlData } = bucket.getPublicUrl(objectPath)
  // Cache-bust so a re-upload visibly refreshes (same path, new content) —
  // same convention as the onboarding hero-photo route.
  const url = `${publicUrlData.publicUrl}?v=${Date.now()}`
  return { ok: true, url }
}

// ── Direct upload (APP-12) ──────────────────────────────────────────────────
// Like menu photos, branding images no longer have to pass through a Vercel
// function body (4.5 MB cap, below the bucket's 5 MB): the browser PUTs to a
// signed URL for one staging key, then the POST route finalizes it here.

const INCOMING_DIR = 'incoming'
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

function incomingPrefix(restaurantId: string, kind: BrandingAssetKind): string {
  return `${restaurantId}/${INCOMING_DIR}/${kind}-`
}

export function isIncomingAssetKey(path: unknown, restaurantId: string, kind: BrandingAssetKind): path is string {
  if (typeof path !== 'string') return false
  const prefix = incomingPrefix(restaurantId, kind)
  return path.startsWith(prefix) && new RegExp(`^${UUID}\\.(jpg|png|webp)$`).test(path.slice(prefix.length))
}

export async function createBrandingUploadUrl(
  restaurantId: string,
  kind: BrandingAssetKind,
  mime: string
): Promise<{ uploadUrl: string; path: string } | { error: 'invalid_type' | 'upload_failed' }> {
  const ext = extensionForMime(mime)
  if (!ext) return { error: 'invalid_type' }
  const admin = await createSupabaseServerClientAdmin()
  const key = `${incomingPrefix(restaurantId, kind)}${randomUUID()}.${ext}`
  const { data, error } = await admin.storage.from(RESTAURANT_ASSETS_BUCKET).createSignedUploadUrl(key)
  if (error || !data) {
    console.error('[brandingAsset] createSignedUploadUrl failed', error?.message)
    return { error: 'upload_failed' }
  }
  return { uploadUrl: data.signedUrl, path: data.path ?? key }
}

/** Reads the staged object, checks size + real bytes, stores it at the live key, drops the staged copy. */
export async function finalizeBrandingUpload(
  restaurantId: string,
  kind: BrandingAssetKind,
  path: string
): Promise<UploadAssetResult & { bytes?: number; mime?: string }> {
  const admin = await createSupabaseServerClientAdmin()
  const bucket = admin.storage.from(RESTAURANT_ASSETS_BUCKET)
  try {
    const { data, error } = await bucket.download(path)
    if (error || !data) return { ok: false, error: 'upload_failed' }
    if (data.size > MAX_ASSET_BYTES) return { ok: false, error: 'too_large' }
    const buffer = Buffer.from(await data.arrayBuffer())
    const mime = sniffMime(buffer)
    const ext = mime ? extensionForMime(mime) : null
    if (!mime || !ext) return { ok: false, error: 'invalid_type' }
    const stored = await storeBrandingAsset(restaurantId, kind, buffer, mime, ext)
    return stored.ok ? { ...stored, bytes: buffer.length, mime } : stored
  } finally {
    await bucket.remove([path]).catch(() => undefined)
  }
}

export async function removeBrandingAsset(restaurantId: string, kind: BrandingAssetKind): Promise<void> {
  const admin = await createSupabaseServerClientAdmin()
  const bucket = admin.storage.from(RESTAURANT_ASSETS_BUCKET)
  const keys = ALL_EXTENSIONS.map((ext) => `${restaurantId}/${kind}.${ext}`)
  // A missing object is not an error — the desired end state is "gone".
  const { error } = await bucket.remove(keys)
  if (error) {
    console.warn('[brandingAsset] remove failed', { restaurantId, kind, error: error.message })
  }
}

async function cleanupOtherExtensions(
  restaurantId: string,
  kind: BrandingAssetKind,
  keepExt: string
): Promise<void> {
  const staleKeys = ALL_EXTENSIONS.filter((ext) => ext !== keepExt).map(
    (ext) => `${restaurantId}/${kind}.${ext}`
  )
  const admin = await createSupabaseServerClientAdmin()
  const { error } = await admin.storage.from(RESTAURANT_ASSETS_BUCKET).remove(staleKeys)
  if (error) {
    console.warn('[brandingAsset] stale-extension cleanup failed', { restaurantId, kind, error: error.message })
  }
}
