import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cancelMollieSubscription, type SubscriptionCanceller } from '@/lib/dashboard/billing/billing'
import { revokeMollieToken } from '@/lib/mollie/oauth'
import { isE2EStubToken } from '@/lib/mollie/e2eStub'
import { sendBookingCancelledByRestaurantEmail } from '@/lib/consumer/notifications/dispatchDepositEmails'
import { invalidateConsumerPage } from '@/lib/consumer/cache'
import {
  decideLoginDeletion,
  deletionBlockers,
  MOLLIE_CONNECTION_CLEARED,
  OWNER_PERSONAL_FIELDS_CLEARED,
  type DeletionBlocker,
  type LoginCandidate,
} from './deletion'

/**
 * Owner self-service account deletion (LAUNCH-4 U2, Apple 5.1.1(v)).
 *
 * Order matters: the restaurant goes OFFLINE first (status 'cancelled' + deleted_at), so a later step
 * that fails — an external Mollie call, a login deletion — can never leave it half-live. Every step is
 * idempotent: an owner whose deletion stopped part-way can run it again and it continues.
 *
 * KEPT (Dutch 7-year fiscal retention + guest history): invoices/payments, platform_fees, subscriptions
 * row, bookings/orders/guests tied to the restaurant id, and the restaurant row's business identity
 * (invoices are rendered from it — no snapshot). Audit rows carry ids only.
 */

type Admin = SupabaseClient

export type StepName =
  | 'offline'
  | 'subscription'
  | 'mollie_connection'
  | 'bookings'
  | 'owner_data'
  | 'staff_and_logins'

export type StepResult = { step: StepName; ok: boolean; detail?: string }

export type DeletionDeps = {
  cancelSubscriptionAtMollie?: SubscriptionCanceller
  revokeToken?: (token: string) => Promise<void>
  sendCancellationEmail?: (bookingId: string) => Promise<void>
  deleteLogin?: (admin: Admin, userId: string) => Promise<{ error: { message: string } | null }>
}

async function audit(admin: Admin, restaurantId: string, eventType: string, data: Record<string, unknown>) {
  try {
    // actor_user_id deliberately left null: the actor's login is about to be deleted. Ids only.
    await admin.from('audit_logs').insert({ restaurant_id: restaurantId, event_type: eventType, event_data: data })
  } catch {
    // An audit failure never stops the deletion.
  }
}

/** Counts behind the three blocking conditions. */
export async function loadDeletionBlockers(admin: Admin, restaurantId: string): Promise<DeletionBlocker[]> {
  const nowIso = new Date().toISOString()
  const [{ data: depositBookings }, { count: openTabs }, { count: paidOpenOrders }] = await Promise.all([
    admin
      .from('bookings')
      .select('deposit_intent_id')
      .eq('restaurant_id', restaurantId)
      .in('status', ['pending', 'confirmed'])
      .gt('slot_time', nowIso)
      .not('deposit_intent_id', 'is', null),
    admin.from('tabs').select('id', { count: 'exact', head: true }).eq('restaurant_id', restaurantId).eq('status', 'open'),
    admin
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurantId)
      .eq('payment_status', 'paid')
      .not('status', 'in', '(completed,cancelled,refunded)'),
  ])

  const intentIds = (depositBookings ?? []).map((b) => b.deposit_intent_id as string)
  let upcomingPaidDepositBookings = 0
  if (intentIds.length > 0) {
    const { count } = await admin
      .from('payment_intents')
      .select('id', { count: 'exact', head: true })
      .in('id', intentIds)
      .in('status', ['paid', 'partially_refunded'])
    upcomingPaidDepositBookings = count ?? 0
  }

  return deletionBlockers({
    upcomingPaidDepositBookings,
    openTabs: openTabs ?? 0,
    paidOpenOrders: paidOpenOrders ?? 0,
  })
}

export async function deleteRestaurantAccount(args: {
  admin: Admin
  restaurantId: string
  ownerUserId: string
  deps?: DeletionDeps
}): Promise<{ ok: boolean; steps: StepResult[] }> {
  const { admin, restaurantId, ownerUserId } = args
  const deps = args.deps ?? {}
  const cancelAtMollie = deps.cancelSubscriptionAtMollie ?? cancelMollieSubscription
  const revoke = deps.revokeToken ?? ((t: string) => revokeMollieToken(t, 'refresh_token'))
  const sendEmail = deps.sendCancellationEmail ?? sendBookingCancelledByRestaurantEmail
  const deleteLogin =
    deps.deleteLogin ?? (async (a: Admin, uid: string) => a.auth.admin.deleteUser(uid))

  const steps: StepResult[] = []
  const record = (step: StepName, ok: boolean, detail?: string) => steps.push({ step, ok, ...(detail ? { detail } : {}) })

  const { data: r } = await admin
    .from('restaurants')
    .select('id, slug, user_id, deleted_at, mollie_access_token, mollie_refresh_token')
    .eq('id', restaurantId)
    .maybeSingle()
  if (!r) return { ok: false, steps: [{ step: 'offline', ok: false, detail: 'restaurant_not_found' }] }

  await audit(admin, restaurantId, 'account.deletion_requested', { restaurant_id: restaurantId, user_id: ownerUserId })

  // d (first). Offline + soft-deleted. Public pages require status 'live' (RLS + resolver), so the
  // restaurant 404s from here on; admin lists it flagged deleted.
  {
    const { error } = await admin
      .from('restaurants')
      .update({ status: 'cancelled', deleted_at: (r.deleted_at as string | null) ?? new Date().toISOString() })
      .eq('id', restaurantId)
    if (error) {
      record('offline', false, error.code ?? 'update_failed')
      await audit(admin, restaurantId, 'account.deletion_failed', { restaurant_id: restaurantId, step: 'offline' })
      return { ok: false, steps } // nothing else runs while the restaurant could still be live
    }
    record('offline', true)
    try {
      invalidateConsumerPage(r.slug as string)
    } catch {
      // cache purge is best effort
    }
  }

  // a. Mollie subscription → cancelled, reason account_deleted. Marked only once Mollie confirms; a
  //    failure is recorded so it can be finished by hand (the restaurant is already offline).
  {
    const { data: sub } = await admin
      .from('subscriptions')
      .select('id, cancelled_at, mollie_customer_id, mollie_subscription_id')
      .eq('restaurant_id', restaurantId)
      .maybeSingle()
    if (!sub) record('subscription', true, 'none')
    else if (sub.cancelled_at) record('subscription', true, 'already_cancelled')
    else {
      let mollieOk = true
      if (sub.mollie_customer_id && sub.mollie_subscription_id) {
        try {
          await cancelAtMollie(sub.mollie_customer_id as string, sub.mollie_subscription_id as string)
        } catch (err) {
          mollieOk = false
          console.error('[account/delete] mollie subscription cancel failed', err instanceof Error ? err.message : 'unknown')
        }
      }
      if (!mollieOk) record('subscription', false, 'mollie_cancel_failed')
      else {
        const { error } = await admin
          .from('subscriptions')
          .update({ cancelled_at: new Date().toISOString(), cancellation_reason: 'account_deleted', status: 'cancelled' })
          .eq('id', sub.id)
        record('subscription', !error, error ? 'db_update_failed' : 'cancelled')
      }
    }
  }

  // b. Mollie OAuth: revoke at Mollie (best effort), then clear every connection field together.
  {
    let detail = 'cleared'
    const refresh = r.mollie_refresh_token as string | null
    if (refresh && !isE2EStubToken(r.mollie_access_token as string | null)) {
      try {
        await revoke(refresh)
        detail = 'revoked_and_cleared'
      } catch (err) {
        detail = 'revoke_failed_cleared'
        console.error('[account/delete] mollie revoke failed', err instanceof Error ? err.message : 'unknown')
      }
    }
    const { error } = await admin.from('restaurants').update(MOLLIE_CONNECTION_CLEARED).eq('id', restaurantId)
    record('mollie_connection', !error, error ? 'clear_failed' : detail)
  }

  // c. Upcoming bookings without a PAID deposit (paid ones block deletion up front) → cancelled, and the
  //    guest gets the normal cancellation email.
  {
    const { data: upcoming } = await admin
      .from('bookings')
      .select('id, deposit_intent_id')
      .eq('restaurant_id', restaurantId)
      .in('status', ['pending', 'confirmed'])
      .gt('slot_time', new Date().toISOString())
    let ids = (upcoming ?? []).map((b) => b.id as string)
    const withIntent = (upcoming ?? []).filter((b) => b.deposit_intent_id).map((b) => b.deposit_intent_id as string)
    if (withIntent.length > 0) {
      const { data: paid } = await admin
        .from('payment_intents')
        .select('id')
        .in('id', withIntent)
        .in('status', ['paid', 'partially_refunded'])
      const paidIntents = new Set((paid ?? []).map((p) => p.id as string))
      const paidBookings = new Set(
        (upcoming ?? []).filter((b) => b.deposit_intent_id && paidIntents.has(b.deposit_intent_id as string)).map((b) => b.id as string),
      )
      ids = ids.filter((id) => !paidBookings.has(id))
    }
    if (ids.length === 0) record('bookings', true, 'none')
    else {
      const { data: cancelled, error } = await admin
        .from('bookings')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancelled_by: 'restaurant',
          cancellation_reason: 'account_deleted',
        })
        .in('id', ids)
        .in('status', ['pending', 'confirmed'])
        .select('id')
      if (error) record('bookings', false, 'cancel_failed')
      else {
        let emailFailures = 0
        for (const b of cancelled ?? []) {
          try {
            await sendEmail(b.id as string)
          } catch {
            emailFailures += 1
          }
        }
        record('bookings', true, `cancelled:${(cancelled ?? []).length}${emailFailures ? `,email_failures:${emailFailures}` : ''}`)
      }
    }
  }

  // Owner personal data on the restaurant row (business identity is kept for invoices).
  {
    const { error } = await admin.from('restaurants').update(OWNER_PERSONAL_FIELDS_CLEARED).eq('id', restaurantId)
    record('owner_data', !error, error ? 'clear_failed' : 'cleared')
  }

  // e. Staff memberships out; delete the owner's login and every staff login that belongs to no other
  //    restaurant (platform admins are never deleted here).
  {
    const [{ data: staffRows }, { data: legacyStaff }] = await Promise.all([
      admin.from('restaurant_staff').select('user_id').eq('restaurant_id', restaurantId),
      admin.from('staff_members').select('user_id').eq('restaurant_id', restaurantId),
    ])
    const userIds = Array.from(
      new Set(
        [ownerUserId, r.user_id as string | null, ...(staffRows ?? []).map((s) => s.user_id), ...(legacyStaff ?? []).map((s) => s.user_id)]
          .filter((u): u is string => typeof u === 'string' && u.length > 0),
      ),
    )

    const candidates: LoginCandidate[] = []
    for (const userId of userIds) {
      const [{ data: other }, { data: adminRow }] = await Promise.all([
        admin
          .from('restaurant_staff')
          .select('restaurant_id, restaurants!inner(deleted_at)')
          .eq('user_id', userId)
          .neq('restaurant_id', restaurantId)
          .is('deactivated_at', null)
          .is('restaurants.deleted_at', null),
        admin.from('platform_admins').select('user_id').eq('user_id', userId).maybeSingle(),
      ])
      candidates.push({ userId, otherRestaurantMemberships: (other ?? []).length, isPlatformAdmin: !!adminRow })
    }
    const decisions = decideLoginDeletion(candidates)

    const failures: string[] = []
    const del1 = await admin.from('staff_invites').delete().eq('restaurant_id', restaurantId)
    if (del1.error) failures.push('invites')
    const del2 = await admin.from('restaurant_staff').delete().eq('restaurant_id', restaurantId)
    if (del2.error) failures.push('memberships')
    const del3 = await admin.from('staff_members').delete().eq('restaurant_id', restaurantId)
    if (del3.error) failures.push('legacy_staff')

    let deleted = 0
    for (const d of decisions.filter((x) => x.delete)) {
      const { error } = await deleteLogin(admin, d.userId)
      if (error) failures.push('login')
      else deleted += 1
    }
    const kept = decisions.filter((x) => !x.delete).length
    record('staff_and_logins', failures.length === 0, `${failures.length ? `failed:${Array.from(new Set(failures)).join('+')},` : ''}logins_deleted:${deleted},logins_kept:${kept}`)
  }

  const ok = steps.every((s) => s.ok)
  await audit(admin, restaurantId, ok ? 'account.deleted' : 'account.deletion_incomplete', {
    restaurant_id: restaurantId,
    steps: steps.map((s) => ({ step: s.step, ok: s.ok, detail: s.detail ?? null })),
  })
  return { ok, steps }
}
