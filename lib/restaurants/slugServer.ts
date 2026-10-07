import 'server-only'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { invalidateConsumerPage } from '@/lib/consumer/cache'
import { ensureReadableSlug, sweepDraftSlugs, type SweepEntry } from './assignSlug'

/** Both the old and the new link must render fresh after a slug change. */
export function invalidateSlugPages(oldSlug: string, newSlug: string): void {
  invalidateConsumerPage(oldSlug)
  invalidateConsumerPage(newSlug)
}

/**
 * Go-live hook: a live restaurant that still has a `draft-…` slug gets a readable
 * one. Never throws; a slug problem must never break the request that triggered it.
 * Nothing in the app flips status to 'live' (approval is a manual/SQL step), so this
 * runs from the dashboard context (first visit after approval) and the cron sweep.
 */
export async function ensureReadableSlugServer(restaurantId: string): Promise<void> {
  try {
    const admin = await createSupabaseServerClientAdmin()
    await ensureReadableSlug(admin, restaurantId, { source: 'go_live', onChanged: invalidateSlugPages })
  } catch (err) {
    console.error('[slug] go-live assignment failed', { restaurantId, error: err instanceof Error ? err.message : String(err) })
  }
}

export async function sweepDraftSlugsServer(): Promise<SweepEntry[]> {
  const admin = await createSupabaseServerClientAdmin()
  return sweepDraftSlugs(admin, { source: 'go_live', onChanged: invalidateSlugPages })
}
