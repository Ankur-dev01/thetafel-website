// Database-aware slug logic: collision-free picking, the old-slug history that
// keeps printed/sent links alive, go-live assignment and the owner's own change.
//
// Deliberately free of 'server-only' / next imports: it takes the service-role
// client as a parameter so the one-off backfill script (scripts/backfill-readable-slugs.ts)
// can reuse exactly the code the app runs. Cache invalidation is a callback.
//
// NOT a single DB transaction (PostgREST has no multi-statement transactions and
// this task may not add an RPC migration). The order is chosen so a failure can
// never break a link: (1) insert old slug into the history, (2) update the
// restaurant, (3) on failure of (2) delete the history row again.

import type { SupabaseClient } from '@supabase/supabase-js'
import {
  buildSlugBase,
  isDraftSlug,
  slugCandidate,
  slugProblem,
  SLUG_CHANGE_COOLDOWN_DAYS,
  type SlugProblem,
} from './slug'

export type SlugSource = 'go_live' | 'backfill' | 'owner'

const MAX_CANDIDATES = 40

/** Slugs (current or historical) that belong to a restaurant OTHER than `restaurantId`. */
async function takenSet(admin: SupabaseClient, candidates: string[], restaurantId: string | null): Promise<Set<string>> {
  const taken = new Set<string>()
  const { data: rows } = await admin.from('restaurants').select('id, slug').in('slug', candidates)
  for (const r of (rows ?? []) as { id: string; slug: string }[]) {
    if (r.id !== restaurantId) taken.add(r.slug)
  }
  const { data: hist } = await admin
    .from('restaurant_slug_history')
    .select('old_slug, restaurant_id')
    .in('old_slug', candidates)
  for (const h of (hist ?? []) as { old_slug: string; restaurant_id: string }[]) {
    if (h.restaurant_id !== restaurantId) taken.add(h.old_slug)
  }
  return taken
}

export async function slugIsAvailable(admin: SupabaseClient, slug: string, restaurantId: string | null): Promise<boolean> {
  return !(await takenSet(admin, [slug], restaurantId)).has(slug)
}

/** First free `base`, `base-2`, `base-3` … that is valid, unreserved and collides with no slug or history entry. */
export async function pickAvailableSlug(
  admin: SupabaseClient,
  base: string,
  restaurantId: string | null,
): Promise<string | null> {
  if (!base) return null
  const candidates: string[] = []
  for (let n = 1; n <= MAX_CANDIDATES; n++) candidates.push(slugCandidate(base, n))
  const taken = await takenSet(admin, candidates, restaurantId)
  for (const c of candidates) {
    if (!taken.has(c) && slugProblem(c) === null) return c
  }
  return null
}

export type ChangeSlugResult =
  | { ok: true; oldSlug: string; newSlug: string }
  | { ok: false; reason: 'not_found' | 'unchanged' | 'taken' | 'db_error' | SlugProblem }

/**
 * Move a restaurant to `newSlug`, remembering the old one in the history table.
 * Never touches `_e2e_test_restaurant`'s slug unless the caller really passes it.
 */
export async function changeRestaurantSlug(
  admin: SupabaseClient,
  args: {
    restaurantId: string
    newSlug: string
    source: SlugSource
    staffId?: string | null
    /** Called after a successful change, for cache invalidation (old and new slug). */
    onChanged?: (oldSlug: string, newSlug: string) => void
  },
): Promise<ChangeSlugResult> {
  const { restaurantId, newSlug, source } = args
  const problem = slugProblem(newSlug)
  if (problem) return { ok: false, reason: problem }

  const { data: row, error: readErr } = await admin
    .from('restaurants')
    .select('id, slug')
    .eq('id', restaurantId)
    .maybeSingle<{ id: string; slug: string }>()
  if (readErr) return { ok: false, reason: 'db_error' }
  if (!row) return { ok: false, reason: 'not_found' }
  const oldSlug = row.slug
  if (oldSlug === newSlug) return { ok: false, reason: 'unchanged' }

  if (!(await slugIsAvailable(admin, newSlug, restaurantId))) return { ok: false, reason: 'taken' }

  // (1) keep the old link alive first. ignoreDuplicates: renaming back and forth must not fail.
  const { error: histErr } = await admin
    .from('restaurant_slug_history')
    .upsert({ old_slug: oldSlug, restaurant_id: restaurantId }, { onConflict: 'old_slug', ignoreDuplicates: true })
  if (histErr) {
    console.error('[slug] history insert failed', { restaurantId, error: histErr.message })
    return { ok: false, reason: 'db_error' }
  }

  // (2) switch, guarded by the slug we read so a concurrent change cannot be overwritten.
  const { data: updated, error: updErr } = await admin
    .from('restaurants')
    .update({ slug: newSlug })
    .eq('id', restaurantId)
    .eq('slug', oldSlug)
    .select('id')
  if (updErr || !updated || updated.length === 0) {
    // (3) compensate: the restaurant still has oldSlug, so its history row would be wrong.
    await admin.from('restaurant_slug_history').delete().eq('old_slug', oldSlug).eq('restaurant_id', restaurantId)
    const unique = updErr && (updErr.code === '23505' || /duplicate key/i.test(updErr.message))
    if (!unique) console.error('[slug] update failed', { restaurantId, error: updErr?.message ?? 'no row updated' })
    return { ok: false, reason: unique ? 'taken' : 'db_error' }
  }

  // A history row that points at the slug we just took is now meaningless (and would
  // shadow the live slug): drop it. Only possible when renaming back to an own old slug.
  await admin.from('restaurant_slug_history').delete().eq('old_slug', newSlug).eq('restaurant_id', restaurantId)

  const { error: auditErr } = await admin.from('dashboard_audit_logs').insert({
    restaurant_id: restaurantId,
    staff_id: args.staffId ?? null,
    event_type: 'restaurant.slug_changed',
    event_data: { old_slug: oldSlug, new_slug: newSlug, source },
  })
  if (auditErr) console.error('[slug] audit insert failed', { restaurantId, error: auditErr.message })

  try {
    args.onChanged?.(oldSlug, newSlug)
  } catch (err) {
    console.error('[slug] onChanged callback failed', err)
  }
  return { ok: true, oldSlug, newSlug }
}

type RestaurantNameRow = {
  id: string
  slug: string
  status: string
  display_name: string | null
  legal_name: string | null
  name: string | null
  legal_address_city: string | null
}

const NAME_COLUMNS = 'id, slug, status, display_name, legal_name, name, legal_address_city'

/**
 * Go-live / backfill: give a live restaurant that still has a `draft-…` slug a
 * readable one (`display name` + city). Anything else is a no-op, so it is safe
 * to call repeatedly (dashboard load, cron sweep).
 */
export async function ensureReadableSlug(
  admin: SupabaseClient,
  restaurantId: string,
  opts: { source?: SlugSource; onChanged?: (oldSlug: string, newSlug: string) => void } = {},
): Promise<ChangeSlugResult | { ok: false; reason: 'skipped' }> {
  const { data: r } = await admin.from('restaurants').select(NAME_COLUMNS).eq('id', restaurantId).maybeSingle<RestaurantNameRow>()
  return ensureReadableSlugForRow(admin, r, opts)
}

async function ensureReadableSlugForRow(
  admin: SupabaseClient,
  r: RestaurantNameRow | null,
  opts: { source?: SlugSource; onChanged?: (oldSlug: string, newSlug: string) => void },
): Promise<ChangeSlugResult | { ok: false; reason: 'skipped' }> {
  if (!r || r.status !== 'live' || !isDraftSlug(r.slug)) return { ok: false, reason: 'skipped' }
  const base = buildSlugBase(r.display_name ?? r.legal_name ?? r.name, r.legal_address_city)
  const picked = await pickAvailableSlug(admin, base, r.id)
  if (!picked) return { ok: false, reason: 'skipped' }
  return changeRestaurantSlug(admin, {
    restaurantId: r.id,
    newSlug: picked,
    source: opts.source ?? 'go_live',
    onChanged: opts.onChanged,
  })
}

export type SweepEntry = { id: string; oldSlug: string; newSlug: string | null; result: string }

/** All live restaurants that still have a draft slug get a readable one. */
export async function sweepDraftSlugs(
  admin: SupabaseClient,
  opts: { source?: SlugSource; onChanged?: (oldSlug: string, newSlug: string) => void; dryRun?: boolean } = {},
): Promise<SweepEntry[]> {
  const { data } = await admin
    .from('restaurants')
    .select(NAME_COLUMNS)
    .eq('status', 'live')
    .like('slug', 'draft-%')
    .order('created_at', { ascending: true })
  const out: SweepEntry[] = []
  for (const r of (data ?? []) as RestaurantNameRow[]) {
    const oldSlug = r.slug
    if (opts.dryRun) {
      const base = buildSlugBase(r.display_name ?? r.legal_name ?? r.name, r.legal_address_city)
      out.push({ id: r.id, oldSlug, newSlug: await pickAvailableSlug(admin, base, r.id), result: 'dry_run' })
      continue
    }
    const res = await ensureReadableSlugForRow(admin, r, { source: opts.source ?? 'backfill', onChanged: opts.onChanged })
    out.push({ id: r.id, oldSlug, newSlug: res.ok ? res.newSlug : null, result: res.ok ? 'changed' : res.reason })
  }
  return out
}

/** When the owner may change the slug again (null = now). Only owner edits count, not go-live/backfill. */
export async function ownerSlugCooldownEnds(admin: SupabaseClient, restaurantId: string): Promise<Date | null> {
  const since = new Date(Date.now() - SLUG_CHANGE_COOLDOWN_DAYS * 86_400_000).toISOString()
  const { data } = await admin
    .from('dashboard_audit_logs')
    .select('created_at')
    .eq('restaurant_id', restaurantId)
    .eq('event_type', 'restaurant.slug_changed')
    .eq('event_data->>source', 'owner')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1)
  const last = (data ?? [])[0] as { created_at: string } | undefined
  if (!last) return null
  return new Date(new Date(last.created_at).getTime() + SLUG_CHANGE_COOLDOWN_DAYS * 86_400_000)
}

/** Current slug a historical slug now maps to, or null when it is not a known old slug. */
export async function lookupHistoricalSlug(admin: SupabaseClient, oldSlug: string): Promise<string | null> {
  const { data } = await admin
    .from('restaurant_slug_history')
    .select('restaurants(slug)')
    .eq('old_slug', oldSlug)
    .maybeSingle<{ restaurants: { slug: string } | { slug: string }[] | null }>()
  const rel = data?.restaurants
  const current = Array.isArray(rel) ? rel[0]?.slug : rel?.slug
  return current && current !== oldSlug ? current : null
}
