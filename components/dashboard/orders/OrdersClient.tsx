'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePolling } from '@/lib/dashboard/usePolling';
import { useRealtimeRefresh } from '@/lib/dashboard/useRealtimeRefresh';
import { OrderSyncContext, type OrderSync } from '@/lib/dashboard/actions/orderSyncContext';
import type { OrderStatus } from '@/lib/orders/transitionOrderStatus';
import DisconnectedStrip from '@/components/dashboard/ui/DisconnectedStrip';
import EmptyState from '@/components/dashboard/ui/EmptyState';
import DetailPanel from '@/components/dashboard/ui/DetailPanel';
import DetailSheet from '@/components/dashboard/ui/DetailSheet';
import Illustration from '@/components/dashboard/kit/Illustration';
import OrderFilterChips, { type OrderTypeFilter } from './OrderFilterChips';
import OrderCard from './OrderCard';
import OrderDetail from './OrderDetail';
import { useOrderChime } from './useOrderChime';
import type { OrdersPayload, OrderDetailPayload, OrderListRow } from '@/lib/dashboard/queries/orders';

// Realtime pushes every change within about a second; polling is only the
// safety net. While Realtime is down, poll fast so a change made in the
// app still shows within seconds rather than the old 30s.
const LIVE_POLL_MS = 30_000;
const FALLBACK_POLL_MS = 8_000;

type Optimistic = { to: OrderStatus; settled: boolean };

/** A list row as rendered: `syncing` while an optimistic status awaits the server. */
export type LiveOrderRow = OrderListRow & { syncing?: boolean };
type LivePayload = Omit<OrdersPayload, 'active' | 'completedToday'> & {
  active: LiveOrderRow[];
  completedToday: LiveOrderRow[];
};
export type LiveOrderDetail = Omit<OrderDetailPayload, 'order'> & {
  order: OrderDetailPayload['order'] & { syncing?: boolean };
};

type OrdersClientProps = {
  initial: OrdersPayload;
  restaurantId: string;
  locale: 'nl' | 'en';
  initialType: OrderTypeFilter;
  selectedOrder: OrderDetailPayload | null;
  /** Role may cancel an order (owner/manager/service). */
  canCancel: boolean;
  /** Role may refund an order (owner/manager). */
  canRefund: boolean;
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
  canCancel,
  canRefund,
}: OrdersClientProps) {
  const t = useTranslations('dashboard.orders');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pollMsParam = searchParams.get('pollMs');
  const live = useRealtimeRefresh(restaurantId, ['orders', 'tabs']);
  const intervalMs =
    process.env.NODE_ENV !== 'production' && pollMsParam
      ? Number(pollMsParam)
      : live
        ? LIVE_POLL_MS
        : FALLBACK_POLL_MS;

  const chime = useOrderChime({ initialActiveIds: initial.active.map((o) => o.id) });

  // Instant feedback for the advance buttons (see orderSyncContext.ts).
  const [optimistic, setOptimistic] = useState<Record<string, Optimistic>>({});
  const optimisticRef = useRef(optimistic);
  useEffect(() => {
    optimisticRef.current = optimistic;
  }, [optimistic]);

  const sync = useMemo<OrderSync>(
    () => ({
      begin: (orderId, to) => setOptimistic((prev) => ({ ...prev, [orderId]: { to, settled: false } })),
      succeed: (orderId) =>
        setOptimistic((prev) => (prev[orderId] ? { ...prev, [orderId]: { ...prev[orderId], settled: true } } : prev)),
      fail: (orderId) =>
        setOptimistic((prev) => {
          if (!prev[orderId]) return prev;
          const next = { ...prev };
          delete next[orderId];
          return next;
        }),
    }),
    [],
  );

  const handleData = useCallback(
    (data: OrdersPayload) => {
      chime.check(data.active.map((o) => o.id));
      // Fresh server data is in: confirmed optimistic statuses are now real.
      if (Object.values(optimisticRef.current).some((o) => o.settled)) {
        setOptimistic((prev) => {
          const next: Record<string, Optimistic> = {};
          for (const [id, o] of Object.entries(prev)) if (!o.settled) next[id] = o;
          return next;
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const { data, isDisconnected, retry } = usePolling<OrdersPayload>(fetchOrdersPayload, {
    intervalMs,
    seed: initial,
    onData: handleData,
  });

  const serverPayload = data ?? initial;
  const payload = useMemo<LivePayload>(() => {
    if (Object.keys(optimistic).length === 0) return serverPayload;
    const apply = (o: OrderListRow): LiveOrderRow =>
      optimistic[o.id] ? { ...o, status: optimistic[o.id].to, syncing: true } : o;
    return {
      ...serverPayload,
      active: serverPayload.active.map(apply),
      completedToday: serverPayload.completedToday.map(apply),
    };
  }, [serverPayload, optimistic]);
  const now = new Date(payload.now_iso);

  // The detail panel's order comes from the server render (?order=...);
  // overlay the live list row's status fields so it moves together with the
  // card instead of waiting for the slower full-page refresh.
  const detail = useMemo<LiveOrderDetail | null>(() => {
    if (!selectedOrder) return null;
    const row =
      payload.active.find((o) => o.id === selectedOrder.order.id) ??
      payload.completedToday.find((o) => o.id === selectedOrder.order.id);
    if (!row) return selectedOrder;
    return {
      ...selectedOrder,
      order: {
        ...selectedOrder.order,
        status: row.status,
        next_status: row.next_status,
        payment_status: row.payment_status,
        awaits_tab_close: row.awaits_tab_close,
        syncing: row.syncing,
      },
    };
  }, [selectedOrder, payload]);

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

  const headingClass = 'tf-display px-1 pb-1 pt-2 text-[28px] md:text-[34px]';

  const activeSection = (
    <section className="flex flex-col gap-3" data-testid="orders-active-section">
      <h2 className={headingClass}>
        {t('section.active', { count: filteredActive.length })}
      </h2>
      {filteredActive.length === 0 ? (
        <EmptyState
          illustration={<Illustration name="plate" width={170} />}
          heading={t('empty.active.title')}
          body={t('empty.active.body')}
        />
      ) : (
        <div className="tf-stagger grid gap-3 xl:grid-cols-2">
          {filteredActive.map((order) => (
            <OrderCard key={order.id} order={order} now={now} locale={locale} />
          ))}
        </div>
      )}
    </section>
  );

  // Finished-today orders are always shown — never behind a collapsed
  // disclosure or a separate phone tab — so the "Alle" filter really shows
  // every order of the day.
  const completedSection = (
    <section className="flex flex-col gap-3" data-testid="orders-completed-section">
      <h2 className={`${headingClass} text-muted`}>
        {t('section.completed', { count: filteredCompleted.length })}
      </h2>
      {filteredCompleted.length === 0 ? (
        <p className="rounded-row border-2 border-dashed border-hairline px-5 py-6 text-center text-[15px] text-muted">
          {t('empty.completed')}
        </p>
      ) : (
        filteredCompleted.map((order) => <OrderCard key={order.id} order={order} now={now} locale={locale} />)
      )}
    </section>
  );

  return (
    <OrderSyncContext.Provider value={sync}>
    <div className="flex flex-col gap-4 pt-2">
      {isDisconnected && <DisconnectedStrip onRetry={retry} locale={locale} />}

      <OrderFilterChips value={initialType} onChange={(type) => pushParams({ type })} counts={counts} />

      <div>
        <div className="flex flex-col gap-6 md:grid md:grid-cols-2 md:items-start md:gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          {activeSection}
          {completedSection}
        </div>

        {detail && (
          <>
            <div className="hidden md:block">
              <DetailPanel testId="order-detail-desktop" title={`#${detail.order.order_ref}`} onClose={closeDetail}>
                <OrderDetail payload={detail} locale={locale} canCancel={canCancel} canRefund={canRefund} />
              </DetailPanel>
            </div>
            <div className="md:hidden">
              <DetailSheet testId="order-detail-phone" open onClose={closeDetail} title={`#${detail.order.order_ref}`}>
                <OrderDetail payload={detail} locale={locale} canCancel={canCancel} canRefund={canRefund} />
              </DetailSheet>
            </div>
          </>
        )}
      </div>
    </div>
    </OrderSyncContext.Provider>
  );
}
