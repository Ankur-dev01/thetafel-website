import 'server-only'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { lookupHistoricalSlug } from './assignSlug'

// Old slug → current slug (restaurant_slug_history, migration 034). Pages are
// 308-redirected in proxy.ts; API routes and server lookups resolve the alias
// directly through this helper. Cached briefly, negatives too, so a normal
// request for a current slug never pays for more than one lookup per window.

const TTL_MS = 30_000
const cache = new Map<string, { value: string | null; at: number }>()

export async function resolveSlugAlias(slug: string): Promise<string | null> {
  if (!slug) return null
  const now = Date.now()
  const hit = cache.get(slug)
  if (hit && now - hit.at < TTL_MS) return hit.value
  try {
    const admin = await createSupabaseServerClientAdmin()
    const value = await lookupHistoricalSlug(admin, slug)
    cache.set(slug, { value, at: now })
    return value
  } catch (err) {
    console.error('[slugAlias] lookup failed', { error: err instanceof Error ? err.message : String(err) })
    return null // fail closed to "not an alias": the caller 404s, exactly as before this feature
  }
}

/** Run a slug lookup; when it finds nothing, retry once with the slug's current name. */
export async function withSlugAlias<T>(slug: string, run: (slug: string) => Promise<T | null>): Promise<T | null> {
  const direct = await run(slug)
  if (direct) return direct
  const current = await resolveSlugAlias(slug)
  return current ? run(current) : null
}

/** Test helper. */
export function __resetSlugAliasCache(): void {
  cache.clear()
}
