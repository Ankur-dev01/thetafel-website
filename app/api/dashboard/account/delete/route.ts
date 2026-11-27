// POST /api/dashboard/account/delete
// Body: { confirmName: string, password: string }
// Owner-only self-service deletion of the whole restaurant account (LAUNCH-4 U2, Apple 5.1.1(v)).
// The owner retypes the restaurant name and re-enters their password (verified server-side against the
// session user's own email). Blocked while there is an upcoming paid-deposit booking, an open tab or a
// paid order that is not completed/refunded. Idempotent: an owner whose deletion stopped part-way (the
// restaurant is already offline) can call it again and it continues.

import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createSupabaseServerClient, createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { dashboardAccountSecurityRateLimit } from '@/lib/dashboard/rateLimit'
import { findActingRestaurantId } from '@/lib/dashboard/staff/actingRestaurant'
import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed'
import { PASSWORD_MAX } from '@/lib/dashboard/account/accountValidation'
import { confirmationMatches } from '@/lib/account/deletion'
import { deleteRestaurantAccount, loadDeletionBlockers } from '@/lib/account/deleteRestaurantAccount'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const
const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: NO_STORE })

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return json({ ok: false, code: 'not_authenticated' }, 401)

  const rl = await dashboardAccountSecurityRateLimit(user.id)
  if (!rl.ok) return json({ ok: false, code: 'rate_limited' }, 429)

  let body: { confirmName?: unknown; password?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ ok: false, code: 'invalid_body' }, 400)
  }

  const admin = await createSupabaseServerClientAdmin()

  // Which restaurant, and is the caller its owner?
  let restaurantId = await findActingRestaurantId(supabase, user.id)
  let resume = false
  if (restaurantId) {
    const guard = await assertDashboardWriteAllowed(restaurantId, 'account.delete', user)
    if (!guard.ok) return json({ ok: false, code: guard.reason }, guard.httpStatus)
  } else {
    // Resume: a deletion that already took the restaurant offline. Ownership = restaurants.user_id.
    const { data: deleted } = await admin
      .from('restaurants')
      .select('id')
      .eq('user_id', user.id)
      .not('deleted_at', 'is', null)
      .limit(1)
      .maybeSingle()
    if (!deleted) return json({ ok: false, code: 'restaurant_not_found' }, 404)
    restaurantId = deleted.id as string
    resume = true
  }

  const { data: restaurant } = await admin
    .from('restaurants')
    .select('id, name, display_name, legal_name')
    .eq('id', restaurantId)
    .maybeSingle()
  if (!restaurant) return json({ ok: false, code: 'restaurant_not_found' }, 404)

  const restaurantName = (restaurant.display_name || restaurant.legal_name || restaurant.name) as string
  if (!confirmationMatches(body.confirmName, restaurantName)) {
    return json({ ok: false, code: 'name_mismatch' }, 400)
  }

  const password = body.password
  if (typeof password !== 'string' || password.length === 0 || password.length > PASSWORD_MAX || !user.email) {
    return json({ ok: false, code: 'wrong_password' }, 400)
  }
  // Verify on a throwaway client: no cookies, the caller's real session is untouched.
  const verifier = createClient(process.env.NEXT_PUBLIC_SUPABASE_PROD_URL!, process.env.NEXT_PUBLIC_SUPABASE_PROD_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { error: verifyError } = await verifier.auth.signInWithPassword({ email: user.email, password })
  if (verifyError) {
    return verifyError.status === 429
      ? json({ ok: false, code: 'rate_limited' }, 429)
      : json({ ok: false, code: 'wrong_password' }, 400)
  }

  if (!resume) {
    const blockers = await loadDeletionBlockers(admin, restaurantId)
    if (blockers.length > 0) return json({ ok: false, code: 'blocked', blockers }, 409)
  }

  const result = await deleteRestaurantAccount({ admin, restaurantId, ownerUserId: user.id })

  // g. Sign the owner out (their login may already be gone; this clears the session cookies either way).
  try {
    await supabase.auth.signOut()
  } catch {
    // cookies are cleared client-side too
  }

  if (!result.ok) {
    return json({ ok: false, code: 'incomplete', failedSteps: result.steps.filter((s) => !s.ok).map((s) => s.step) }, 500)
  }
  return json({ ok: true }, 200)
}
