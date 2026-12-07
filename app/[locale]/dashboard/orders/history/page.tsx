import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { getOrderHistory } from '@/lib/dashboard/queries/orders'
import { orderHistoryForRole } from '@/lib/dashboard/orderRoleView'
import { amsterdamCivilDate } from '@/lib/dashboard/date/amsterdamDay'
import { parseHistoryDateParam } from '@/lib/dashboard/date/historyDate'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import OrderHistoryClient from '@/components/dashboard/orders/OrderHistoryClient'

export const dynamic = 'force-dynamic'

type Params = { locale: string }
type SearchParams = { date?: string }

export default async function OrderHistoryPage({
  params,
  searchParams,
}: {
  params: Promise<Params>
  searchParams: Promise<SearchParams>
}) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'
  const sp = await searchParams
  const context = await resolveDashboardContext(locale)

  const today = amsterdamCivilDate(new Date())
  const date = parseHistoryDateParam(sp.date)
  if (!date) {
    redirect(locale === 'en' ? '/en/dashboard/orders/history' : '/dashboard/orders/history')
  }

  const history = orderHistoryForRole(await getOrderHistory(context.restaurant.id, date), context.staff.role)
  const t = await getTranslations('dashboard.orders.history')

  return (
    <>
      <SectionHeader title={t('title')} subtitle={t('subtitle')} />
      <OrderHistoryClient history={history} today={today} locale={locale} />
    </>
  )
}
