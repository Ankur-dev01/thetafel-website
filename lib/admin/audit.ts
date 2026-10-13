// lib/admin/audit.ts
//
// Every admin view and every admin action is written to admin_audit_logs (migration 036).
// `details` must NEVER carry guest data: no guest email, phone or name. Search terms and filters
// are fine; they are what the admin typed.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

export type AdminAction =
  | 'admin.list'
  | 'admin.view_restaurant'
  | 'admin.view_audit'
  | 'admin.approve'
  | 'admin.reject'
  | 'admin.unpublish'
  | 'admin.republish'
  | 'admin.restore'
  | 'admin.kill_switch'

export async function adminAudit(
  admin: SupabaseClient,
  entry: { adminUserId: string; action: AdminAction; restaurantId?: string | null; details?: Record<string, unknown> },
): Promise<boolean> {
  try {
    const { error } = await admin.from('admin_audit_logs').insert({
      admin_user_id: entry.adminUserId,
      action: entry.action,
      restaurant_id: entry.restaurantId ?? null,
      details: entry.details ?? {},
    })
    if (error) {
      console.error('[admin-audit] insert failed', { action: entry.action, error: error.message })
      return false
    }
    return true
  } catch (err) {
    console.error('[admin-audit] unexpected error', err)
    return false
  }
}
