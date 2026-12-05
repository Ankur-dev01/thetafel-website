// app/api/v1/public/[slug]/widget/route.ts
//
// Called by the website widget (public/widget.js) from the restaurant's own
// website, so every response allows any origin (CORS *).
//
// GET  → which journeys the widget offers: { ok, name, reservations, takeaway }.
//        Public data only, cached at the edge for 5 minutes.
// POST → "the widget is installed here" beacon, body {"host":"www.restaurant.nl"}
//        sent as text/plain (no preflight). Stores the host and time on the
//        restaurant (throttled) for the dashboard's Share page. Always 204, so
//        the beacon can never tell a caller anything.

import { NextResponse, type NextRequest } from 'next/server'
import { checkConsumerRateLimit, getCallerIp } from '@/lib/consumer/rateLimit'
import { resolveRestaurantBySlug } from '@/lib/consumer/resolveRestaurant'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { isRecordableWidgetHost, normalizeWidgetHost } from '@/lib/embed/widgetHost'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Max-Age': '86400',
}

/** A repeat beacon from the same host within this window changes nothing. */
const THROTTLE_MS = 10 * 60 * 1000

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const restaurant = await resolveRestaurantBySlug(slug)
  if (!restaurant) {
    return NextResponse.json(
      { ok: false, error: 'restaurant_not_found' },
      { status: 404, headers: { ...CORS_HEADERS, 'Cache-Control': 'public, s-maxage=60' } },
    )
  }
  return NextResponse.json(
    {
      ok: true,
      slug: restaurant.slug,
      name: restaurant.display_name ?? restaurant.legal_name ?? restaurant.slug,
      reservations: restaurant.service_reservations_enabled,
      takeaway: restaurant.service_takeaway_enabled,
    },
    {
      headers: {
        ...CORS_HEADERS,
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      },
    },
  )
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const done = () => new NextResponse(null, { status: 204, headers: CORS_HEADERS })
  const { slug } = await ctx.params

  const rl = await checkConsumerRateLimit('menu_view', getCallerIp(req))
  if (!rl.allowed) return done()

  let host: string | null = null
  try {
    const text = await req.text()
    if (text.length > 1000) return done()
    const body = JSON.parse(text) as { host?: unknown }
    host = typeof body.host === 'string' ? normalizeWidgetHost(body.host) : null
  } catch {
    return done()
  }
  if (!host || !isRecordableWidgetHost(host)) return done()

  const restaurant = await resolveRestaurantBySlug(slug)
  if (!restaurant) return done()

  try {
    const admin = await createSupabaseServerClientAdmin()
    const cutoff = new Date(Date.now() - THROTTLE_MS).toISOString()
    const { error } = await admin
      .from('restaurants')
      .update({ widget_last_seen_at: new Date().toISOString(), widget_last_seen_host: host })
      .eq('id', restaurant.id)
      // host is validated to [a-z0-9.-] above, so it is safe inside this filter.
      .or(`widget_last_seen_at.is.null,widget_last_seen_at.lt.${cutoff},widget_last_seen_host.neq.${host}`)
    if (error) console.error('[widget beacon] update failed', error.message)
  } catch (err) {
    console.error('[widget beacon] failed', err)
  }
  return done()
}
