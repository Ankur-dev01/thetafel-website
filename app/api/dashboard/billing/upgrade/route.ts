// POST /api/dashboard/billing/upgrade?locale=nl|en
// Body: { tier: 'plus' | 'premium' }
// Owner-only ('settings.billing.change_tier'). Upgrades only — see lib/billing/upgrade.ts.
//
//  - switch:   a Mollie subscription already runs → update its amount at Mollie
//              FIRST, then the row (lib/billing/tierChange.ts rule). Responds { ok, switched }.
//  - checkout: Starter / no plan → create a Mollie first payment for the first
//              month (sets up the mandate). The row only changes when the webhook
//              sees that payment paid. Responds { ok, checkoutUrl }.

import { NextResponse, type NextRequest } from 'next/server'
import { Locale, PaymentMethod, PaymentStatus, SequenceType } from '@mollie/api-client'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { resolveMenuMutationContext } from '@/lib/dashboard/menu/resolveMenuMutationContext'
import { dashboardAudit } from '@/lib/dashboard/audit/dashboardAudit'
import { getMolliePlatformClient } from '@/lib/mollie/client'
import {
  applyVat,
  formatMollieAmount,
  getMonthlyNetCents,
  VAT_RATE_BPS,
  type SubscriptionTier,
} from '@/lib/pricing/subscription'
import { assertTierWriteSynced, syncMollieForTierChange, type SubscriptionRowForTier } from '@/lib/billing/tierChange'
import { parseUpgradeTier, planUpgrade, type UpgradeMetadata } from '@/lib/billing/upgrade'
import { publicOrigin, redirectOrigin } from '@/lib/url/publicOrigin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' } as const

type SubRow = {
  id: string
  tier: SubscriptionTier
  status: string
  monthly_amount_cents: number
  trial_ends_at: string | null
  cancelled_at: string | null
  mollie_customer_id: string | null
  mollie_mandate_id: string | null
  mollie_subscription_id: string | null
}

const fail = (code: string, status: number) => NextResponse.json({ ok: false, code }, { status, headers: NO_STORE })

export async function POST(req: NextRequest) {
  const resolved = await resolveMenuMutationContext('settings.billing.change_tier')
  if (!resolved.ok) return resolved.response
  const { restaurant, staff } = resolved.ctx
  const locale: 'nl' | 'en' = req.nextUrl.searchParams.get('locale') === 'en' ? 'en' : 'nl'

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return fail('invalid_body', 400)
  }
  const tier = parseUpgradeTier((body as { tier?: unknown } | null)?.tier)
  if (!tier) return fail('invalid_tier', 400)

  const admin = await createSupabaseServerClientAdmin()
  const { data: sub } = await admin
    .from('subscriptions')
    .select('id, tier, status, monthly_amount_cents, trial_ends_at, cancelled_at, mollie_customer_id, mollie_mandate_id, mollie_subscription_id')
    .eq('restaurant_id', restaurant.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<SubRow>()

  const path = planUpgrade(sub ?? null, tier)
  if (path.kind === 'refused') return fail(path.code, 409)

  const monthlyGross = applyVat(getMonthlyNetCents(tier)).grossCents

  // ── Switch: Plus → Premium on a running Mollie subscription ───────────────
  if (path.kind === 'switch' && sub) {
    const trialing = sub.status === 'trialing' && !!sub.trial_ends_at && new Date(sub.trial_ends_at) > new Date()
    const next = {
      tier,
      monthlyAmountCents: monthlyGross,
      // In the trial the first charge stays the trial end; otherwise the next charge simply uses the new amount.
      startDate: trialing ? (sub.trial_ends_at as string).slice(0, 10) : null,
    }
    const row = sub as unknown as SubscriptionRowForTier
    const sync = await syncMollieForTierChange({ row, next, locale })
    if (!sync.ok) return fail('mollie_failed', 502)
    assertTierWriteSynced(row, next, true)

    const { error } = await admin
      .from('subscriptions')
      .update({ tier, monthly_amount_cents: monthlyGross, vat_rate_bps: VAT_RATE_BPS })
      .eq('id', sub.id)
    if (error) {
      await dashboardAudit({
        restaurantId: restaurant.id,
        staffId: staff.id,
        eventType: 'billing.tier_upgrade_db_failed',
        eventData: { from: sub.tier, to: tier, mollieSynced: true },
      })
      return fail('db_error', 500)
    }
    await admin.from('restaurants').update({ subscription_tier: tier }).eq('id', restaurant.id)
    await dashboardAudit({
      restaurantId: restaurant.id,
      staffId: staff.id,
      eventType: 'billing.tier_upgraded',
      eventData: { from: sub.tier, to: tier, monthly_cents: monthlyGross, trialing },
    })
    return NextResponse.json({ ok: true, switched: true }, { headers: NO_STORE })
  }

  // ── Checkout: Starter / no plan → pay the first month ─────────────────────
  const mollie = getMolliePlatformClient()

  // Reuse a still-open checkout for the same plan (double clicks, back button).
  const { data: pending } = await admin
    .from('payments')
    .select('id, mollie_payment_id, created_at, amount_cents')
    .eq('restaurant_id', restaurant.id)
    .eq('status', 'pending')
    .eq('kind', 'subscription_charge')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; mollie_payment_id: string | null; created_at: string; amount_cents: number }>()
  if (pending?.mollie_payment_id && Date.now() - new Date(pending.created_at).getTime() < 25 * 60 * 1000) {
    try {
      const existing = await mollie.payments.get(pending.mollie_payment_id)
      const meta = existing.metadata as Record<string, unknown> | null
      if (existing.status === PaymentStatus.open && meta?.dashboard_upgrade === true && meta?.tier === tier) {
        const url = existing.getCheckoutUrl()
        if (url) return NextResponse.json({ ok: true, checkoutUrl: url }, { headers: NO_STORE })
      }
    } catch (e) {
      console.error('[billing/upgrade] could not look up pending payment', e instanceof Error ? e.message : e)
    }
  }

  const { data: r } = await admin
    .from('restaurants')
    .select('name, display_name, contact_email')
    .eq('id', restaurant.id)
    .maybeSingle<{ name: string | null; display_name: string | null; contact_email: string | null }>()

  try {
    // A Starter restaurant normally has a row already; make one if not, so the
    // payment can point at it. It stays Starter until the payment is paid.
    let subId = sub && sub.status !== 'cancelled' ? sub.id : null
    let customerId = sub?.mollie_customer_id ?? null
    if (!subId) {
      const nowIso = new Date().toISOString()
      const { data: created, error } = await admin
        .from('subscriptions')
        .insert({
          restaurant_id: restaurant.id,
          tier: 'starter',
          status: 'active',
          monthly_amount_cents: 0,
          vat_rate_bps: VAT_RATE_BPS,
          trial_started_at: nowIso,
          trial_ends_at: nowIso,
          ...(customerId ? { mollie_customer_id: customerId } : {}),
        })
        .select('id')
        .single()
      if (error || !created) return fail('db_error', 500)
      subId = created.id as string
    }

    if (!customerId) {
      const customer = await mollie.customers.create({
        name: r?.display_name || r?.name || '',
        email: r?.contact_email ?? '',
        locale: locale === 'nl' ? Locale.nl_NL : Locale.en_US,
        metadata: { restaurant_id: restaurant.id } as Record<string, unknown>,
      })
      customerId = customer.id
      await admin.from('subscriptions').update({ mollie_customer_id: customerId }).eq('id', subId)
    }

    const ourPaymentId = crypto.randomUUID()
    const tierName = tier === 'premium' ? 'Premium' : 'Plus'
    const description =
      locale === 'nl' ? `The Tafel — ${tierName} eerste maand` : `The Tafel — ${tierName} first month`
    const metadata: UpgradeMetadata = {
      dashboard_upgrade: true,
      restaurant_id: restaurant.id,
      our_payment_id: ourPaymentId,
      tier,
      monthly_cents: monthlyGross,
    }
    // Same dev override as onboarding checkout: Mollie test recurring works with cards only.
    const devMethodOverride = process.env.NODE_ENV !== 'production' ? { method: PaymentMethod.creditcard } : {}
    const payment = await mollie.payments.create({
      customerId,
      sequenceType: SequenceType.first,
      ...devMethodOverride,
      amount: { value: formatMollieAmount(monthlyGross), currency: 'EUR' },
      description,
      redirectUrl: `${redirectOrigin()}/${locale}/dashboard/settings/billing?upgrade=${ourPaymentId}`,
      webhookUrl: `${publicOrigin()}/api/mollie/webhook`,
      metadata: metadata as unknown as Record<string, unknown>,
    })

    const { error: payErr } = await admin.from('payments').insert({
      id: ourPaymentId,
      restaurant_id: restaurant.id,
      subscription_id: subId,
      kind: 'subscription_charge',
      status: 'pending',
      amount_cents: monthlyGross,
      currency: 'EUR',
      vat_rate_bps: VAT_RATE_BPS,
      description,
      mollie_payment_id: payment.id,
    })
    if (payErr) return fail('db_error', 500)

    await dashboardAudit({
      restaurantId: restaurant.id,
      staffId: staff.id,
      eventType: 'billing.tier_upgrade_checkout',
      eventData: { to: tier, monthly_cents: monthlyGross, mollie_payment_id: payment.id },
    })

    const checkoutUrl = payment.getCheckoutUrl()
    if (!checkoutUrl) return fail('checkout_failed', 502)
    return NextResponse.json({ ok: true, checkoutUrl }, { headers: NO_STORE })
  } catch (err) {
    console.error('[billing/upgrade] checkout failed', err instanceof Error ? err.message : err)
    return fail('checkout_failed', 502)
  }
}
