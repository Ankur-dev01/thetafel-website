// GET /api/dashboard/me
//
// What the signed-in staff member (cookie or Bearer) may see and do — the one
// call the mobile app makes after login. All `can` flags / tabs / settings rows
// come from lib/dashboard/mobile/capabilities.ts, which derives them from the
// central permission map (permissions.ts) and the restaurant's plan; this route
// adds identity, restaurant state (pause, billing) and public constants.
//
// Auth: same preamble as every dashboard read (resolveFeatureContext →
// getUser → active restaurant_staff membership → can(role, 'account.self_edit'),
// which every active role holds). No rate-limit spend: it is a polled read.

import { NextResponse } from 'next/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { computeCapabilities } from '@/lib/dashboard/mobile/capabilities'
import { publicOrigin } from '@/lib/url/publicOrigin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Same support contact the website's business page shows (messages: supportEmail). No phone exists today. */
const SUPPORT_EMAIL = 'hello@thetafel.nl'
const SUPPORT_PHONE: string | null = null

export async function GET() {
  const resolved = await resolveFeatureContext('account.self_edit', 'starter', { write: false })
  if (!resolved.ok) return resolved.response
  const { user, restaurantId, staff, tier } = resolved.ctx

  const supabase = await createSupabaseServerClient()
  const admin = await createSupabaseServerClientAdmin()
  const [{ data: restaurant }, { data: sub }] = await Promise.all([
    supabase
      .from('restaurants')
      .select('id, slug, display_name, legal_name, paused_at, pause_reason')
      .eq('id', restaurantId)
      .maybeSingle(),
    // subscriptions RLS is owner-only → service-role read, scoped to this restaurant.
    admin
      .from('subscriptions')
      .select('status')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<{ status: string }>(),
  ])
  if (!restaurant) {
    return NextResponse.json({ ok: false, code: 'restaurant_not_found' }, { status: 404, headers: NO_STORE })
  }

  const caps = computeCapabilities(staff.role, tier)

  return NextResponse.json(
    {
      user: {
        id: user.id,
        email: user.email ?? null,
        full_name: staff.display_name,
        language: staff.language === 'en' ? 'en' : 'nl',
      },
      restaurant: {
        id: restaurant.id,
        slug: restaurant.slug,
        name: restaurant.display_name ?? restaurant.legal_name ?? restaurant.slug,
        tier,
        paused: restaurant.paused_at !== null,
        // Stored values: manual | billing_suspended | subscription_cancelled (null when not paused).
        pause_reason: restaurant.paused_at !== null ? (restaurant.pause_reason ?? 'manual') : null,
        // trialing | active | past_due | suspended | cancelled | none
        billing_status: sub?.status ?? 'none',
        public_origin: publicOrigin(),
        support_email: SUPPORT_EMAIL,
        support_phone: SUPPORT_PHONE,
      },
      role: caps.role,
      kitchen_mode: caps.kitchen_mode,
      tabs: caps.tabs,
      settings_rows: caps.settings_rows,
      can: caps.can,
      locked_by_tier: caps.locked_by_tier,
    },
    { headers: NO_STORE },
  )
}
