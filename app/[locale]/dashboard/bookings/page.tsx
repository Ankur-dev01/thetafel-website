import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { parseCivilDateParam, amsterdamCivilDate } from '@/lib/dashboard/date/amsterdamDay'
import {
  getServiceWindowsForDay,
  getBookingsForDay,
  getBookingDetail,
  getBookableZonesWithTables,
} from '@/lib/dashboard/queries/bookings'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import BookingsClient from '@/components/dashboard/bookings/BookingsClient'
import { can } from '@/lib/dashboard/permissions'

export const dynamic = 'force-dynamic'

type Params = { locale: string }
type SearchParams = { date?: string; filter?: string; booking?: string }

export default async function BookingsPage({
  params,
  searchParams,
}: {
  params: Promise<Params>
  searchParams: Promise<SearchParams>
}) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'
  const localePrefix = locale === 'en' ? '/en' : ''

  const sp = await searchParams
  const context = await resolveDashboardContext(locale)

  const civilDate = parseCivilDateParam(sp.date)
  if (sp.date && civilDate === null) {
    redirect(`${localePrefix}/dashboard/bookings`)
  }
  // One instant for the whole render. It goes to the client as props so the first client render uses
  // exactly the same "today" and "now" as this server render (hydration safety).
  const renderedAt = new Date()
  const todayCivil = amsterdamCivilDate(renderedAt)
  const effectiveDate = civilDate ?? todayCivil

  const [windows, bookings, selectedBookingDetail, zones] = await Promise.all([
    getServiceWindowsForDay(context.restaurant.id, effectiveDate),
    getBookingsForDay(context.restaurant.id, effectiveDate),
    sp.booking ? getBookingDetail(context.restaurant.id, sp.booking) : Promise.resolve(null),
    getBookableZonesWithTables(context.restaurant.id),
  ])

  const t = await getTranslations('dashboard.bookings')

  return (
    <>
      <SectionHeader title={t('title')} />
      <BookingsClient
        civilDate={effectiveDate}
        todayCivil={todayCivil}
        nowIso={renderedAt.toISOString()}
        windows={windows}
        bookings={bookings}
        selectedBookingDetail={selectedBookingDetail}
        zones={zones}
        locale={locale}
        canRefundDeposit={can(context.staff.role, 'booking.refund_deposit')}
      />
    </>
  )
}
