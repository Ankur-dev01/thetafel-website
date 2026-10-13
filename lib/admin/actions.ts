// lib/admin/actions.ts
//
// The admin powers of this batch, and nothing else: approve, reject, unpublish, republish and the two
// platform kill switches. No impersonation, no editing of restaurant data, no refunds.
//
// Each action re-reads the restaurant, checks it is in the right state, and changes the status with a
// conditional update (`.eq('status', <state we read>)`) so two admins (or a double click) cannot both win.
// Callers (the /api/admin routes) have already passed requirePlatformAdminApi() and write the audit row.
//
// Status used for "unpublished": `suspended`. The restaurant_status enum has no `paused`; `suspended`
// is the existing non-public value: every public page, the booking widget, QR short link and public
// APIs only serve `live`, so they all 404, and the owner's dashboard redirects to /login while it lasts.

import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ensureReadableSlug } from '@/lib/restaurants/assignSlug'
import { invalidateSlugPages } from '@/lib/restaurants/slugServer'
import { invalidateConsumerPage } from '@/lib/consumer/cache'
import { invalidateOnboardingLayout } from '@/lib/onboarding/cache'
import { __resetPlatformFlagCache, type PlatformFlagKey } from '@/lib/platform/flags'
import { sendRestaurantGoLiveEmail } from '@/lib/notifications/restaurant/dispatchGoLive'
import { sendRestaurantRejectedEmail } from '@/lib/notifications/restaurant/dispatchRejected'

export type ActionFailure = { ok: false; code: string; detail?: string }

type RestaurantState = {
  id: string
  slug: string
  status: string
  current_onboarding_step: number | null
  submitted_at: string | null
  went_live_at: string | null
  deleted_at: string | null
}

const STATE_COLUMNS = 'id, slug, status, current_onboarding_step, submitted_at, went_live_at, deleted_at'

async function loadState(admin: SupabaseClient, id: string): Promise<RestaurantState | null> {
  // No deleted_at filter: the admin must be able to act on any restaurant it can see, soft-deleted ones included.
  const { data } = await admin.from('restaurants').select(STATE_COLUMNS).eq('id', id).maybeSingle<RestaurantState>()
  return data ?? null
}

/** Moves the status only if it still is `from`. Returns true when this call made the change. */
async function moveStatus(admin: SupabaseClient, id: string, from: string, patch: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await admin
    .from('restaurants')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', from)
    .select('id')
  if (error) {
    console.error('[admin-actions] status update failed', { id, error: error.message })
    return false
  }
  return (data ?? []).length === 1
}

/** From `onboarding`, approving needs every onboarding step done: step 14 reached and a signed contract. */
export async function approvalReadiness(
  admin: SupabaseClient,
  r: Pick<RestaurantState, 'id' | 'status' | 'current_onboarding_step'>,
): Promise<{ ready: boolean; reason: string | null }> {
  if (r.status === 'pending_review') return { ready: true, reason: null }
  if (r.status !== 'onboarding') return { ready: false, reason: `Cannot approve from status "${r.status}".` }
  if ((r.current_onboarding_step ?? 0) < 14) {
    return { ready: false, reason: `Onboarding is not complete (step ${r.current_onboarding_step ?? 0} of 14).` }
  }
  const { data: contract } = await admin
    .from('contracts')
    .select('signed_at')
    .eq('restaurant_id', r.id)
    .order('signed_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ signed_at: string | null }>()
  if (!contract?.signed_at) return { ready: false, reason: 'The contract is not signed yet.' }
  return { ready: true, reason: null }
}

// ── approve ──────────────────────────────────────────────────────────────────

export type ApproveResult =
  | { ok: true; status: 'live'; from: string; slug: string; oldSlug: string; email: 'sent' | 'failed' }
  | ActionFailure

export async function approveRestaurant(admin: SupabaseClient, id: string, adminUserId: string): Promise<ApproveResult> {
  const r = await loadState(admin, id)
  if (!r) return { ok: false, code: 'not_found' }
  const readiness = await approvalReadiness(admin, r)
  if (!readiness.ready) return { ok: false, code: 'not_ready', detail: readiness.reason ?? undefined }
  // A deleted restaurant is never approved by accident: it has to be restored first (restoreRestaurant).
  if (r.deleted_at) return { ok: false, code: 'deleted', detail: deletedMessage(r.deleted_at) }

  const now = new Date().toISOString()
  const moved = await moveStatus(admin, id, r.status, {
    status: 'live',
    went_live_at: r.went_live_at ?? now,
    submitted_at: r.submitted_at ?? now,
  })
  if (!moved) return { ok: false, code: 'invalid_state', detail: 'The status changed while you were looking at it. Reload and try again.' }

  // The review task is done.
  const { error: taskErr } = await admin
    .from('review_tasks')
    .update({ status: 'approved', approved_by: adminUserId, approved_at: now, updated_at: now })
    .eq('restaurant_id', id)
    .eq('status', 'pending')
  if (taskErr) console.error('[admin-actions] review_tasks update failed', { id, error: taskErr.message })

  // Readable slug (display name + city) for the live link; the old draft- link keeps redirecting.
  const slugResult = await ensureReadableSlug(admin, id, { source: 'go_live', onChanged: invalidateSlugPages })
  const fresh = await loadState(admin, id)
  const slug = fresh?.slug ?? r.slug

  invalidateConsumerPage(slug)
  invalidateOnboardingLayout()

  const email = await sendRestaurantGoLiveEmail(id)
  void slugResult
  return { ok: true, status: 'live', from: r.status, slug, oldSlug: r.slug, email: email.ok ? 'sent' : 'failed' }
}

// ── restore (soft-deleted restaurants) ───────────────────────────────────────

export const GDPR_RESTORE_MESSAGE = "Deleted at the owner's request (GDPR). Cannot be restored."

export function deletedMessage(deletedAt: string): string {
  const d = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(deletedAt))
  return `This restaurant was deleted on ${d}. Restore it first.`
}

/** Anonymised accounts carry this address (see anonymise_guest, migration 032). */
const ANONYMISED_EMAIL = /@deleted.thetafel.nl$/i

/**
 * Was this restaurant's owner erased through a GDPR deletion? The privacy tables only track guests
 * (guests.anonymised_at), so the signals are: the owner's auth account is gone, or the owner's login /
 * contact email is an anonymised address. Fail closed: if the owner cannot be found, treat as erased.
 */
export async function ownerErasedByGdpr(admin: SupabaseClient, restaurantId: string): Promise<boolean> {
  const { data: r } = await admin.from('restaurants').select('user_id, contact_email').eq('id', restaurantId).maybeSingle<{ user_id: string | null; contact_email: string | null }>()
  if (!r || !r.user_id) return true
  if (r.contact_email && ANONYMISED_EMAIL.test(r.contact_email)) return true
  const { data: profile } = await admin.from('profiles').select('email').eq('id', r.user_id).maybeSingle<{ email: string | null }>()
  if (profile?.email && ANONYMISED_EMAIL.test(profile.email)) return true
  try {
    const { data, error } = await admin.auth.admin.getUserById(r.user_id)
    if (error || !data?.user) return true
    if (data.user.email && ANONYMISED_EMAIL.test(data.user.email)) return true
  } catch {
    return true
  }
  return false
}

export type RestoreResult = { ok: true; status: string; slug: string; deletedAt: string } | ActionFailure

/** Clears deleted_at and keeps the current status. Typed slug required. Never for GDPR-erased owners. */
export async function restoreRestaurant(admin: SupabaseClient, id: string, confirm: unknown): Promise<RestoreResult> {
  const r = await loadState(admin, id)
  if (!r) return { ok: false, code: 'not_found' }
  if (!r.deleted_at) return { ok: false, code: 'invalid_state', detail: 'This restaurant is not deleted.' }
  if (await ownerErasedByGdpr(admin, id)) return { ok: false, code: 'gdpr_erased', detail: GDPR_RESTORE_MESSAGE }
  if (typeof confirm !== 'string' || confirm.trim() !== r.slug) return { ok: false, code: 'confirm_mismatch', detail: 'Type the restaurant slug to confirm.' }

  const { data, error } = await admin
    .from('restaurants')
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq('id', id)
    .not('deleted_at', 'is', null)
    .select('id')
  if (error || (data ?? []).length !== 1) return { ok: false, code: 'invalid_state', detail: 'It changed while you were looking at it. Reload and try again.' }
  invalidateConsumerPage(r.slug)
  return { ok: true, status: r.status, slug: r.slug, deletedAt: r.deleted_at }
}

// ── reject ───────────────────────────────────────────────────────────────────

export const REJECT_REASON_MAX = 500

export type RejectResult = { ok: true; status: 'onboarding'; email: 'sent' | 'failed' } | ActionFailure

export async function rejectRestaurant(admin: SupabaseClient, id: string, adminUserId: string, rawReason: unknown): Promise<RejectResult> {
  const reason = typeof rawReason === 'string' ? rawReason.trim() : ''
  if (!reason) return { ok: false, code: 'reason_required' }
  if (reason.length > REJECT_REASON_MAX) return { ok: false, code: 'reason_too_long' }

  const r = await loadState(admin, id)
  if (!r) return { ok: false, code: 'not_found' }
  if (r.status !== 'pending_review') return { ok: false, code: 'invalid_state', detail: `Only a restaurant in review can be sent back (it is "${r.status}").` }

  // Back to onboarding at the review step (14), so the owner lands where they can fix and resubmit.
  const moved = await moveStatus(admin, id, 'pending_review', { status: 'onboarding', current_onboarding_step: 14 })
  if (!moved) return { ok: false, code: 'invalid_state', detail: 'The status changed while you were looking at it. Reload and try again.' }

  const now = new Date().toISOString()
  const { error: taskErr } = await admin
    .from('review_tasks')
    .update({ status: 'needs_followup', notes: reason, updated_at: now })
    .eq('restaurant_id', id)
    .eq('status', 'pending')
  if (taskErr) console.error('[admin-actions] review_tasks update failed', { id, adminUserId, error: taskErr.message })

  invalidateOnboardingLayout()
  const email = await sendRestaurantRejectedEmail(id, reason)
  return { ok: true, status: 'onboarding', email: email.ok ? 'sent' : 'failed' }
}

// ── unpublish / republish ────────────────────────────────────────────────────

export const UNPUBLISHED_STATUS = 'suspended'

export type StatusResult = { ok: true; status: string; slug: string } | ActionFailure

/** `confirm` must be the restaurant's current slug, typed by the admin. No email is sent. */
export async function unpublishRestaurant(admin: SupabaseClient, id: string, confirm: unknown): Promise<StatusResult> {
  const r = await loadState(admin, id)
  if (!r) return { ok: false, code: 'not_found' }
  if (typeof confirm !== 'string' || confirm.trim() !== r.slug) return { ok: false, code: 'confirm_mismatch', detail: 'Type the restaurant slug to confirm.' }
  if (r.status !== 'live') return { ok: false, code: 'invalid_state', detail: `Only a live restaurant can be unpublished (it is "${r.status}").` }

  const moved = await moveStatus(admin, id, 'live', { status: UNPUBLISHED_STATUS })
  if (!moved) return { ok: false, code: 'invalid_state', detail: 'The status changed while you were looking at it. Reload and try again.' }
  invalidateConsumerPage(r.slug)
  return { ok: true, status: UNPUBLISHED_STATUS, slug: r.slug }
}

export async function republishRestaurant(admin: SupabaseClient, id: string): Promise<StatusResult> {
  const r = await loadState(admin, id)
  if (!r) return { ok: false, code: 'not_found' }
  if (r.status !== UNPUBLISHED_STATUS) return { ok: false, code: 'invalid_state', detail: `Only an unpublished restaurant can be republished (it is "${r.status}").` }

  const moved = await moveStatus(admin, id, UNPUBLISHED_STATUS, { status: 'live' })
  if (!moved) return { ok: false, code: 'invalid_state', detail: 'The status changed while you were looking at it. Reload and try again.' }
  invalidateConsumerPage(r.slug)
  return { ok: true, status: 'live', slug: r.slug }
}

// ── kill switches ────────────────────────────────────────────────────────────

export const KILL_SWITCH_FLAGS: readonly PlatformFlagKey[] = ['ordering_paused', 'bookings_paused']

export async function readKillSwitches(admin: SupabaseClient): Promise<Record<PlatformFlagKey, boolean>> {
  const { data } = await admin.from('platform_flags').select('key, enabled').in('key', [...KILL_SWITCH_FLAGS])
  const out: Record<PlatformFlagKey, boolean> = { ordering_paused: false, bookings_paused: false }
  for (const row of (data ?? []) as { key: PlatformFlagKey; enabled: boolean }[]) out[row.key] = row.enabled === true
  return out
}

export type KillSwitchResult = { ok: true; flag: PlatformFlagKey; enabled: boolean; previous: boolean } | ActionFailure

/** Typed confirmation: PAUSE to switch on, RESUME to switch off. `updated_by` = the admin's email. */
export async function setKillSwitch(
  admin: SupabaseClient,
  input: { flag: unknown; enabled: unknown; confirm: unknown; adminEmail: string | null },
): Promise<KillSwitchResult> {
  const flag = KILL_SWITCH_FLAGS.find((f) => f === input.flag)
  if (!flag || typeof input.enabled !== 'boolean') return { ok: false, code: 'invalid_body' }
  const expected = input.enabled ? 'PAUSE' : 'RESUME'
  if (typeof input.confirm !== 'string' || input.confirm.trim() !== expected) {
    return { ok: false, code: 'confirm_mismatch', detail: `Type ${expected} to confirm.` }
  }

  const previous = (await readKillSwitches(admin))[flag]
  const { error } = await admin
    .from('platform_flags')
    .update({ enabled: input.enabled, updated_by: input.adminEmail ?? 'admin', updated_at: new Date().toISOString() })
    .eq('key', flag)
  if (error) {
    console.error('[admin-actions] kill switch update failed', { flag, error: error.message })
    return { ok: false, code: 'db_error' }
  }
  __resetPlatformFlagCache() // this instance sees it at once; other instances within the 15 s cache window
  return { ok: true, flag, enabled: input.enabled, previous }
}
