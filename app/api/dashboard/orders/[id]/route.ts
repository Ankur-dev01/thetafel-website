// app/api/dashboard/orders/[id]/route.ts
//
// GET /api/dashboard/orders/{id} → 200 OrderDetailPayload | 401 | 403 | 404
//
// One order with its item lines, for any day (used by the app to open a past
// order). Read-only, RLS-scoped (session client) and restaurant-scoped
// explicitly; role check order.read.

import { NextResponse } from 'next/server'
import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed'
import { selectActingRestaurant } from '@/lib/dashboard/staff/actingRestaurant'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getOrderById } from '@/lib/dashboard/queries/orders'
import { orderDetailForRole } from '@/lib/dashboard/orderRoleView'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: orderId } = await ctx.params

  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'not_authenticated' }, { status: 401, headers: NO_STORE })
  }

  const { data: restaurant } = await selectActingRestaurant(supabase, user.id, 'id')
  if (!restaurant) {
    return NextResponse.json({ error: 'not_staff' }, { status: 403, headers: NO_STORE })
  }

  const readGuard = await assertDashboardWriteAllowed(restaurant.id, 'order.read', user)
  if (!readGuard.ok) {
    return NextResponse.json({ error: readGuard.reason }, { status: readGuard.httpStatus, headers: NO_STORE })
  }

  if (!UUID_RE.test(orderId)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }

  const payload = orderDetailForRole(await getOrderById(restaurant.id, orderId), readGuard.staff.role)
  if (!payload) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }
  return NextResponse.json(payload, { status: 200, headers: NO_STORE })
}
