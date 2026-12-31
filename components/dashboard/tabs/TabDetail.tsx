'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import StatusChip from '@/components/dashboard/ui/StatusChip';
import { getOrderStatusMapping } from '@/lib/dashboard/format/orderStatus';
import { formatCents } from '@/lib/dashboard/format/money';
import { formatElapsedHoursMinutes } from '@/lib/dashboard/format/time';
import { formatDateTimeShort } from '@/lib/dashboard/date/amsterdamDay';
import { useTabActions } from '@/lib/dashboard/actions/tabActions';
import CloseTabDialog from './CloseTabDialog';
import WriteOffDialog from './WriteOffDialog';
import type { TabDetailPayload } from '@/lib/dashboard/queries/tabs';
import { isOffBill } from '@/lib/orders/billTotal';
import { orderLineName } from '@/lib/orders/lineName';

const ERROR_KEYS = new Set(['invalid_body', 'reason_required', 'not_found', 'already_closed', 'rate_limited', 'db_error']);

type TabDetailProps = {
  payload: TabDetailPayload;
  now: Date;
  locale: 'nl' | 'en';
};

export default function TabDetail({ payload, now, locale }: TabDetailProps) {
  const t = useTranslations('dashboard.tabs');
  // Order type/status chip labels are the D3.1 order-status vocabulary — reused
  // rather than duplicated under dashboard.tabs.*.
  const tOrders = useTranslations('dashboard.orders');
  const { tab, orders } = payload;
  const { closeTabPaidAtTable, writeOffTab, pending, error } = useTabActions(tab.id);
  const [settleOpen, setSettleOpen] = useState(false);
  const [writeOffOpen, setWriteOffOpen] = useState(false);

  const isOpen = tab.status === 'open';
  const elapsed = formatElapsedHoursMinutes(tab.opened_at, now, locale);

  // Cancelled and refunded orders stay visible but are not on the bill.
  const totals = orders.filter((o) => !isOffBill(o.status)).reduce(
    (acc, o) => ({
      subtotal: acc.subtotal + o.subtotal_cents,
      vat: acc.vat + o.vat_cents,
      total: acc.total + o.total_cents,
    }),
    { subtotal: 0, vat: 0, total: 0 },
  );

  async function handleSettleConfirm() {
    const result = await closeTabPaidAtTable();
    if (result.ok) setSettleOpen(false);
  }

  async function handleWriteOffConfirm(reason: string) {
    const result = await writeOffTab(reason);
    if (result.ok) setWriteOffOpen(false);
  }

  return (
    <div className="flex flex-col gap-5">
      {!isOpen && (
        <div className="text-[13px] text-muted bg-paper rounded-row px-3 py-2">
          {tab.settlement === 'written_off'
            ? t('detail.closedBanner.writeOff', {
                date: tab.closed_at ? formatDateTimeShort(tab.closed_at, locale) : '—',
                name: tab.closed_by_display_name ?? '—',
              })
            : t('detail.closedBanner.settled', {
                date: tab.closed_at ? formatDateTimeShort(tab.closed_at, locale) : '—',
                name: tab.closed_by_display_name ?? '—',
              })}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span
          className="text-[30px] md:text-[34px] text-ink tf-display"
        >
          {t('card.table', { label: tab.table_label ?? '—' })}
        </span>
        <StatusChip tone={isOpen && now.getTime() - new Date(tab.opened_at).getTime() > 4 * 3600_000 ? 'warning' : 'neutral'} label={elapsed} />
      </div>
      <div
        className="tf-display -mt-2 text-[44px] text-ink"
      >
        {formatCents(tab.total_cents)}
      </div>

      <div>
        <h3
          className="text-[14px] text-muted mb-2 font-semibold"
        >
          {t('detail.orders')}
        </h3>
        <div className="flex flex-col gap-4">
          {orders.map((order) => {
            const statusMapping = getOrderStatusMapping(order.status);
            return (
              <div key={order.id} className={`flex flex-col gap-1.5 pb-3 border-b border-hairline last:border-0 last:pb-0 ${isOffBill(order.status) ? 'opacity-60' : ''}`}>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="tf-num rounded-full bg-paper px-3 py-1 text-[13px] font-semibold text-ink"
                  >
                    #{order.order_ref}
                  </span>
                  <StatusChip tone="neutral" label={tOrders(`type.${order.order_type}`)} />
                  <StatusChip tone={statusMapping.tone} label={tOrders(`status.${order.status}`)} />
                </div>
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="text-ink font-medium">
                      {item.quantity}× {orderLineName(item, locale)}
                    </span>
                    <span className="text-ink font-semibold">
                      {formatCents(item.line_total_cents)}
                    </span>
                  </div>
                ))}
                {order.guest_note && (
                  <p className="text-[12px] text-muted italic">{order.guest_note}</p>
                )}
                <div className="flex items-center justify-between text-[13px] text-muted pt-1">
                  <span>{t('detail.subtotal')}</span>
                  <span>{formatCents(order.subtotal_cents)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1 pt-3 border-t border-hairline">
        <div className="flex items-center justify-between text-[13px] text-muted">
          <span>{t('detail.subtotal')}</span>
          <span>{formatCents(totals.subtotal)}</span>
        </div>
        {totals.vat > 0 && (
          <div className="flex items-center justify-between text-[13px] text-muted">
            <span>{t('detail.vat')}</span>
            <span>{formatCents(totals.vat)}</span>
          </div>
        )}
        <div
          className="flex items-center justify-between text-[15px] text-ink pt-1 font-bold"
        >
          <span>{t('detail.total')}</span>
          <span>{formatCents(totals.total)}</span>
        </div>
      </div>

      {isOpen && (
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSettleOpen(true)}
              disabled={pending}
              data-testid="tab-detail-settle"
              className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink disabled:opacity-50 font-semibold"
            >
              {t('action.settle')}
            </button>
            <button
              type="button"
              onClick={() => setWriteOffOpen(true)}
              disabled={pending}
              data-testid="tab-detail-writeoff"
              className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-transparent text-danger ring-[1.5px] ring-inset ring-danger hover:bg-danger-bg disabled:opacity-50 font-semibold"
            >
              {t('action.writeOff')}
            </button>
          </div>
          {error && (
            <p className="text-[12px] text-danger" data-testid="tab-detail-action-error">
              {t(`error.${ERROR_KEYS.has(error) ? error : 'db_error'}`)}
            </p>
          )}
        </div>
      )}

      <CloseTabDialog
        open={settleOpen}
        onCancel={() => setSettleOpen(false)}
        onConfirm={handleSettleConfirm}
        pending={pending}
        totalCents={tab.total_cents}
        locale={locale}
      />
      <WriteOffDialog
        open={writeOffOpen}
        onCancel={() => setWriteOffOpen(false)}
        onConfirm={handleWriteOffConfirm}
        pending={pending}
        totalCents={tab.total_cents}
        locale={locale}
      />
    </div>
  );
}
