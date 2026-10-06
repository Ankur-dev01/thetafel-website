// lib/platform/flags.ts
//
// Platform-wide kill switches (migration 033, table public.platform_flags).
//   ordering_paused  → no NEW QR / takeaway orders on any restaurant
//   bookings_paused  → no NEW online bookings on any restaurant
// Existing orders/bookings, payments in progress, webhooks, refunds and the
// dashboard are never gated by these flags.
//
// Read path: service-role client, cached in memory for at most 15 s per server
// instance. FAIL OPEN: if the read fails (DB hiccup, missing table), the flag
// counts as "not paused" and the error is logged — a database problem must
// never switch off a whole restaurant's service by accident.

import 'server-only'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'

export type PlatformFlagKey = 'ordering_paused' | 'bookings_paused'

export const PLATFORM_FLAG_TTL_MS = 15_000

type CacheEntry = { value: boolean; at: number }
const cache = new Map<PlatformFlagKey, CacheEntry>()

export async function getPlatformFlag(key: PlatformFlagKey): Promise<boolean> {
  const now = Date.now()
  const hit = cache.get(key)
  if (hit && now - hit.at < PLATFORM_FLAG_TTL_MS) return hit.value

  try {
    const admin = await createSupabaseServerClientAdmin()
    const { data, error } = await admin
      .from('platform_flags')
      .select('enabled')
      .eq('key', key)
      .maybeSingle<{ enabled: boolean }>()
    if (error) throw error
    const value = data?.enabled === true
    cache.set(key, { value, at: now })
    return value
  } catch (err) {
    console.error('[platform/flags] read failed — treating as not paused', {
      key,
      error: err instanceof Error ? err.message : String(err),
    })
    // Fail open. Do not cache the failure, so recovery is picked up immediately.
    return false
  }
}

/** Test helper: drop the in-memory cache. */
export function __resetPlatformFlagCache(): void {
  cache.clear()
}
