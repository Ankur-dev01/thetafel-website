import 'server-only'

import { randomUUID } from 'node:crypto'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit'
import { invalidateConsumerPage, invalidateMenu } from '@/lib/consumer/cache'
import { validatePhoto, ALLOWED_MIME_TYPES, MAX_SIZE_BYTES, type AllowedMime } from '@/lib/dashboard/menu/photoValidation'
import { processPhoto } from '@/lib/dashboard/menu/photoProcessing'
import { generatePhotoKeys, uploadPhotoPair, deletePhotoObjects, MENU_PHOTOS_BUCKET } from '@/lib/dashboard/menu/photoStorage'
import { safeCleanupPhoto } from '@/lib/dashboard/menu/photoReferenceCount'

// lib/dashboard/menu/photoAttach.ts
//
// APP-12: menu photos no longer travel through a Vercel function body.
// Vercel refuses request bodies over 4.5 MB before our code runs, and a phone
// camera photo is often bigger, so the app saw a dropped connection and showed
// "network error". The flow is now:
//
//   1. POST …/photo/upload-url  → we check auth, role and restaurant scope and
//      hand out a signed upload URL for ONE staging key under
//      `{restaurantId}/incoming/`.
//   2. The client PUTs the bytes straight to Supabase Storage. The bucket's own
//      5 MB / jpeg-png-webp limits apply there.
//   3. POST …/photo/attach {path} → we read the staged object server-side
//      (storage → function, no client body), run the same validation and
//      sharp processing as before, store the WebP pair, point the item at it
//      and delete the staged object.
//
// The legacy multipart route (…/photo/upload) still works for older app
// builds and shares `attachPhotoBuffer` below, so both paths behave the same.

export const INCOMING_DIR = 'incoming'
/** Staged objects older than this are swept the next time anyone asks for an upload URL. */
const STALE_INCOMING_MS = 60 * 60 * 1000

const EXT: Record<AllowedMime, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export function isAllowedMime(value: unknown): value is AllowedMime {
  return typeof value === 'string' && (ALLOWED_MIME_TYPES as readonly string[]).includes(value)
}

export function incomingPrefix(restaurantId: string, itemId: string): string {
  return `${restaurantId}/${INCOMING_DIR}/${itemId}-`
}

export function incomingPhotoKey(restaurantId: string, itemId: string, mime: AllowedMime): string {
  return `${incomingPrefix(restaurantId, itemId)}${randomUUID()}.${EXT[mime]}`
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

/**
 * A staged key the client sends back must be one WE issued for this
 * restaurant and this item: exact prefix, uuid, known extension. Anything
 * else (another restaurant's folder, `..`, a live photo key) is refused.
 */
export function isIncomingKeyFor(path: unknown, restaurantId: string, itemId: string): path is string {
  if (typeof path !== 'string') return false
  const prefix = incomingPrefix(restaurantId, itemId)
  if (!path.startsWith(prefix)) return false
  return new RegExp(`^${UUID}\\.(jpg|png|webp)$`).test(path.slice(prefix.length))
}

export function mimeForIncomingKey(path: string): AllowedMime {
  if (path.endsWith('.png')) return 'image/png'
  if (path.endsWith('.webp')) return 'image/webp'
  return 'image/jpeg'
}

export type SignedPhotoUpload = { uploadUrl: string; path: string; token: string }

export async function createIncomingUpload(
  restaurantId: string,
  itemId: string,
  mime: AllowedMime,
): Promise<SignedPhotoUpload | null> {
  const admin = await createSupabaseServerClientAdmin()
  const bucket = admin.storage.from(MENU_PHOTOS_BUCKET)
  await sweepStaleIncoming(restaurantId)
  const key = incomingPhotoKey(restaurantId, itemId, mime)
  const { data, error } = await bucket.createSignedUploadUrl(key)
  if (error || !data) {
    console.error('[photoAttach] createSignedUploadUrl failed', error?.message)
    return null
  }
  return { uploadUrl: data.signedUrl, path: data.path ?? key, token: data.token }
}

/** Best-effort: abandoned staged uploads (picker cancelled mid-way, app killed). */
async function sweepStaleIncoming(restaurantId: string): Promise<void> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    const bucket = admin.storage.from(MENU_PHOTOS_BUCKET)
    const dir = `${restaurantId}/${INCOMING_DIR}`
    const { data } = await bucket.list(dir, { limit: 100 })
    const cutoff = Date.now() - STALE_INCOMING_MS
    const stale = (data ?? [])
      .filter((o) => o.created_at && Date.parse(o.created_at) < cutoff)
      .map((o) => `${dir}/${o.name}`)
    if (stale.length > 0) await bucket.remove(stale)
  } catch (err) {
    console.warn('[photoAttach] sweep failed', err)
  }
}

export type StagedDownload =
  | { ok: true; buffer: Buffer }
  | { ok: false; code: 'upload_missing' | 'too_large' }

export async function downloadIncoming(path: string): Promise<StagedDownload> {
  const admin = await createSupabaseServerClientAdmin()
  const { data, error } = await admin.storage.from(MENU_PHOTOS_BUCKET).download(path)
  if (error || !data) return { ok: false, code: 'upload_missing' }
  if (data.size > MAX_SIZE_BYTES) return { ok: false, code: 'too_large' }
  return { ok: true, buffer: Buffer.from(await data.arrayBuffer()) }
}

export async function removeIncoming(path: string): Promise<void> {
  await deletePhotoObjects([path])
}

export type AttachInput = {
  restaurant: { id: string; slug: string }
  staffId: string
  item: { id: string; photo_path: string | null; photo_thumb_path: string | null }
  buffer: Buffer
  declaredMime: string
  via: 'multipart' | 'signed_upload'
}

export type AttachResult =
  | { ok: true; photo_path: string; photo_thumb_path: string }
  | { ok: false; status: number; error: string }

/** Validate → process → store pair → point the row at it → clean up the old pair → audit. */
export async function attachPhotoBuffer(input: AttachInput): Promise<AttachResult> {
  const { restaurant, staffId, item, buffer, declaredMime } = input

  const validation = await validatePhoto(buffer, declaredMime)
  if (!validation.ok) return { ok: false, status: 400, error: validation.code }

  let processed
  try {
    processed = await processPhoto(buffer)
  } catch (err) {
    console.error('[menu/photo] sharp processing failed', err)
    return { ok: false, status: 400, error: 'processing_failed' }
  }

  const keys = generatePhotoKeys(restaurant.id, item.id)
  try {
    await uploadPhotoPair(keys, processed.full, processed.thumb)
  } catch (err) {
    console.error('[menu/photo] storage upload failed', err)
    return { ok: false, status: 500, error: 'upload_failed' }
  }

  const admin = await createSupabaseServerClientAdmin()
  const { data: updated, error: updateError } = await admin
    .from('menu_items')
    .update({ photo_path: keys.fullKey, photo_thumb_path: keys.thumbKey })
    .eq('id', item.id)
    .eq('restaurant_id', restaurant.id)
    .select('id, photo_path, photo_thumb_path')
    .maybeSingle()

  if (updateError || !updated) {
    // The row vanished (or the write failed) after we uploaded — drop the new
    // objects rather than leaving them unreferenced.
    await deletePhotoObjects([keys.fullKey, keys.thumbKey])
    if (updateError) {
      console.error('[menu/photo] db update failed', updateError)
      return { ok: false, status: 500, error: 'db_error' }
    }
    return { ok: false, status: 404, error: 'not_found' }
  }

  // Best-effort: the row is already authoritative, so a cleanup failure must
  // not fail the request.
  const cleanup = await safeCleanupPhoto(restaurant.id, item.id, item.photo_path, item.photo_thumb_path)

  await dashboardAudit({
    restaurantId: restaurant.id,
    staffId,
    eventType: 'menu.item.photo_uploaded',
    eventData: {
      item_id: item.id,
      new_photo_path: keys.fullKey,
      new_thumb_path: keys.thumbKey,
      old_photo_path: item.photo_path,
      old_thumb_path: item.photo_thumb_path,
      // Filename is deliberately not logged — it is owner-supplied free text
      // that can carry personal information.
      file_size_bytes: buffer.length,
      actual_mime: validation.actualMime,
      width: validation.width,
      height: validation.height,
      cleaned_up: cleanup.deleted,
      kept_shared: cleanup.kept,
      via: input.via,
    },
  })

  invalidateConsumerPage(restaurant.slug)
  invalidateMenu(restaurant.id)

  return { ok: true, photo_path: keys.fullKey, photo_thumb_path: keys.thumbKey }
}
