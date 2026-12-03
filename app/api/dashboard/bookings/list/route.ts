// app/api/dashboard/bookings/list/route.ts
//
// GET /api/dashboard/bookings/list
//     ?scope=upcoming|past        (default upcoming)
//     &status=pending|confirmed|attended|cancelled|no_show   (optional)
//     &q=<guest name, phone or email>                         (optional, ≥ 2 chars)
//     &offset=<n>                                             (default 0)
// → 200 { bookings: DayBooking[], next_offset: number | null } | 400 | 401 | 403
//
// The app's "Alle" (all bookings) view (APP-9): every day in one list, 50 rows
// per page. Same auth as GET /api/dashboard/bookings (session cookie or the
// app's Bearer token, both resolved by createSupabaseServerClient), same
// booking.read role check, and scoped to the caller's acting restaurant; the
// session client keeps RLS on as the second guard. Read-only, no rate limit
// (same as the day list). "Today" is the Europe/Amsterdam civil day.

import { assertDashboardWriteAllowed } from '@/lib/dashboard/guards/assertDashboardWriteAllowed'
import { selectActingRestaurant } from '@/lib/dashboard/staff/actingRestaurant'
import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import {
  BOOKINGS_LIST_STATUSES,
  getBookingsPage,
  normaliseBookingSearch,
  type BookingsListScope,
} from '@/lib/dashboard/queries/bookings'
import { amsterdamCivilDate } from '@/lib/dashboard/date/amsterdamDay'
import type { BookingStatus } from '@/lib/dashboard/bookings/types'

const NO_STORE = { 'Cache-Control': 'private, no-store' }
const MAX_OFFSET = 10_000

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

  const readGuard = await assertDashboardWriteAllowed(restaurant.id, 'booking.read', user)
  if (!readGuard.ok) {
    return NextResponse.json({ error: readGuard.reason }, { status: readGuard.httpStatus, headers: NO_STORE })
  }

  const params = req.nextUrl.searchParams

  const rawScope = params.get('scope') ?? 'upcoming'
  if (rawScope !== 'upcoming' && rawScope !== 'past') {
    return NextResponse.json({ error: 'invalid_scope' }, { status: 400, headers: NO_STORE })
  }
  const scope = rawScope as BookingsListScope

  const rawStatus = params.get('status')
  let status: BookingStatus | null = null
  if (rawStatus && rawStatus !== 'all') {
    if (!(BOOKINGS_LIST_STATUSES as readonly string[]).includes(rawStatus)) {
      return NextResponse.json({ error: 'invalid_status' }, { status: 400, headers: NO_STORE })
    }
    status = rawStatus as BookingStatus
  }

  const rawOffset = params.get('offset')
  const offset = rawOffset === null ? 0 : Number(rawOffset)
  if (!Number.isInteger(offset) || offset < 0 || offset > MAX_OFFSET) {
    return NextResponse.json({ error: 'invalid_offset' }, { status: 400, headers: NO_STORE })
  }

  const page = await getBookingsPage(restaurant.id, {
    scope,
    status,
    search: normaliseBookingSearch(params.get('q')),
    offset,
    todayCivilDate: amsterdamCivilDate(new Date()),
  })

  return NextResponse.json(page, { status: 200, headers: NO_STORE })
}
