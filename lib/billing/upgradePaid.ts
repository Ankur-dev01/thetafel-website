import 'server-only'

import type { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { createRecurringSubscription, fetchLatestValidMandate } from '@/lib/mollie/webhook'
import { buildRecurringDescription, formatMollieAmount } from '@/lib/pricing/subscription'
import { resolveRestaurantRecipient } from '@/lib/notifications/restaurant/resolveRecipient'
import { publicOrigin } from '@/lib/url/publicOrigin'
import { amsterdamCivilDate } from '@/lib/dashboard/date/amsterdamDay'
import { addOneMonth, type UpgradeMetadata } from './upgrade'

type AdminClient = Awaited<ReturnType<typeof createSupabaseServerClientAdmin>>

/**
 * The first month of a dashboard upgrade (Starter → Plus/Premium) was paid.
 * Called by the Mollie webhook BEFORE the payment row is marked paid, so a
 * throw here leaves the row pending and Mollie's retry runs this again.
 * Idempotent: a second run finds the row already on the new plan with a
 * Mollie subscription and does nothing.
 *
 *  1. find the mandate the payment created
 *  2. move the row to the new plan: active, no trial, period ends in a month
 *  3. create the Mollie subscription, first charge one month from today
 */
export async function applyPaidUpgrade(
  admin: AdminClient,
  payment: { id: string; restaurant_id: string; subscription_id: string | null; mollie_payment_id: string },
  meta: UpgradeMetadata,
): Promise<void> {
  if (!payment.subscription_id) throw new Error('upgrade_payment_without_subscription')
  if (meta.restaurant_id && meta.restaurant_id !== payment.restaurant_id) throw new Error('upgrade_restaurant_mismatch')

  const { data: sub } = await admin
    .from('subscriptions')
    .select('id, restaurant_id, tier, mollie_customer_id, mollie_mandate_id, mollie_subscription_id')
    .eq('id', payment.subscription_id)
    .maybeSingle()
  if (!sub) throw new Error('upgrade_subscription_not_found')
  if (sub.restaurant_id !== payment.restaurant_id) throw new Error('upgrade_restaurant_mismatch')
  if (sub.mollie_subscription_id) {
    // Already done (webhook retry), or a subscription exists that this payment must not duplicate.
    return
  }
  if (!sub.mollie_customer_id) throw new Error('upgrade_without_customer')

  const mandateId = await fetchLatestValidMandate(sub.mollie_customer_id as string)
  if (!mandateId) throw new Error('mandate_not_yet_available')

  const now = new Date()
  const firstCharge = addOneMonth(amsterdamCivilDate(now))
  const periodEndIso = new Date(`${firstCharge}T00:00:00Z`).toISOString()

  const { error: rowErr } = await admin
    .from('subscriptions')
    .update({
      tier: meta.tier,
      status: 'active',
      monthly_amount_cents: meta.monthly_cents,
      mollie_mandate_id: mandateId,
      trial_ends_at: now.toISOString(),
      current_period_end: periodEndIso,
      cancelled_at: null,
    })
    .eq('id', sub.id)
  if (rowErr) throw new Error(`upgrade_row_update_failed: ${rowErr.message}`)

  await admin.from('restaurants').update({ subscription_tier: meta.tier }).eq('id', payment.restaurant_id)

  // The owner sees this description on their bank statement.
  const owner = await resolveRestaurantRecipient(payment.restaurant_id)

  const mollieSubscriptionId = await createRecurringSubscription({
    customerId: sub.mollie_customer_id as string,
    mandateId,
    amountValue: formatMollieAmount(meta.monthly_cents),
    description: buildRecurringDescription({ locale: owner?.locale ?? 'nl', tier: meta.tier }),
    startDateIsoDate: firstCharge,
    webhookUrl: `${publicOrigin()}/api/mollie/webhook`,
  })
  await admin.from('subscriptions').update({ mollie_subscription_id: mollieSubscriptionId }).eq('id', sub.id)

  void admin
    .from('audit_logs')
    .insert({
      restaurant_id: payment.restaurant_id,
      event_type: 'subscription.dashboard_upgrade_paid',
      event_data: {
        from: sub.tier,
        to: meta.tier,
        monthly_cents: meta.monthly_cents,
        mollie_payment_id: payment.mollie_payment_id,
        mollie_subscription_id: mollieSubscriptionId,
        first_recurring_charge: firstCharge,
      },
    })
    .then(
      () => {},
      () => {},
    )
}
