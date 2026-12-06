'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import Icon from '@/components/dashboard/kit/Icon';
import Illustration from '@/components/dashboard/kit/Illustration';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import TimelineRow, { type TimelineItem } from './TimelineRow';
import type { TodayBooking, TodayOrder } from '@/lib/dashboard/queries/today';

const PICKUP_TIMELINE_STATUSES = new Set(['pending', 'confirmed', 'preparing', 'ready']);

type TimelineProps = {
  bookings: TodayBooking[];
  orders: TodayOrder[];
  nowIso: string;
};

export default function Timeline({ bookings, orders, nowIso }: TimelineProps) {
  const t = useTranslations('dashboard.today');
  const now = new Date(nowIso);

  const items: TimelineItem[] = [
    ...bookings.map((b): TimelineItem => ({ kind: 'booking', at: new Date(b.slot_time), ref: b })),
    ...orders
      .filter(
        (o) =>
          o.order_type === 'takeaway' &&
          o.pickup_time !== null &&
          PICKUP_TIMELINE_STATUSES.has(o.status)
      )
      .map((o): TimelineItem => ({ kind: 'pickup', at: new Date(o.pickup_time as string), ref: o })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  const upcoming = items.filter((i) => i.at >= now);
  const past = items.filter((i) => i.at < now);

  const heading = (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="tf-display text-[36px] md:text-[44px]">{t('timeline.title')}</h2>
      {upcoming.length > 0 && (
        <span className="tf-num mb-1 inline-flex h-8 items-center rounded-full bg-ink px-3 text-[13px] text-sheet">
          {upcoming.length}
        </span>
      )}
    </div>
  );

  if (upcoming.length === 0 && past.length === 0) {
    return (
      <section className="rounded-block bg-paper p-4 md:p-6">
        {heading}
        <div className="flex flex-col items-center px-2 pb-4 pt-2 text-center">
          <Illustration name="table" width={190} />
          <h3 className="tf-display mt-5 text-[28px] md:text-[32px]">{t('timeline.empty.title')}</h3>
          <p className="mt-2 max-w-[380px] text-[15px] leading-relaxed text-muted">{t('timeline.empty.body')}</p>
          <Link href="/dashboard/bookings?walkin=1" className={buttonClasses({ variant: 'accent', className: 'mt-6' })}>
            {t('timeline.empty.action')}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-block bg-paper p-4 md:p-6">
      {heading}
      <div className="flex flex-col gap-2">
        {upcoming.map((item) => (
          <TimelineRow key={`${item.kind}-${item.ref.id}`} item={item} />
        ))}
      </div>

      {past.length > 0 && (
        <details className="group mt-4">
          <summary className="tafel-tap inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-full bg-sheet px-4 text-[14px] font-medium text-ink [&::-webkit-details-marker]:hidden">
            <Icon name="chevR" size={16} className="transition-transform group-open:rotate-90" />
            {t('timeline.past', { count: past.length })}
          </summary>
          <div className="mt-2 flex flex-col gap-2 opacity-80">
            {past.map((item) => (
              <TimelineRow key={`${item.kind}-${item.ref.id}`} item={item} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
