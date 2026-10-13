// POST /api/admin/restaurants/[id]/{approve|reject|unpublish|republish|restore}
//
// Admin only (platform_admins + aal2, see lib/admin/auth.ts): everyone else gets a plain 404 JSON.
// Every successful action writes admin_audit_logs. The powers are exactly these four, nothing more.

import { NextResponse, type NextRequest } from 'next/server'
import { requirePlatformAdminApi } from '@/lib/admin/auth'
import { adminAudit } from '@/lib/admin/audit'
import { approveRestaurant, rejectRestaurant, republishRestaurant, restoreRestaurant, unpublishRestaurant } from '@/lib/admin/actions'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const HTTP_STATUS: Record<string, number> = {
  not_found: 404,
  invalid_state: 409,
  not_ready: 409,
  reason_required: 400,
  reason_too_long: 400,
  confirm_mismatch: 400,
  invalid_body: 400,
  deleted: 409,
  gdpr_erased: 409,
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; action: string }> }) {
  const gate = await requirePlatformAdminApi()
  if (!gate.ok) return gate.response
  const { ctx } = gate

  const { id, action } = await params
  if (!UUID.test(id) || !['approve', 'reject', 'unpublish', 'republish', 'restore'].includes(action)) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE })
  }

  let body: Record<string, unknown> = {}
  try {
    const parsed = await req.json()
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>
  } catch {
    // an empty body is fine for approve / republish
  }

  const admin = await createSupabaseServerClientAdmin()

  if (action === 'approve') {
    const r = await approveRestaurant(admin, id, ctx.userId)
    if (!r.ok) return fail(r)
    await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.approve', restaurantId: id, details: { from: r.from, old_slug: r.oldSlug, new_slug: r.slug, email: r.email } })
    return NextResponse.json({ ok: true, status: r.status, slug: r.slug, email: r.email }, { headers: NO_STORE })
  }

  if (action === 'restore') {
    const r = await restoreRestaurant(admin, id, body.confirm)
    if (!r.ok) return fail(r)
    await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.restore', restaurantId: id, details: { slug: r.slug, status: r.status, deleted_at: r.deletedAt } })
    return NextResponse.json({ ok: true, status: r.status }, { headers: NO_STORE })
  }

  if (action === 'reject') {
    const r = await rejectRestaurant(admin, id, ctx.userId, body.reason)
    if (!r.ok) return fail(r)
    const reason = String(body.reason).trim()
    await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.reject', restaurantId: id, details: { reason, email: r.email } })
    return NextResponse.json({ ok: true, status: r.status, email: r.email }, { headers: NO_STORE })
  }

  if (action === 'unpublish') {
    const r = await unpublishRestaurant(admin, id, body.confirm)
    if (!r.ok) return fail(r)
    await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.unpublish', restaurantId: id, details: { from: 'live', to: r.status, slug: r.slug } })
    return NextResponse.json({ ok: true, status: r.status }, { headers: NO_STORE })
  }

  const r = await republishRestaurant(admin, id)
  if (!r.ok) return fail(r)
  await adminAudit(admin, { adminUserId: ctx.userId, action: 'admin.republish', restaurantId: id, details: { from: 'suspended', to: 'live', slug: r.slug } })
  return NextResponse.json({ ok: true, status: r.status }, { headers: NO_STORE })
}

function fail(r: { ok: false; code: string; detail?: string }) {
  return NextResponse.json({ ok: false, code: r.code, detail: r.detail }, { status: HTTP_STATUS[r.code] ?? 500, headers: NO_STORE })
}
