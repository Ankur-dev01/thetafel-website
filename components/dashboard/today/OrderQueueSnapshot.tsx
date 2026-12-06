'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import Icon from '@/components/dashboard/kit/Icon';
import type { StatusTone } from '@/components/dashboard/ui/StatusChip';
import { formatRelativeMinutesFromNow } from '@/lib/dashboard/format/time';
import type { TodayOrder } from '@/lib/dashboard/queries/today';

const ACTIVE_STATUSES = new Set(['pending', 'confirmed', 'preparing', 'ready', 'served']);

const currencyFormatter = new Intl.NumberFormat('nl-NL', {
  style: 'currency',
  currency: 'EUR',
});

const STATUS_TONE: Record<string, StatusTone> = {
  pending: 'neutral',
  confirmed: 'neutral',
  preparing: 'warning',
  ready: 'success',
  served: 'success',
};

// On the dark block: ochre = waiting, orange = in the kitchen, sage = done.
const DOT: Record<StatusTone, string> = {
  neutral: 'bg-ochre text-ink',
  warning: 'bg-tf-orange text-ink',
  success: 'bg-sage text-sage-ink',
  danger: 'bg-danger-bg text-danger',
};
const CHIP: Record<StatusTone, string> = {
  neutral: 'bg-ochre/90 text-ink',
  warning: 'bg-tf-orange text-ink',
  success: 'bg-sage text-sage-ink',
  danger: 'bg-danger-bg text-danger',
};

const STATUS_LABEL_KEY: Record<string, string> = {
  pending: 'status.pickup.received',
  confirmed: 'status.pickup.received',
  preparing: 'status.pickup.preparing',
  ready: 'status.pickup.ready',
};

type OrderQueueSnapshotProps = {
  orders: TodayOrder[];
  nowIso: string;
  locale: 'nl' | 'en';
};

export default function OrderQueueSnapshot({ orders, nowIso, locale }: OrderQueueSnapshotProps) {
  const t = useTranslations('dashboard.today');
  const tOrders = useTranslations('dashboard.orders');
  const now = new Date(nowIso);

  const activeOrders = orders
    .filter((o) => ACTIVE_STATUSES.has(o.status))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  if (activeOrders.length === 0) return null;

  return (
    <section className="rounded-block bg-ink p-4 text-sheet md:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 className="tf-display text-[36px] text-sheet md:text-[44px]">{t('queue.title')}</h2>
        <Link
          href="/dashboard/orders"
          className="tafel-tap group mt-0.5 inline-flex h-10 flex-shrink-0 items-center gap-2 rounded-full bg-ink-2 pl-4 pr-1 text-[14px] font-medium text-sheet"
        >
          {t('queue.viewAll')}
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-tf-orange text-ink transition-transform group-hover:-rotate-45">
            <Icon name="arrow" size={16} />
          </span>
        </Link>
      </div>
      <div className="flex flex-col gap-2">
        {activeOrders.map((order) => {
          const tone = STATUS_TONE[order.status] ?? 'neutral';
          return (
            <Link
              key={order.id}
              href={`/dashboard/orders?order=${order.id}`}
              className="tafel-tap group flex items-center gap-3 rounded-row bg-charcoal p-3 pr-3.5"
            >
              <span
                aria-hidden
                className={`inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full ${DOT[tone]}`}
              >
                <Icon name={order.order_type === 'takeaway' ? 'bag' : 'orders'} size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold text-sheet">
                  {t('queue.orderTitle', { ref: order.order_ref })}
                </span>
                <span className="block truncate text-[14px] text-muted-on-dark">
                  {`${tOrders(`type.${order.order_type}`)} · ${currencyFormatter.format(order.total_cents / 100)}`}
                </span>
              </span>
              <span className="flex flex-shrink-0 flex-col items-end gap-1">
                <span className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-medium ${CHIP[tone]}`}>
                  {
                    // A served order is at the table, not "ready" — use the
                    // Orders page's own label so both pages say the same thing.
                    order.status === 'served'
                      ? tOrders('status.served')
                      : t(STATUS_LABEL_KEY[order.status] ?? 'status.pickup.received')
                  }
                </span>
                <span className="tf-num text-[12px] text-muted-on-dark">
                  {formatRelativeMinutesFromNow(order.created_at, now, locale)}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
