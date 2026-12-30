// POST /api/dashboard/qr/generate
// Gives every table that has no QR code yet its own link token. Onboarding can
// be finished without pressing "generate", and until now there was no way to
// make the codes afterwards. Existing tokens are never replaced, so printed
// codes keep working. Owner + manager (settings.qr.edit).

import { NextResponse } from 'next/server'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit'
import { makeQrToken } from '@/lib/qr/token'

export const runtime = 'nodejs'

export async function POST() {
  const resolved = await resolveFeatureContext('settings.qr.edit', 'starter', { write: true })
  if (!resolved.ok) return resolved.response
  const { restaurantId, staff } = resolved.ctx

  const admin = await createSupabaseServerClientAdmin()
  const { data: tables, error } = await admin
    .from('restaurant_tables')
    .select('id')
    .eq('restaurant_id', restaurantId)
    .is('deleted_at', null)
    .is('qr_token', null)
  if (error) {
    console.error('[dashboard/qr/generate] load failed', error)
    return NextResponse.json({ ok: false, code: 'db_error' }, { status: 500, headers: NO_STORE })
  }

  const results = await Promise.all(
    (tables ?? []).map((table) =>
      admin
        .from('restaurant_tables')
        .update({ qr_token: makeQrToken() })
        .eq('id', table.id)
        .eq('restaurant_id', restaurantId)
        // A second click or another tab must not replace a code just made.
        .is('qr_token', null)
        .select('id'),
    ),
  )
  const created = results.reduce((n, r) => n + (r.data?.length ?? 0), 0)
  const failed = results.filter((r) => r.error)

  if (created > 0) {
    const { error: stampError } = await admin
      .from('restaurants')
      .update({ qr_codes_generated_at: new Date().toISOString() })
      .eq('id', restaurantId)
    if (stampError) console.error('[dashboard/qr/generate] timestamp failed', stampError)
    await dashboardAudit({
      restaurantId,
      staffId: staff.id,
      eventType: 'settings.qr.edit',
      eventData: { codes_created: created },
    })
  }

  if (failed.length > 0) {
    console.error('[dashboard/qr/generate] update failed', failed[0].error)
    return NextResponse.json({ ok: false, code: 'db_error', created }, { status: 500, headers: NO_STORE })
  }
  return NextResponse.json({ ok: true, created }, { status: 200, headers: NO_STORE })
}
