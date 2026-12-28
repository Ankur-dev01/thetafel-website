'use client';

import { useTranslations } from 'next-intl';
import StatusChip, { type StatusTone } from '@/components/dashboard/ui/StatusChip';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import { formatWallClockAmsterdam } from '@/lib/dashboard/format/time';
import type { TodayBooking, TodayOrder } from '@/lib/dashboard/queries/today';

export type TimelineItem =
  | { kind: 'booking'; at: Date; ref: TodayBooking }
  | { kind: 'pickup'; at: Date; ref: TodayOrder };

const BOOKING_STATUS_TONE: Record<TodayBooking['status'], StatusTone> = {
  pending: 'neutral',
  confirmed: 'warning',
  attended: 'success',
};

const PICKUP_STATUS_TONE: Record<'pending' | 'confirmed' | 'preparing' | 'ready', StatusTone> = {
  pending: 'neutral',
  confirmed: 'neutral',
  preparing: 'warning',
  ready: 'success',
};

type TimelineRowProps = {
  item: TimelineItem;
};

const ROW = 'flex flex-wrap items-center gap-3 rounded-row bg-sheet p-2.5 pr-3 md:flex-nowrap md:gap-4';
const TIME = 'tf-num flex h-14 w-[72px] flex-shrink-0 items-center justify-center rounded-[16px] bg-paper text-[18px] text-ink';
const ACTIONS = 'flex basis-full items-center gap-2 pl-[84px] md:basis-auto md:flex-shrink-0 md:pl-0';
const STUB = buttonClasses({ variant: 'outline', size: 'sm', className: 'flex-shrink-0' });

export default function TimelineRow({ item }: TimelineRowProps) {
  const t = useTranslations('dashboard.today');

  if (item.kind === 'booking') {
    const b = item.ref;
    const subMeta = `${t('timelineParty', { count: b.party_size })} · ${b.zone_name ?? '—'} · ${
      b.table_labels.length > 0 ? b.table_labels.join(', ') : t('timelineNoTable')
    }`;

    return (
      <div className={ROW}>
        <div className={TIME}>{formatWallClockAmsterdam(b.slot_time)}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-[16px] font-semibold text-ink">
              {b.guest_anonymised ? t('anonymisedGuest') : b.guest_name || '—'}
            </span>
            {b.source === 'walk_in' && <StatusChip tone="neutral" label={t('walkinChip')} />}
          </div>
          <div className="truncate text-[14px] text-muted">{subMeta}</div>
          {b.deposit_paid_cents !== null && (
            <div className="mt-0.5 text-[13px] font-medium text-tf-orange-text" data-testid="timeline-deposit-deduct">
              {t('depositDeduct', {
                amount: new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(
                  b.deposit_paid_cents / 100,
                ),
              })}
            </div>
          )}
        </div>
        <div className={ACTIONS}>
        <StatusChip tone={BOOKING_STATUS_TONE[b.status]} label={t(`status.booking.${b.status}`)} />
        {b.status === 'confirmed' && (
          <button
            type="button"
            disabled
            title={t('action.comingSoonTooltip')}
            data-testid="timeline-mark-attended-stub"
            className={STUB}
          >
            {t('action.markAttended')}
          </button>
        )}
        </div>
      </div>
    );
  }

  const o = item.ref;
  const pickupStatus = o.status as 'pending' | 'confirmed' | 'preparing' | 'ready';
  const statusKey =
    pickupStatus === 'preparing' ? 'preparing' : pickupStatus === 'ready' ? 'ready' : 'received';

  return (
    <div className={ROW}>
      <div className={`${TIME} relative`}>
        {o.pickup_time ? formatWallClockAmsterdam(o.pickup_time) : '—'}
        <span className="absolute -right-1.5 -top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-tf-orange text-ink">
          <Icon name="bag" size={13} strokeWidth={2} />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[16px] font-semibold text-ink">{t('timelinePickup', { ref: o.order_ref })}</div>
        <div className="truncate text-[14px] text-muted">
          {o.guest_anonymised ? t('anonymisedGuest') : o.guest_name ?? '—'}
        </div>
        <div className="truncate text-[13px] text-muted">
          {t('timelinePickupTime', { time: o.pickup_time ? formatWallClockAmsterdam(o.pickup_time) : '—' })}
        </div>
      </div>
      <div className={ACTIONS}>
      <StatusChip tone={PICKUP_STATUS_TONE[pickupStatus]} label={t(`status.pickup.${statusKey}`)} />
      {pickupStatus === 'preparing' && (
        <button
          type="button"
          disabled
          title={t('action.comingSoonTooltip')}
          data-testid="timeline-mark-ready-stub"
          className={STUB}
        >
          {t('action.markReady')}
        </button>
      )}
      {pickupStatus === 'ready' && (
        <button
          type="button"
          disabled
          title={t('action.comingSoonTooltip')}
          data-testid="timeline-picked-up-stub"
          className={STUB}
        >
          {t('action.pickedUp')}
        </button>
      )}
      </div>
    </div>
  );
}
