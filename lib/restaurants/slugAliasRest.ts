// Slug alias lookup for proxy.ts. The proxy has no request-scoped cookies() and
// must stay light, so this talks to PostgREST directly with the service key
// (restaurant_slug_history has RLS with no policies: service role only).
// Cached 30 s including misses; any error counts as "no alias" (page then 404s as before).

const TTL_MS = 30_000
const cache = new Map<string, { value: string | null; at: number }>()

export async function lookupSlugAliasRest(slug: string): Promise<string | null> {
  // Test fixtures and anything that cannot be a slug never have history.
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) return null

  const now = Date.now()
  const hit = cache.get(slug)
  if (hit && now - hit.at < TTL_MS) return hit.value

  const url = process.env.NEXT_PUBLIC_SUPABASE_PROD_URL
  const key = process.env.SUPABASE_PROD_SERVICE_ROLE_KEY
  if (!url || !key) return null
  try {
    const res = await fetch(
      `${url}/rest/v1/restaurant_slug_history?select=restaurants(slug)&old_slug=eq.${encodeURIComponent(slug)}&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(1500), cache: 'no-store' },
    )
    if (!res.ok) return null
    const rows = (await res.json()) as { restaurants: { slug: string } | { slug: string }[] | null }[]
    const rel = rows[0]?.restaurants
    const current = Array.isArray(rel) ? rel[0]?.slug : rel?.slug
    const value = current && current !== slug ? current : null
    cache.set(slug, { value, at: now })
    return value
  } catch {
    return null
  }
}
