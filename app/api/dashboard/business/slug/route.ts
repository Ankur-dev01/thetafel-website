// app/api/dashboard/business/slug/route.ts
//
// LAUNCH-2: the owner's readable restaurant link.
//   GET  ?slug=<candidate>  → live check for the form: shape problem, availability, cooldown.
//   POST { slug }           → change the slug (owner only, once per 30 days). The old
//                             slug goes into restaurant_slug_history and keeps redirecting.
// Owner-only through 'settings.business.edit' (same gate as the rest of Settings → Business).

import { NextResponse, type NextRequest } from 'next/server'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { resolveMenuMutationContext } from '@/lib/dashboard/menu/resolveMenuMutationContext'
import { resolveFeatureContext } from '@/lib/dashboard/guests/guard'
import { slugProblem } from '@/lib/restaurants/slug'
import {
  changeRestaurantSlug,
  ownerSlugCooldownEnds,
  slugIsAvailable,
} from '@/lib/restaurants/assignSlug'
import { invalidateSlugPages } from '@/lib/restaurants/slugServer'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

export async function GET(req: NextRequest) {
  const resolved = await resolveFeatureContext('settings.business.edit', 'starter', { write: false })
  if (!resolved.ok) return resolved.response
  const restaurantId = resolved.ctx.restaurantId

  const slug = (req.nextUrl.searchParams.get('slug') ?? '').trim().toLowerCase()
  const admin = await createSupabaseServerClientAdmin()
  const cooldownEnds = await ownerSlugCooldownEnds(admin, restaurantId)

  const problem = slug ? slugProblem(slug) : null
  const available = slug && !problem ? await slugIsAvailable(admin, slug, restaurantId) : null
  return NextResponse.json(
    {
      ok: true,
      slug,
      problem,
      available,
      cooldown_ends_at: cooldownEnds ? cooldownEnds.toISOString() : null,
    },
    { headers: NO_STORE },
  )
}

export async function POST(req: NextRequest) {
  const resolved = await resolveMenuMutationContext('settings.business.edit')
  if (!resolved.ok) return resolved.response
  const { restaurant, staff } = resolved.ctx

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, code: 'invalid_body' }, { status: 400, headers: NO_STORE })
  }
  const raw = (body as { slug?: unknown } | null)?.slug
  if (typeof raw !== 'string') {
    return NextResponse.json({ ok: false, code: 'invalid_body' }, { status: 400, headers: NO_STORE })
  }
  const slug = raw.trim().toLowerCase()

  const problem = slugProblem(slug)
  if (problem) {
    return NextResponse.json({ ok: false, code: problem }, { status: 400, headers: NO_STORE })
  }
  if (slug === restaurant.slug) {
    return NextResponse.json({ ok: false, code: 'unchanged' }, { status: 400, headers: NO_STORE })
  }

  const admin = await createSupabaseServerClientAdmin()
  const cooldownEnds = await ownerSlugCooldownEnds(admin, restaurant.id)
  if (cooldownEnds) {
    return NextResponse.json(
      { ok: false, code: 'cooldown', cooldown_ends_at: cooldownEnds.toISOString() },
      { status: 429, headers: NO_STORE },
    )
  }

  const result = await changeRestaurantSlug(admin, {
    restaurantId: restaurant.id,
    newSlug: slug,
    source: 'owner',
    staffId: staff.id,
    onChanged: invalidateSlugPages,
  })
  if (!result.ok) {
    const status = result.reason === 'taken' ? 409 : result.reason === 'db_error' || result.reason === 'not_found' ? 500 : 400
    return NextResponse.json({ ok: false, code: result.reason }, { status, headers: NO_STORE })
  }
  return NextResponse.json({ ok: true, slug: result.newSlug, old_slug: result.oldSlug }, { headers: NO_STORE })
}
