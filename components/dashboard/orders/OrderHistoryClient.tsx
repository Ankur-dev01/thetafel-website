'use client';

import { useTranslations } from 'next-intl';
import { Link, useRouter, usePathname } from '@/i18n/routing';
import DateNav from '@/components/dashboard/ui/DateNav';
import EmptyState from '@/components/dashboard/ui/EmptyState';
import StatusChip from '@/components/dashboard/ui/StatusChip';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import Illustration from '@/components/dashboard/kit/Illustration';
import { getOrderStatusMapping } from '@/lib/dashboard/format/orderStatus';
import { formatCents } from '@/lib/dashboard/format/money';
import type { OrderHistoryPayload, OrderListRow } from '@/lib/dashboard/queries/orders';
import { orderLineName } from '@/lib/orders/lineName';

type Props = {
  history: OrderHistoryPayload;
  /** Restaurant's today (Europe/Amsterdam), 'YYYY-MM-DD'. */
  today: string;
  locale: 'nl' | 'en';
};

const MAX_DAYS_BACK = 730;

/** Local-midnight Date for a civil day — DateNav's convention. */
function localDateFromCivil(civil: string): Date {
  const [y, m, d] = civil.split('-').map(Number);
  const date = new Date();
  date.setFullYear(y, m - 1, d);
  date.setHours(0, 0, 0, 0);
  return date;
}

function civilOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function timeLabel(iso: string, locale: 'nl' | 'en'): string {
  return new Intl.DateTimeFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Amsterdam',
  }).format(new Date(iso));
}

function modifierLines(modifiers: unknown): string[] {
  if (!modifiers) return [];
  if (Array.isArray(modifiers)) {
    return modifiers
      .map((m) =>
        typeof m === 'string'
          ? m
          : typeof m === 'object' && m && 'name' in m
            ? String((m as { name: unknown }).name)
            : '',
      )
      .filter(Boolean);
  }
  return [];
}

export default function OrderHistoryClient({ history, today, locale }: Props) {
  const t = useTranslations('dashboard.orders');
  const router = useRouter();
  const pathname = usePathname();

  const minDate = localDateFromCivil(today);
  minDate.setDate(minDate.getDate() - MAX_DAYS_BACK);

  function goTo(d: Date) {
    const civil = civilOf(d);
    router.push(civil === today ? pathname : `${pathname}?date=${civil}`);
  }

  return (
    <div className="flex flex-col gap-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateNav
          date={localDateFromCivil(history.date)}
          onChange={goTo}
          min={minDate}
          max={localDateFromCivil(today)}
          locale={locale}
          today={today}
        />
        <Link
          href="/dashboard/orders"
          className={buttonClasses({ variant: 'outline', size: 'sm' })}
        >
          <Icon name="chevL" size={18} />
          {t('history.backToLive')}
        </Link>
      </div>

      {history.orders.length > 0 && (
        <p
          className="tf-num inline-flex w-fit rounded-full bg-ink px-4 py-2 text-[13px] text-sheet"
          data-testid="order-history-summary"
        >
          {t('history.summary', { count: history.orders.length, revenue: formatCents(history.revenue_cents) })}
        </p>
      )}

      {history.orders.length === 0 ? (
        <EmptyState illustration={<Illustration name="receipt" width={170} />} heading={t('history.empty')} />
      ) : (
        <ul className="flex flex-col gap-3" data-testid="order-history-list">
          {history.orders.map((order) => (
            <HistoryRow key={order.id} order={order} locale={locale} />
          ))}
        </ul>
      )}

      {history.truncated && (
        <p className="text-[12px] text-muted">{t('history.truncated', { count: history.orders.length })}</p>
      )}
    </div>
  );
}

function HistoryRow({ order, locale }: { order: OrderListRow; locale: 'nl' | 'en' }) {
  const t = useTranslations('dashboard.orders');
  const mapping = getOrderStatusMapping(order.status);
  const where =
    order.order_type === 'qr'
      ? order.table_label
        ? t('card.table', { label: order.table_label })
        : '—'
      : order.guest_anonymised
        ? t('anonymisedGuest')
        : order.guest_name || '—';

  return (
    <li className="rounded-block bg-paper p-4 md:p-5" data-testid="order-history-row">
      <div className="flex flex-wrap items-center gap-2">
        <span className="tf-num text-[15px] font-semibold text-ink">#{order.order_ref}</span>
        <StatusChip tone="neutral" label={t(`type.${order.order_type}`)} />
        <StatusChip tone={mapping.tone} label={t(`status.${order.status}`)} />
        <span className="tf-num ml-auto text-[16px] font-semibold text-ink">
          {formatCents(order.total_cents)}
        </span>
      </div>
      <p className="mt-1.5 text-[14px] text-muted">
        {timeLabel(order.created_at, locale)} · {where}
        {order.pickup_time ? ` · ${t('history.pickup', { time: timeLabel(order.pickup_time, locale) })}` : ''}
      </p>

      {order.items.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5 border-t border-dashed border-hairline pt-3">
          {order.items.map((item) => {
            const mods = modifierLines(item.modifiers);
            return (
              <li key={item.id} className="flex flex-col">
                <div className="flex items-baseline justify-between gap-3 text-[14px] text-ink font-medium">
                  <span>
                    {item.quantity}× {orderLineName(item, locale)}
                  </span>
                  <span className="tf-num text-[13px] text-muted">{formatCents(item.line_total_cents)}</span>
                </div>
                {mods.length > 0 && <span className="text-[12px] text-muted">{mods.join(', ')}</span>}
                {item.item_notes && <span className="text-[13px] italic text-tf-orange-text">{item.item_notes}</span>}
              </li>
            );
          })}
        </ul>
      )}

      {order.guest_note && (
        <p className="mt-3 rounded-row bg-ochre/40 px-3 py-2 text-[13px] text-ink">
          {t('detail.notes')}: {order.guest_note}
        </p>
      )}
    </li>
  );
}
