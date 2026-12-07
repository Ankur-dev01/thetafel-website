// app/api/dashboard/orders/history/route.ts
//
// GET /api/dashboard/orders/history?date=YYYY-MM-DD → 200 OrderHistoryPayload | 400 | 401 | 403
//
// Every order of one restaurant day (Amsterdam calendar), newest first, with
// its item lines. `date` defaults to today. Read-only, RLS-scoped (session
// client); role check order.read, same as the live Orders list.

import { NextResponse, type NextRequest } from 'next/server'
import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed'
import { selectActingRestaurant } from '@/lib/dashboard/staff/actingRestaurant'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { getOrderHistory } from '@/lib/dashboard/queries/orders'
import { orderHistoryForRole } from '@/lib/dashboard/orderRoleView'
import { parseHistoryDateParam } from '@/lib/dashboard/date/historyDate'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function GET(req: NextRequest) {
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

  const date = parseHistoryDateParam(req.nextUrl.searchParams.get('date'))
  if (!date) {
    return NextResponse.json({ error: 'invalid_date' }, { status: 400, headers: NO_STORE })
  }

  const payload = orderHistoryForRole(await getOrderHistory(restaurant.id, date), readGuard.staff.role)
  return NextResponse.json(payload, { status: 200, headers: NO_STORE })
}
