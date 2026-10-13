// lib/fees/sendFeeStatements.ts
//
// Monthly transaction-fee statement email to the owner. Called from the daily billing cron
// (lib/billing/runBillingLifecycle.ts) in the first days of a month, for the PREVIOUS month.
// No email when that month had no fees. Idempotent: one statement per restaurant per month
// (checked against the email.sent audit trail since the 1st), so a repeated cron run sends nothing.

import 'server-only'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { sendConsumerEmail } from '@/lib/consumer/email/send'
import { resolveRestaurantRecipient } from '@/lib/notifications/restaurant/resolveRecipient'
import { renderFeeStatement } from '@/lib/notifications/restaurant/templates/feeStatement'
import { loadMonthFees } from './query'
import { addMonths, amsterdamMonthOf, monthRange } from './summary'
import { isStatementWindow } from './sendFeeStatements.window'
import { formatFeeEuros as formatEuros } from '@/lib/fees/format'

export const FEE_STATEMENT_TEMPLATE_KEY = 'restaurant.fee_statement'
const BASE_URL = 'https://thetafel.nl'

export async function sendMonthlyFeeStatements(now: Date): Promise<{ sent: number; errors: number }> {
  const out = { sent: 0, errors: 0 }
  if (!isStatementWindow(now)) return out

  const admin = await createSupabaseServerClientAdmin()
  const thisMonth = amsterdamMonthOf(now)
  const prevMonth = addMonths(thisMonth, -1)
  const prev = monthRange(prevMonth)
  const thisStartIso = monthRange(thisMonth).startIso

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = admin as any
  const [collected, credited] = await Promise.all([
    db.from('platform_fees').select('restaurant_id').gte('collected_at', prev.startIso).lt('collected_at', prev.endIso),
    db.from('platform_fees').select('restaurant_id').gte('reversed_at', prev.startIso).lt('reversed_at', prev.endIso),
  ])
  const restaurantIds = [
    ...new Set([...(collected.data ?? []), ...(credited.data ?? [])].map((r: { restaurant_id: string }) => r.restaurant_id)),
  ] as string[]

  for (const restaurantId of restaurantIds) {
    try {
      const { data: already } = await admin
        .from('consumer_audit_logs')
        .select('id')
        .eq('restaurant_id', restaurantId)
        .eq('event_type', 'email.sent')
        .eq('event_data->>templateKey', FEE_STATEMENT_TEMPLATE_KEY)
        .gte('created_at', thisStartIso)
        .limit(1)
      if ((already ?? []).length > 0) continue

      const { rows, totals } = await loadMonthFees(admin, restaurantId, prevMonth)
      if (rows.length === 0) continue // no fees that month: no email

      const r = await resolveRestaurantRecipient(restaurantId)
      if (!r || !r.email) continue
      const prefix = r.locale === 'en' ? '/en' : ''
      const monthLabel = new Intl.DateTimeFormat(r.locale === 'en' ? 'en-GB' : 'nl-NL', {
        timeZone: 'UTC',
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${prevMonth}-01T12:00:00Z`))
      const rendered = renderFeeStatement({
        locale: r.locale,
        restaurantName: r.restaurantName,
        monthLabel,
        collected: formatEuros(totals.collectedCents, r.locale),
        reversed: formatEuros(totals.reversedCents, r.locale),
        net: formatEuros(totals.netCents, r.locale),
        billingUrl: `${BASE_URL}${prefix}/dashboard/settings/billing?fees=${prevMonth}`,
      })
      const send = await sendConsumerEmail({
        to: r.email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        templateKey: FEE_STATEMENT_TEMPLATE_KEY,
        restaurantId,
        skipAdminBcc: true,
      })
      if (send.ok) out.sent += 1
      else out.errors += 1
    } catch (err) {
      out.errors += 1
      console.error('[fee-statements] restaurant failed', restaurantId, err instanceof Error ? err.message : err)
    }
  }
  return out
}
