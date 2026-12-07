import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { getFloorPlanInitialData } from '@/lib/dashboard/queries/floorPlan'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import FloorPlanEditor from './FloorPlanEditor'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

export default async function FloorPlanSettingsPage({ params }: { params: Promise<Params> }) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  const t = await getTranslations('dashboard.settings.floor')

  const initialData = await getFloorPlanInitialData(context.restaurant.id, context.restaurant.slug)

  return (
    <div className="max-w-[760px]">
      <Link
        href="/dashboard/settings"
        className="text-[14px] text-muted font-semibold"
      >
        &larr; {t('back')}
      </Link>

      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      <FloorPlanEditor initialData={initialData} />
    </div>
  )
}
