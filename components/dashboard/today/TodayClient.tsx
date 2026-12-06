'use client';

import { useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePolling } from '@/lib/dashboard/usePolling';
import { useRealtimeRefresh } from '@/lib/dashboard/useRealtimeRefresh';
import DisconnectedStrip from '@/components/dashboard/ui/DisconnectedStrip';
import AlertStrip from './AlertStrip';
import StatTileRow from './StatTileRow';
import Timeline from './Timeline';
import OrderQueueSnapshot from './OrderQueueSnapshot';
import type { TodayPayload } from '@/lib/dashboard/queries/today';

// Realtime triggers an immediate refetch on any order/booking/tab change;
// the poll is the safety net, faster while Realtime is down.
const LIVE_POLL_MS = 60_000;
const FALLBACK_POLL_MS = 15_000;

type TodayClientProps = {
  initial: TodayPayload;
  restaurantId: string;
  locale: 'nl' | 'en';
  todayAmsterdamCivilDate: string;
};

async function fetchTodayPayload(): Promise<TodayPayload> {
  const res = await fetch('/api/dashboard/today', { cache: 'no-store' });
  if (!res.ok) throw new Error(`today fetch failed: ${res.status}`);
  return res.json();
}

export default function TodayClient({
  initial,
  restaurantId,
  locale,
  todayAmsterdamCivilDate,
}: TodayClientProps) {
  const t = useTranslations('dashboard.today');

  // Test-only interval override so the D1.1 Playwright disconnect test
  // doesn't have to wait 3×60s for the backoff sequence. Never active in
  // production — see tests/e2e/dashboard/vandaag.spec.ts.
  const searchParams = useSearchParams();
  const pollMsParam = searchParams.get('pollMs');
  const live = useRealtimeRefresh(restaurantId, ['orders', 'bookings', 'tabs']);
  const intervalMs =
    process.env.NODE_ENV !== 'production' && pollMsParam
      ? Number(pollMsParam)
      : live
        ? LIVE_POLL_MS
        : FALLBACK_POLL_MS;

  const handleData = useCallback((_data: TodayPayload) => {
    // usePolling already stores the latest payload in `data`; nothing extra
    // to do here today. Kept as an explicit no-op hook point for D1.2/D1.3,
    // which will react to alert/pause changes arriving via this same poll.
  }, []);

  const { data, isDisconnected, retry } = usePolling<TodayPayload>(fetchTodayPayload, {
    intervalMs,
    seed: initial,
    onData: handleData,
  });

  const payload = data ?? initial;

  const dateLabel = new Intl.DateTimeFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Amsterdam',
  }).format(new Date(payload.now_iso));

  return (
    <div className="flex flex-col gap-4 pt-2 md:gap-5">
      {isDisconnected && <DisconnectedStrip onRetry={retry} locale={locale} />}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 pt-2">
        <h1 className="tf-display text-[48px] md:text-[64px]">{t('title')}</h1>
        <span className="tf-num mb-1.5 text-[14px] text-muted first-letter:uppercase">{dateLabel}</span>
      </div>
      <AlertStrip
        alerts={payload.alerts}
        locale={locale}
        todayAmsterdamCivilDate={todayAmsterdamCivilDate}
      />
      <StatTileRow tiles={payload.tiles} />
      <div className="flex flex-col gap-4 md:gap-5 xl:flex-row xl:items-start">
        <div className="min-w-0 xl:flex-[1.6]">
          <Timeline bookings={payload.bookings} orders={payload.orders} nowIso={payload.now_iso} />
        </div>
        <QueueColumn orders={payload.orders} nowIso={payload.now_iso} locale={locale} />
      </div>
    </div>
  );
}

function QueueColumn(props: { orders: TodayPayload['orders']; nowIso: string; locale: 'nl' | 'en' }) {
  // The snapshot renders nothing when no order is active; the wrapper must
  // collapse with it so the timeline takes the full width.
  return (
    <div className="min-w-0 empty:hidden xl:flex-1">
      <OrderQueueSnapshot {...props} />
    </div>
  );
}
