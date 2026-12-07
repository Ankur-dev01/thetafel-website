import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { getQrSettingsInitialData } from '@/lib/dashboard/queries/qrSettings'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import QrSettingsEditor from './QrSettingsEditor'
import TableQrSection from '@/components/dashboard/qr/TableQrSection'
import { listTableQrs } from '@/lib/dashboard/qr/tableQrs'
import Icon from '@/components/dashboard/kit/Icon'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

export default async function QrSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<Params>
  searchParams: Promise<{ table?: string | string[] }>
}) {
  const { locale: rawLocale } = await params
  const { table: rawTable } = await searchParams
  const initialTableId = typeof rawTable === 'string' ? rawTable : null
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)
  const t = await getTranslations('dashboard.settings.qr')

  const [initialData, tables] = await Promise.all([
    getQrSettingsInitialData(context.restaurant.id),
    listTableQrs(context.restaurant.id),
  ])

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

      {initialData.serviceQrEnabled && (
        <div className="mt-5">
          <TableQrSection
            initialTableId={initialTableId}
            tables={tables.map((tb) => ({
              id: tb.id,
              label: tb.label,
              zoneName: tb.zoneName,
              isQrEnabled: tb.isQrEnabled,
              hasCode: tb.qrToken !== null,
            }))}
          />
        </div>
      )}

      <QrSettingsEditor initialData={initialData} />
    </div>
  )
}
