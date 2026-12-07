import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { getBookingRulesInitialData } from '@/lib/dashboard/queries/bookingRules'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import BookingRulesEditor from './BookingRulesEditor'
import Icon from '@/components/dashboard/kit/Icon'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

export default async function BookingRulesPage({ params }: { params: Promise<Params> }) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  const t = await getTranslations('dashboard.settings.booking')

  const initialData = await getBookingRulesInitialData(context.restaurant.id)
  const restaurantName = context.restaurant.display_name ?? context.restaurant.name

  return (
    <div className="max-w-[760px]">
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

      <BookingRulesEditor initialData={initialData} restaurantName={restaurantName} />
    </div>
  )
}
