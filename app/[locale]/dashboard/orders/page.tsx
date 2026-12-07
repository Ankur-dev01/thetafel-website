import { getTranslations } from 'next-intl/server'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import { getOrdersPayload, getOrderById } from '@/lib/dashboard/queries/orders'
import { ordersPayloadForRole, orderDetailForRole } from '@/lib/dashboard/orderRoleView'
import { can } from '@/lib/dashboard/permissions'
import Icon from '@/components/dashboard/kit/Icon'
import { buttonClasses } from '@/components/dashboard/kit/Button'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import OrdersClient from '@/components/dashboard/orders/OrdersClient'
import { Link } from '@/i18n/routing'

export const dynamic = 'force-dynamic'

type Params = { locale: string }
type SearchParams = { type?: string; order?: string }

export default async function OrdersPage({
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

  const type = sp.type === 'qr' || sp.type === 'takeaway' ? sp.type : 'all'
  const orderId = sp.order

  const [rawPayload, rawSelectedOrder] = await Promise.all([
    getOrdersPayload(context.restaurant.id),
    orderId ? getOrderById(context.restaurant.id, orderId) : Promise.resolve(null),
  ])
  // The kitchen sees only accepted orders and only the cooking steps.
  const payload = ordersPayloadForRole(rawPayload, context.staff.role)
  const selectedOrder = orderDetailForRole(rawSelectedOrder, context.staff.role)

  const t = await getTranslations('dashboard.orders')

  return (
    <>
      <SectionHeader
        title={t('title')}
        rightSlot={
          <Link
            href="/dashboard/orders/history"
            data-testid="orders-history-link"
            className={buttonClasses({ variant: 'outline', size: 'sm' })}
          >
            <Icon name="clock" size={18} />
            {t('history.link')}
          </Link>
        }
      />
      <OrdersClient
        initial={payload}
        restaurantId={context.restaurant.id}
        locale={locale}
        initialType={type}
        selectedOrder={selectedOrder}
        canCancel={can(context.staff.role, 'order.cancel')}
        canRefund={can(context.staff.role, 'order.refund')}
      />
    </>
  )
}
