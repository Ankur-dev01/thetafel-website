// app/api/dashboard/tabs/[id]/route.ts
//
// GET /api/dashboard/tabs/{id} → 200 TabDetailPayload | 401 | 403 | 404
//
// One tab with its orders and their items, so the mobile tab screen can
// show what is on the bill (the list endpoint only carries totals and
// counts). Closed tabs are returned too: the app keeps showing the tab
// right after it was settled or written off.
//
// Session-authenticated, read-only, RLS-scoped. Same role check as the
// list: tab.read (service/kitchen/manager/owner per lib/dashboard/permissions.ts).

import { NextResponse } from 'next/server'

import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed'
import { getTabById } from '@/lib/dashboard/queries/tabs'
import { selectActingRestaurant } from '@/lib/dashboard/staff/actingRestaurant'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: tabId } = await ctx.params

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401, headers: NO_STORE })
  }

  if (!UUID_RE.test(tabId)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }

  const { data: restaurant } = await selectActingRestaurant(supabase, user.id, 'id')
  if (!restaurant) {
    return NextResponse.json({ error: 'not_staff' }, { status: 403, headers: NO_STORE })
  }

  const readGuard = await assertDashboardWriteAllowed(restaurant.id, 'tab.read', user)
  if (!readGuard.ok) {
    return NextResponse.json({ error: readGuard.reason }, { status: readGuard.httpStatus, headers: NO_STORE })
  }

  const payload = await getTabById(restaurant.id, tabId)
  if (!payload) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }

  return NextResponse.json(payload, { status: 200, headers: NO_STORE })
}
