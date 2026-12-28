import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import Pill, { type PillTone } from '@/components/dashboard/kit/Pill'
import Icon from '@/components/dashboard/kit/Icon'
import { buttonClasses } from '@/components/dashboard/kit/Button'
import {
  STARTER_MONTHLY_BOOKING_LIMIT,
  applyVat,
  formatEuros,
  getMonthlyNetCents,
  type SubscriptionTier,
} from '@/lib/pricing/subscription'
import { planUpgrade } from '@/lib/billing/upgrade'
import {
  PAYMENT_COLUMNS,
  SUBSCRIPTION_COLUMNS,
  daysUntil,
  fetchPaymentMethod,
  isVerificationCharge,
  type PaymentMethodInfo,
  type PaymentRow,
  type SubscriptionRow,
} from '@/lib/dashboard/billing/billing'
import CancelSubscription from './CancelSubscription'
import FeesSection from './FeesSection'
import UpgradeButton, { type UpgradeLabels } from './UpgradeButton'
import UpgradeReturnBanner from './UpgradeReturnBanner'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

const STATUS_TONE: Record<string, PillTone> = {
  trialing: 'attention',
  active: 'done',
  past_due: 'danger',
  suspended: 'danger',
  cancelled: 'neutral',
}
const KNOWN_SUB_STATUS = ['trialing', 'active', 'past_due', 'suspended', 'cancelled']
const KNOWN_PAYMENT_STATUS = ['paid', 'pending', 'failed', 'expired', 'canceled']
const TIERS: SubscriptionTier[] = ['starter', 'plus', 'premium']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Same feature lists the owner saw when choosing a plan in onboarding (onboarding.subscription.features).
const TIER_FEATURES: Record<SubscriptionTier, string[]> = {
  starter: ['reservationsLimited', 'qrOrdering', 'takeaway', 'widget', 'emailConfirmations', 'multiLanguage', 'standardSupport'],
  plus: ['everythingInStarter', 'unlimitedReservations', 'brandColors', 'analytics', 'customerDatabase', 'prioritySupport', 'setupCall'],
  premium: ['everythingInPlus', 'whatsapp', 'premiumQrDesign', 'advancedAnalytics', 'vipGuests', 'customEmail', 'marketplaceBoost', 'dedicatedChannel', 'earlyAccess'],
}

const RANK: Record<SubscriptionTier, number> = { starter: 0, plus: 1, premium: 2 }

export default async function BillingSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<Params>
  searchParams: Promise<{ fees?: string | string[]; upgrade?: string | string[] }>
}) {
  const { locale: rawLocale } = await params
  const { fees: feesParam, upgrade: upgradeParam } = await searchParams
  const requestedFeesMonth = typeof feesParam === 'string' ? feesParam : undefined
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  if (context.staff.role !== 'owner') {
    redirect(locale === 'en' ? '/en/dashboard/settings' : '/dashboard/settings')
  }

  const restaurantId = context.restaurant.id
  const admin = await createSupabaseServerClientAdmin()
  const upgradePaymentId = typeof upgradeParam === 'string' && UUID.test(upgradeParam) ? upgradeParam : null
  const [{ data: sub }, { data: paymentsRaw }, upgradePayment] = await Promise.all([
    admin
      .from('subscriptions')
      .select(SUBSCRIPTION_COLUMNS)
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<SubscriptionRow>(),
    admin
      .from('payments')
      .select(PAYMENT_COLUMNS)
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(50)
      .returns<PaymentRow[]>(),
    upgradePaymentId
      ? admin
          .from('payments')
          .select('status')
          .eq('id', upgradePaymentId)
          .eq('restaurant_id', restaurantId)
          .maybeSingle<{ status: string }>()
          .then((r) => r.data)
      : Promise.resolve(null),
  ])
  const payments = paymentsRaw ?? []
  const method: PaymentMethodInfo = sub && sub.tier !== 'starter' ? await fetchPaymentMethod(sub) : { state: 'none' }

  const t = await getTranslations({ locale, namespace: 'dashboard.settings.billing' })
  const tf = await getTranslations({ locale, namespace: 'onboarding.subscription' })
  const dateFmt = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    timeZone: 'Europe/Amsterdam',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const shortFmt = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    timeZone: 'Europe/Amsterdam',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  // The plan the restaurant is on now. No row, or an ended (cancelled) one, means Starter.
  const live = sub && sub.status !== 'cancelled' ? sub : null
  const currentTier: SubscriptionTier = live?.tier ?? 'starter'
  const isFree = currentTier === 'starter' || (live?.monthly_amount_cents ?? 0) === 0
  const now = new Date()
  const statusKey = live ? (KNOWN_SUB_STATUS.includes(live.status) ? live.status : 'unknown') : null
  const trialDays = live?.status === 'trialing' ? daysUntil(live.trial_ends_at, now) : null
  const endsOnIso = live ? (live.current_period_end ?? live.trial_ends_at) : null
  const canCancel = !!live && !isFree && !live.cancelled_at && !!live.mollie_subscription_id
  const nextChargeIso =
    live && !isFree && !live.cancelled_at
      ? live.status === 'trialing'
        ? live.trial_ends_at
        : live.current_period_end
      : null

  const priceOf = (tier: SubscriptionTier) => applyVat(getMonthlyNetCents(tier)).grossCents

  const methodText =
    method.state === 'ok'
      ? method.method === 'directdebit'
        ? `IBAN •••• ${method.last4 ?? '••••'}`
        : method.method === 'creditcard'
          ? `${method.brand ?? t('method.card')} •••• ${method.last4 ?? '••••'}`
          : method.method === 'paypal'
            ? 'PayPal'
            : t('method.other')
      : null

  const upgradeLabels = (tier: 'plus' | 'premium'): UpgradeLabels => {
    const path = planUpgrade(sub ?? null, tier)
    const name = t(`tier.${tier}`)
    const price = formatEuros(priceOf(tier), locale)
    return {
      button: t('plans.upgradeTo', { plan: name }),
      title: t('upgrade.title', { plan: name }),
      body:
        path.kind === 'switch'
          ? live?.status === 'trialing'
            ? t('upgrade.bodySwitchTrial', { plan: name, price })
            : t('upgrade.bodySwitch', { plan: name, price })
          : t('upgrade.bodyCheckout', { plan: name, price }),
      confirm: path.kind === 'switch' ? t('upgrade.confirmSwitch') : t('upgrade.confirmCheckout', { price }),
      working: t('upgrade.working'),
      keep: t('upgrade.keep'),
      errorGeneric: t('upgrade.errors.generic'),
      switched: t('upgrade.switched', { plan: name }),
      errors: {
        not_an_upgrade: t('upgrade.errors.not_an_upgrade'),
        cancelled: t('upgrade.errors.cancelled'),
        payment_issue: t('upgrade.errors.payment_issue'),
        mollie_failed: t('upgrade.errors.mollie_failed'),
        checkout_failed: t('upgrade.errors.checkout_failed'),
        rate_limited: t('upgrade.errors.rate_limited'),
      },
    }
  }

  const returnState: 'paid' | 'pending' | 'failed' | null = upgradePayment
    ? upgradePayment.status === 'paid'
      ? 'paid'
      : upgradePayment.status === 'pending'
        ? 'pending'
        : 'failed'
    : null

  return (
    <div className="max-w-[960px] pb-12">
      <Link href="/dashboard/settings" className="text-[14px] font-semibold text-muted">
        &larr; {t('back')}
      </Link>
      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      {returnState && (
        <UpgradeReturnBanner
          state={returnState}
          text={
            returnState === 'paid'
              ? t('upgrade.returnPaid', { plan: t(`tier.${currentTier}`) })
              : returnState === 'pending'
                ? t('upgrade.returnPending')
                : t('upgrade.returnFailed')
          }
        />
      )}

      {/* ── Current plan ─────────────────────────────────────────────── */}
      <section className="mt-6 rounded-block bg-ink p-6 text-sheet md:p-8" data-testid="billing-plan-card">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-on-dark">{t('plans.current')}</span>
          {statusKey && (
            <Pill tone={STATUS_TONE[statusKey] ?? 'onDark'} size="sm" data-testid="billing-status-chip">
              {t(`status.${statusKey}`)}
            </Pill>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <h2 className="tf-display text-[56px] text-sheet md:text-[72px]" data-testid="billing-plan-name">
            {t(`tier.${currentTier}`)}
          </h2>
          <p className="tf-num pb-2 text-[22px]" data-testid="billing-price">
            {isFree ? t('free') : `${formatEuros(live?.monthly_amount_cents ?? priceOf(currentTier), locale)} ${t('perMonth')}`}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-1.5 text-[15px] text-muted-on-dark">
          {currentTier === 'starter' && (
            <p data-testid="billing-starter-limit">{t('plans.starterLimit', { limit: STARTER_MONTHLY_BOOKING_LIMIT })}</p>
          )}
          {trialDays !== null && !live?.cancelled_at && live && (
            <p className="text-sheet" data-testid="billing-trial-countdown">
              {t('trialCountdown', { n: trialDays, price: formatEuros(live.monthly_amount_cents, locale) })}
            </p>
          )}
          {nextChargeIso && trialDays === null && (
            <p data-testid="billing-next-charge">{t('plans.nextCharge', { date: dateFmt.format(new Date(nextChargeIso)) })}</p>
          )}
          {live?.cancelled_at && (
            <p className="font-semibold text-tf-orange" data-testid="billing-ends-on">
              {endsOnIso ? t('endsOn', { date: dateFmt.format(new Date(endsOnIso)) }) : t('endsSoon')}
            </p>
          )}
          {(live?.status === 'past_due' || live?.status === 'suspended') && (
            <p className="font-semibold text-tf-orange">{t('plans.paymentIssue')}</p>
          )}
        </div>
      </section>

      {/* ── Plans ────────────────────────────────────────────────────── */}
      <section className="mt-8" data-testid="billing-plans">
        <h2 className="tf-display text-[32px] text-ink md:text-[40px]">{t('plans.title')}</h2>
        <p className="mt-1 text-[14px] text-muted">{t('plans.subtitle')}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {TIERS.map((tier) => {
            const isCurrent = tier === currentTier
            const higher = RANK[tier] > RANK[currentTier]
            const path = tier === 'starter' ? null : planUpgrade(sub ?? null, tier)
            const canUpgrade = higher && path !== null && path.kind !== 'refused'
            const dark = tier === 'premium'
            return (
              <article
                key={tier}
                className={[
                  'flex flex-col rounded-block p-5 md:p-6',
                  dark ? 'bg-charcoal text-sheet' : 'bg-paper text-ink',
                  isCurrent ? 'ring-[2.5px] ring-inset ring-tf-orange' : '',
                ].join(' ')}
                data-testid={`billing-plan-${tier}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className={`tf-display text-[36px] ${dark ? 'text-sheet' : 'text-ink'}`}>{t(`tier.${tier}`)}</h3>
                  {isCurrent && (
                    <Pill tone="progress" size="sm">
                      {t('plans.yourPlan')}
                    </Pill>
                  )}
                </div>
                <p className={`tf-num mt-1 text-[20px] ${dark ? 'text-sheet' : 'text-ink'}`}>
                  {tier === 'starter' ? t('free') : `${formatEuros(priceOf(tier), locale)} ${t('perMonth')}`}
                </p>
                <ul className="mt-4 flex flex-1 flex-col gap-2">
                  {TIER_FEATURES[tier].map((f, i) => (
                    <li
                      key={f}
                      className={`flex items-start gap-2 text-[14px] leading-snug ${i === 0 && tier !== 'starter' ? 'font-semibold' : ''} ${dark ? 'text-sheet/90' : 'text-ink'}`}
                    >
                      <span className={`mt-[1px] flex-none ${dark ? 'text-tf-orange' : 'text-tf-orange-deep'}`}>
                        <Icon name="check" size={16} />
                      </span>
                      {tf(`features.${f}`, { limit: STARTER_MONTHLY_BOOKING_LIMIT })}
                    </li>
                  ))}
                </ul>
                <div className="mt-5">
                  {canUpgrade && tier !== 'starter' ? (
                    <UpgradeButton tier={tier} locale={locale} labels={upgradeLabels(tier)} variant={dark ? 'accent' : 'primary'} />
                  ) : isCurrent ? (
                    <p className={`text-center text-[13px] ${dark ? 'text-muted-on-dark' : 'text-muted'}`}>{t('plans.currentNote')}</p>
                  ) : higher ? (
                    <p className={`text-center text-[13px] ${dark ? 'text-muted-on-dark' : 'text-muted'}`}>
                      {path?.kind === 'refused' && path.code === 'cancelled' ? t('upgrade.errors.cancelled') : t('upgrade.errors.payment_issue')}
                    </p>
                  ) : (
                    <a
                      href={`mailto:hello@thetafel.nl?subject=${encodeURIComponent(t('plans.downgradeSubject', { plan: t(`tier.${tier}`) }))}`}
                      className={buttonClasses({ variant: dark ? 'light' : 'outline', size: 'md', full: true })}
                      data-testid={`billing-downgrade-${tier}`}
                    >
                      <Icon name="mail" size={18} />
                      {t('plans.downgrade')}
                    </a>
                  )}
                </div>
              </article>
            )
          })}
        </div>
        <p className="mt-3 text-[13px] text-muted">{t('plans.footnote')}</p>
      </section>

      {/* ── Payment method ───────────────────────────────────────────── */}
      {!isFree && (
        <section className="mt-8 rounded-block bg-paper p-5 md:p-6" data-testid="billing-method-card">
          <h2 className="tf-display text-[28px] text-ink md:text-[32px]">{t('method.title')}</h2>
          <p className="tf-num mt-2 text-[16px] text-ink" data-testid="billing-method">
            {method.state === 'ok' ? methodText : method.state === 'unavailable' ? t('method.unavailable') : t('method.none')}
          </p>
          <p className="mt-2 text-[13px] text-muted">
            {t('method.change')}
          </p>
        </section>
      )}

      {/* ── Payments / invoices ──────────────────────────────────────── */}
      <section className="mt-4 rounded-block bg-paper p-5 md:p-6" data-testid="billing-invoices-card">
        <h2 className="tf-display text-[28px] text-ink md:text-[32px]">{t('invoices.title')}</h2>
        {payments.length === 0 ? (
          <p className="mt-3 text-[14px] text-muted">{t('invoices.empty')}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-[14px]">
              <thead>
                <tr className="text-left text-[12px] uppercase tracking-[0.06em] text-muted">
                  <th className="py-2 font-semibold">{t('invoices.date')}</th>
                  <th className="py-2 font-semibold">{t('invoices.description')}</th>
                  <th className="py-2 text-right font-semibold">{t('invoices.amount')}</th>
                  <th className="py-2 pl-3 font-semibold">{t('invoices.status')}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const downloadable = p.status === 'paid' && !!p.paid_at && !isVerificationCharge(p)
                  const statusLabel = KNOWN_PAYMENT_STATUS.includes(p.status) ? t(`invoices.statuses.${p.status}`) : p.status
                  return (
                    <tr key={p.id} className="border-t border-hairline align-top" data-testid="billing-payment-row">
                      <td className="tf-num whitespace-nowrap py-3 pr-2 text-[13px] text-muted">
                        {shortFmt.format(new Date(p.paid_at ?? p.created_at))}
                      </td>
                      <td className="py-3 pr-2 text-ink">
                        {p.description ?? '—'}
                        {p.invoice_number && (
                          <span className="tf-num block text-[12px] text-muted" data-testid="billing-invoice-number">
                            {p.invoice_number}
                          </span>
                        )}
                      </td>
                      <td className="tf-num whitespace-nowrap py-3 pr-2 text-right text-ink">{formatEuros(p.amount_cents, locale)}</td>
                      <td className="py-3 pl-3 pr-2">
                        <Pill
                          size="sm"
                          tone={p.status === 'paid' ? 'done' : p.status === 'pending' ? 'attention' : 'neutral'}
                        >
                          {statusLabel}
                        </Pill>
                      </td>
                      <td className="py-3 text-right">
                        {downloadable && (
                          <a
                            href={`/api/dashboard/billing/receipt/${p.id}?locale=${locale}`}
                            className="inline-flex items-center gap-1 font-semibold text-tf-orange-text underline-offset-2 hover:underline"
                            data-testid="billing-pdf-link"
                          >
                            <Icon name="download" size={16} />
                            PDF
                          </a>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FeesSection restaurantId={restaurantId} locale={locale} requestedMonth={requestedFeesMonth} />

      {canCancel && (
        <section className="mt-8 rounded-block bg-paper p-5 md:p-6" data-testid="billing-cancel-card">
          <h2 className="tf-display text-[28px] text-ink md:text-[32px]">{t('cancel.sectionTitle')}</h2>
          <p className="mt-1 mb-4 text-[14px] text-muted">{t('cancel.sectionBody')}</p>
          <CancelSubscription
            labels={{
              button: t('cancel.button'),
              title: t('cancel.title'),
              statement: t('cancel.statement'),
              reasonLegend: t('cancel.reasonLegend'),
              reasons: {
                too_expensive: t('cancel.reasons.too_expensive'),
                missing_features: t('cancel.reasons.missing_features'),
                closing_or_pausing: t('cancel.reasons.closing_or_pausing'),
                switching_provider: t('cancel.reasons.switching_provider'),
                other: t('cancel.reasons.other'),
              },
              detailsLabel: t('cancel.detailsLabel'),
              detailsRequired: t('cancel.detailsRequired'),
              reasonRequired: t('cancel.reasonRequired'),
              confirm: t('cancel.confirm'),
              working: t('cancel.working'),
              keep: t('cancel.keep'),
              errorGeneric: t('cancel.errorGeneric'),
              errorMollie: t('cancel.errorMollie'),
              errorAlready: t('cancel.errorAlready'),
            }}
          />
        </section>
      )}
    </div>
  )
}
