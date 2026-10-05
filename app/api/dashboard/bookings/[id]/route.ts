// app/api/dashboard/bookings/[id]/route.ts
//
// GET /api/dashboard/bookings/{id} → the same BookingDetailPayload the website's
// booking panel renders (booking incl. `deposit`, guest summary, note, history,
// delivery timeline). Permission: booking.read (owner / manager / service).
// The booking must belong to the caller's restaurant, otherwise 404.

import { NextResponse, type NextRequest } from 'next/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { getBookingDetail } from '@/lib/dashboard/queries/bookings'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const resolved = await resolveFeatureContext('booking.read', 'starter', { write: false })
  if (!resolved.ok) return resolved.response
  const { restaurantId } = resolved.ctx

  const { id } = await ctx.params
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ ok: false, code: 'not_found' }, { status: 404, headers: NO_STORE })
  }

  const payload = await getBookingDetail(restaurantId, id)
  if (!payload) {
    return NextResponse.json({ ok: false, code: 'not_found' }, { status: 404, headers: NO_STORE })
  }
  return NextResponse.json(payload, { headers: NO_STORE })
}
