'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import StatusChip from '@/components/dashboard/ui/StatusChip';
import { getOrderStatusMapping, nextAction } from '@/lib/dashboard/format/orderStatus';
import { formatRelativeMinutesFromNow } from '@/lib/dashboard/format/time';
import { formatCents } from '@/lib/dashboard/format/money';
import { useOrderActions } from '@/lib/dashboard/actions/orderActions';
import type { OrderListRow } from '@/lib/dashboard/queries/orders';
import Spinner from '@/components/dashboard/ui/Spinner';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';

// Icon disc colour: ochre = new (needs attention), orange = in the kitchen,
// sage = ready or at the table, quiet grey = finished.
const STATUS_DOT: Record<string, string> = {
  pending: 'bg-ochre text-ink',
  confirmed: 'bg-ochre text-ink',
  preparing: 'bg-tf-orange text-ink',
  ready: 'bg-sage text-sage-ink',
  served: 'bg-sage text-sage-ink',
};
const DOT_DONE = 'bg-ink/[0.07] text-muted';

const ERROR_KEYS = new Set([
  'invalid_body',
  'use_cancel_endpoint',
  'not_found',
  'illegal_transition',
  'already_advanced',
  'rate_limited',
  'db_error',
  'network_error',
]);

type OrderCardProps = {
  /** `syncing`: an optimistic status is shown while the server confirms it. */
  order: OrderListRow & { syncing?: boolean };
  now: Date;
  locale: 'nl' | 'en';
};

export default function OrderCard({ order, now, locale }: OrderCardProps) {
  const t = useTranslations('dashboard.orders');
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const params = new URLSearchParams(searchParams.toString());
  params.set('order', order.id);
  const href = `${pathname}?${params.toString()}`;

  const statusMapping = getOrderStatusMapping(order.status);
  const action = nextAction(order);
  const showUnpaid = order.payment_status === 'pending';
  const { advance, pending, error } = useOrderActions(order.id);
  const busy = pending || Boolean(order.syncing);

  async function handleActionClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!action || busy) return;
    await advance(action.to);
  }

  const who =
    order.order_type === 'qr'
      ? order.table_label
        ? t('card.table', { label: order.table_label })
        : '—'
      : order.guest_anonymised
        ? t('anonymisedGuest')
        : order.guest_name || '—';

  return (
    <Link href={href} className="tafel-tap group block rounded-block" data-testid={`order-card-${order.id}`}>
      <div className={`flex h-full flex-col gap-3 rounded-block bg-paper p-4 ${order.syncing ? 'opacity-80' : ''}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className={`inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full ${STATUS_DOT[order.status] ?? DOT_DONE}`}
            >
              <Icon name={order.order_type === 'takeaway' ? 'bag' : 'orders'} size={20} />
            </span>
            <div className="min-w-0">
              <div className="tf-num truncate text-[15px] font-semibold text-ink">#{order.order_ref}</div>
              <div className="text-[13px] text-muted">
                <span>{t(`type.${order.order_type}`)}</span>
              </div>
            </div>
          </div>
          <StatusChip tone={statusMapping.tone} label={t(`status.${order.status}`)} />
        </div>

        <div className="truncate text-[18px] font-semibold leading-tight text-ink">{who}</div>

        <div className="flex items-center justify-between gap-2 border-t border-dashed border-hairline pt-3">
          <span className="text-[14px] text-muted">{t('card.itemCount', { count: order.item_count })}</span>
          <div className="flex items-center gap-2">
            {showUnpaid && <StatusChip tone="danger" label={t('card.unpaid')} />}
            <span className="tf-num text-[16px] font-semibold text-ink">{formatCents(order.total_cents)}</span>
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2">
          <span className="tf-num inline-flex items-center gap-1.5 text-[12px] text-muted">
            <Icon name="clock" size={14} />
            {formatRelativeMinutesFromNow(order.created_at, now, locale)}
          </span>
          {(action || busy) && (
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={handleActionClick}
                disabled={busy}
                aria-busy={busy}
                data-testid={`order-action-${order.id}`}
                className={buttonClasses({
                  variant: 'accent',
                  size: 'sm',
                  className: 'disabled:cursor-wait disabled:opacity-60',
                })}
              >
                {busy ? (
                  <>
                    <Spinner />
                    {t('action.saving')}
                  </>
                ) : (
                  action && t(`action.${action.key}`)
                )}
              </button>
              {error && (
                <span className="max-w-[200px] text-right text-[12px] leading-snug text-danger">
                  {t(`action.error.${ERROR_KEYS.has(error) ? error : 'unknown'}`)}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
