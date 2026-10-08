// POST /api/admin/kill-switch  { flag: 'ordering_paused' | 'bookings_paused', enabled: boolean, confirm: 'PAUSE' | 'RESUME' }
//
// Admin only (platform_admins + aal2). Flips a platform-wide switch in platform_flags with
// updated_by = the admin's email and writes admin_audit_logs. Effect: see docs/RUNBOOK_KILL_SWITCH.md.

import { NextResponse, type NextRequest } from 'next/server'
import { requirePlatformAdminApi } from '@/lib/admin/auth'
import { adminAudit } from '@/lib/admin/audit'
import { readKillSwitches, setKillSwitch } from '@/lib/admin/actions'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

export async function GET() {
  const gate = await requirePlatformAdminApi()
  if (!gate.ok) return gate.response
  const admin = await createSupabaseServerClientAdmin()
  return NextResponse.json({ ok: true, flags: await readKillSwitches(admin) }, { headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const gate = await requirePlatformAdminApi()
  if (!gate.ok) return gate.response
  const { ctx } = gate

  let body: Record<string, unknown> = {}
  try {
    const parsed = await req.json()
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ ok: false, code: 'invalid_body' }, { status: 400, headers: NO_STORE })
  }

  const admin = await createSupabaseServerClientAdmin()
  const r = await setKillSwitch(admin, { flag: body.flag, enabled: body.enabled, confirm: body.confirm, adminEmail: ctx.email })
  if (!r.ok) {
    const status = r.code === 'db_error' ? 500 : 400
    return NextResponse.json({ ok: false, code: r.code, detail: r.detail }, { status, headers: NO_STORE })
  }
  await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.kill_switch', details: { flag: r.flag, enabled: r.enabled, previous: r.previous } })
  return NextResponse.json({ ok: true, flag: r.flag, enabled: r.enabled, flags: await readKillSwitches(admin) }, { headers: NO_STORE })
}
