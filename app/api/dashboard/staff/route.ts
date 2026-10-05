// GET /api/dashboard/staff
//
// Team list for the mobile Team screen: active + deactivated members and the
// open (not accepted / revoked) invites — the same data and the same role-policy
// flags the website's /dashboard/settings/staff page builds server-side.
// Permission: settings.staff.invite (owner / manager). Writes keep using the
// existing staff/invite, staff/invite/revoke and staff/member routes.

import { NextResponse } from 'next/server'
import { resolveFeatureContext, NO_STORE } from '@/lib/dashboard/guests/guard'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import {
  assignableRolesFor,
  canRevokeInvite,
  canToggleActive,
  invitableRolesFor,
} from '@/lib/dashboard/staff/rolePolicy'
import { inviteStatus } from '@/lib/dashboard/staff/invites'
import type { StaffRole } from '@/lib/dashboard/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const resolved = await resolveFeatureContext('settings.staff.invite', 'starter', { write: false })
  if (!resolved.ok) return resolved.response
  const { restaurantId, staff } = resolved.ctx
  const actorRole = staff.role

  const admin = await createSupabaseServerClientAdmin()
  const [{ data: staffRows }, { data: inviteRows }] = await Promise.all([
    admin
      .from('restaurant_staff')
      .select('id, user_id, role, display_name, deactivated_at, last_active_at, created_at')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: true }),
    admin
      .from('staff_invites')
      .select('id, email_lower, role, expires_at, accepted_at, revoked_at')
      .eq('restaurant_id', restaurantId)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .order('created_at', { ascending: false }),
  ])

  const userIds = (staffRows ?? []).map((s) => s.user_id as string)
  const { data: profiles } = userIds.length
    ? await admin.from('profiles').select('id, email').in('id', userIds)
    : { data: [] as { id: string; email: string }[] }
  const emailByUser = new Map((profiles ?? []).map((p) => [p.id as string, p.email as string]))

  const members = (staffRows ?? []).map((s) => {
    const target = { role: s.role as StaffRole, isSelf: s.id === staff.id }
    return {
      id: s.id as string,
      name: s.display_name as string,
      email: emailByUser.get(s.user_id as string) ?? '',
      role: target.role,
      status: s.deactivated_at === null ? 'active' : 'deactivated',
      last_active_at: (s.last_active_at as string | null) ?? null,
      is_self: target.isSelf,
      assignable_roles: [...assignableRolesFor(actorRole, target)],
      can_toggle_active: canToggleActive(actorRole, target),
    }
  })

  const invites = (inviteRows ?? []).map((i) => ({
    id: i.id as string,
    email: i.email_lower as string,
    role: i.role as StaffRole,
    expires_at: i.expires_at as string,
    expired:
      inviteStatus({ expires_at: i.expires_at as string, accepted_at: null, revoked_at: null }) === 'expired',
    can_revoke: canRevokeInvite(actorRole, i.role as StaffRole),
  }))

  return NextResponse.json(
    { members, invites, invitable_roles: [...invitableRolesFor(actorRole)] },
    { headers: NO_STORE },
  )
}
