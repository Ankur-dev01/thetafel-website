'use client';

import { useCallback, useMemo } from 'react';
import { useRouter, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePolling } from '@/lib/dashboard/usePolling';
import DisconnectedStrip from '@/components/dashboard/ui/DisconnectedStrip';
import EmptyState from '@/components/dashboard/ui/EmptyState';
import DetailPanel from '@/components/dashboard/ui/DetailPanel';
import DetailSheet from '@/components/dashboard/ui/DetailSheet';
import { Plate } from '@/components/dashboard/icons';
import OrderFilterChips, { type OrderTypeFilter } from './OrderFilterChips';
import OrderCard from './OrderCard';
import OrderDetail from './OrderDetail';
import { useOrderChime } from './useOrderChime';
import type { OrdersPayload, OrderDetailPayload, OrderListRow } from '@/lib/dashboard/queries/orders';

const DEFAULT_POLL_MS = 30_000;

type OrdersClientProps = {
  initial: OrdersPayload;
  restaurantId: string;
  locale: 'nl' | 'en';
  initialType: OrderTypeFilter;
  selectedOrder: OrderDetailPayload | null;
};

async function fetchOrdersPayload(): Promise<OrdersPayload> {
  const res = await fetch('/api/dashboard/orders', { cache: 'no-store' });
  if (!res.ok) throw new Error(`orders fetch failed: ${res.status}`);
  return res.json();
}

function matchesType(order: OrderListRow, type: OrderTypeFilter): boolean {
  if (type === 'all') return true;
  return order.order_type === type;
}

export default function OrdersClient({
  initial,
  restaurantId,
  locale,
  initialType,
  selectedOrder,
}: OrdersClientProps) {
  void restaurantId;
  const t = useTranslations('dashboard.orders');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pollMsParam = searchParams.get('pollMs');
  const intervalMs =
    process.env.NODE_ENV !== 'production' && pollMsParam ? Number(pollMsParam) : DEFAULT_POLL_MS;

  const chime = useOrderChime({ initialMaxCreatedAt: initial.server_max_created_at });

  const handleData = useCallback(
    (data: OrdersPayload) => {
      chime.check(data.server_max_created_at, data.active.length);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const { data, isDisconnected, retry } = usePolling<OrdersPayload>(fetchOrdersPayload, {
    intervalMs,
    onData: handleData,
  });

  const payload = data ?? initial;
  const now = new Date(payload.now_iso);

  function pushParams(next: { type?: OrderTypeFilter }) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.type !== undefined) {
      if (next.type === 'all') params.delete('type');
      else params.set('type', next.type);
    }
    // Old links may still carry ?tab=completed from the removed phone tabs.
    params.delete('tab');
    params.delete('order');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function closeDetail() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('order');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  const filteredActive = useMemo(
    () => payload.active.filter((o) => matchesType(o, initialType)),
    [payload.active, initialType],
  );
  const filteredCompleted = useMemo(
    () => payload.completedToday.filter((o) => matchesType(o, initialType)),
    [payload.completedToday, initialType],
  );

  // Chip counts cover every order the chip shows — active and finished
  // today — so "Alle (n)" matches the cards on screen.
  const counts = useMemo(() => {
    const all = [...payload.active, ...payload.completedToday];
    return {
      all: all.length,
      qr: all.filter((o) => o.order_type === 'qr').length,
      takeaway: all.filter((o) => o.order_type === 'takeaway').length,
    };
  }, [payload.active, payload.completedToday]);

  const headingClass = 'text-[13px] text-[#6f6353] uppercase tracking-[0.08em] py-2';
  const headingStyle = { fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 600 } as const;

  const activeSection = (
    <section className="flex flex-col gap-2.5" data-testid="orders-active-section">
      <h2 className={headingClass} style={headingStyle}>
        {t('section.active', { count: filteredActive.length })}
      </h2>
      {filteredActive.length === 0 ? (
        <EmptyState
          illustration={<Plate width={48} height={48} />}
          heading={t('empty.active.title')}
          body={t('empty.active.body')}
        />
      ) : (
        filteredActive.map((order) => <OrderCard key={order.id} order={order} now={now} locale={locale} />)
      )}
    </section>
  );

  // Finished-today orders are always shown — never behind a collapsed
  // disclosure or a separate phone tab — so the "Alle" filter really shows
  // every order of the day.
  const completedSection = (
    <section className="flex flex-col gap-2.5" data-testid="orders-completed-section">
      <h2 className={headingClass} style={headingStyle}>
        {t('section.completed', { count: filteredCompleted.length })}
      </h2>
      {filteredCompleted.length === 0 ? (
        <p className="text-[13px] text-[#8c8577] px-1">{t('empty.completed')}</p>
      ) : (
        filteredCompleted.map((order) => <OrderCard key={order.id} order={order} now={now} locale={locale} />)
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-4 pt-2">
      {isDisconnected && <DisconnectedStrip onRetry={retry} locale={locale} />}

      <OrderFilterChips value={initialType} onChange={(type) => pushParams({ type })} counts={counts} />

      <div>
        <div className="md:grid md:grid-cols-2 md:gap-6 flex flex-col gap-6">
          {activeSection}
          {completedSection}
        </div>

        {selectedOrder && (
          <>
            <div className="hidden md:block" data-testid="order-detail-desktop">
              <DetailPanel title={`#${selectedOrder.order.order_ref}`} onClose={closeDetail}>
                <OrderDetail payload={selectedOrder} locale={locale} />
              </DetailPanel>
            </div>
            <div className="md:hidden" data-testid="order-detail-phone">
              <DetailSheet open onClose={closeDetail} title={`#${selectedOrder.order.order_ref}`}>
                <OrderDetail payload={selectedOrder} locale={locale} />
              </DetailSheet>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
