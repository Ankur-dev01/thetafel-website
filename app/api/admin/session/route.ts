// GET /api/admin/session: who the admin API sees. Mostly a cheap probe of the admin gate
// (404 for strangers, 403 mfa_required without aal2, 200 for a verified platform admin).
import { NextResponse } from 'next/server'
import { requirePlatformAdminApi } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requirePlatformAdminApi()
  if (!gate.ok) return gate.response
  return NextResponse.json({ ok: true, email: gate.ctx.email }, { headers: { 'Cache-Control': 'no-store' } })
}
