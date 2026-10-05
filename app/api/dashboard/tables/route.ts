// GET /api/dashboard/tables
//
// Narrow table list for the mobile Tables tab: names, zone, capacity and the
// open tab (if any). Permission: tab.read (owner / manager / service; kitchen
// gets 403). Deliberately returns NO QR tokens or QR image paths — those stay
// in GET settings/floor, which is owner/manager only.
//
// Reads with the service-role client because the zones/tables RLS policies are
// owner-scoped; every query is filtered by the restaurant resolved from the
// caller's active staff membership.

import { NextResponse } from 'next/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const resolved = await resolveFeatureContext('tab.read', 'starter', { write: false })
  if (!resolved.ok) return resolved.response
  const { restaurantId } = resolved.ctx

  const admin = await createSupabaseServerClientAdmin()
  const [{ data: zones }, { data: tables }, { data: openTabs }] = await Promise.all([
    admin.from('zones').select('id, name, display_order').eq('restaurant_id', restaurantId).is('deleted_at', null),
    admin
      .from('restaurant_tables')
      .select('id, zone_id, label, seats')
      .eq('restaurant_id', restaurantId)
      .is('deleted_at', null),
    admin.from('tabs').select('id, table_id').eq('restaurant_id', restaurantId).eq('status', 'open'),
  ])

  const zoneById = new Map((zones ?? []).map((z) => [z.id as string, z]))
  const tabByTable = new Map((openTabs ?? []).map((t) => [t.table_id as string, t.id as string]))

  const rows = (tables ?? [])
    .map((t) => ({
      id: t.id as string,
      name: (t.label as string | null) ?? '',
      zone_id: (t.zone_id as string | null) ?? null,
      zone_name: t.zone_id ? ((zoneById.get(t.zone_id as string)?.name as string | undefined) ?? null) : null,
      capacity: t.seats as number,
      open_tab_id: tabByTable.get(t.id as string) ?? null,
      _zoneOrder: t.zone_id ? ((zoneById.get(t.zone_id as string)?.display_order as number | undefined) ?? 0) : 0,
    }))
    .sort((a, b) => a._zoneOrder - b._zoneOrder || a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map(({ _zoneOrder, ...row }) => {
      void _zoneOrder
      return row
    })

  return NextResponse.json({ tables: rows }, { headers: NO_STORE })
}
