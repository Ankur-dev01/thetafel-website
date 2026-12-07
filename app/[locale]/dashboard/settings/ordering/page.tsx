import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { getOrderingInitialData } from '@/lib/dashboard/queries/ordering'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import { canTakeOnlinePayments, type MollieConnectionFields } from '@/lib/payments/onlinePayments'
import OrderingEditor from './OrderingEditor'
import Icon from '@/components/dashboard/kit/Icon'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

export default async function OrderingSettingsPage({ params }: { params: Promise<Params> }) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  const t = await getTranslations('dashboard.settings.ordering')

  const initialData = await getOrderingInitialData(context.restaurant.id)

  // Takeaway is always paid online (LAUNCH-4 U1): without a working Mollie connection the guest
  // takeaway page shows "online ordering is unavailable", even with orders open here. Say so here,
  // where the owner switches takeaway on, instead of leaving them to find out from a guest.
  const paymentsReady = canTakeOnlinePayments(context.restaurant as unknown as MollieConnectionFields)
  const isOwner = context.staff.role === 'owner'

  return (
    <div className="max-w-[640px]">
      <Link
        href="/dashboard/settings"
        className="tafel-tap group inline-flex items-center gap-3 text-[15px] font-medium text-ink"
      >
        <span aria-hidden="true" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-paper transition-colors group-hover:bg-ink group-hover:text-sheet">
          <Icon name="chevL" size={18} />
        </span>
        {t('back')}
      </Link>

      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      {!paymentsReady && (
        <div
          role="alert"
          data-testid="ordering-mollie-required"
          className="mt-4 rounded-row bg-danger-bg p-4 text-[14px] leading-relaxed text-danger"
        >
          <p className="font-semibold">{t('mollieRequired.title')}</p>
          <p className="mt-1 font-normal">{isOwner ? t('mollieRequired.bodyOwner') : t('mollieRequired.bodyStaff')}</p>
          {isOwner && (
            <Link
              href="/dashboard/settings/payments"
              className="mt-2 inline-block font-semibold underline"
              data-testid="ordering-mollie-required-link"
            >
              {t('mollieRequired.cta')} &rarr;
            </Link>
          )}
        </div>
      )}

      <OrderingEditor initialData={initialData} />
    </div>
  )
}
