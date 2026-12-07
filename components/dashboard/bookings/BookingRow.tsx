'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import StatusChip, { type StatusTone } from '@/components/dashboard/ui/StatusChip';
import Icon from '@/components/dashboard/kit/Icon';
import { formatWallClockAmsterdam } from '@/lib/dashboard/format/time';
import type { DayBooking } from '@/lib/dashboard/bookings/types';

const STATUS_TONE: Record<DayBooking['status'], StatusTone> = {
  pending: 'warning',
  confirmed: 'warning',
  attended: 'success',
  cancelled: 'neutral',
  no_show: 'danger',
};

type BookingRowProps = {
  booking: DayBooking;
};

export default function BookingRow({ booking }: BookingRowProps) {
  const t = useTranslations('dashboard.bookings');
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const params = new URLSearchParams(searchParams.toString());
  params.set('booking', booking.id);
  const href = `${pathname}?${params.toString()}`;

  const subMeta = `${booking.party_size} · ${booking.zone_name ?? '—'} · ${
    booking.table_labels.length > 0 ? booking.table_labels.join(', ') : '—'
  }`;

  const quiet = booking.status === 'cancelled' || booking.status === 'no_show';

  return (
    <Link href={href} className="tafel-tap group block rounded-row">
      <div
        className={`flex flex-wrap items-center gap-3 rounded-row bg-paper p-2.5 pr-4 transition-colors group-hover:bg-paper/70 md:flex-nowrap md:gap-4 ${quiet ? 'opacity-70' : ''}`}
      >
        <div className="tf-num flex h-14 w-[72px] flex-shrink-0 items-center justify-center rounded-[16px] bg-sheet text-[18px] text-ink">
          {formatWallClockAmsterdam(booking.slot_time)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`truncate text-[16px] font-semibold text-ink ${quiet ? 'line-through decoration-1' : ''}`}>
              {booking.guest_anonymised ? t('anonymisedGuest') : booking.guest_name || '—'}
            </span>
            {booking.source === 'walk_in' && <StatusChip tone="neutral" label={t('source.walkin')} />}
          </div>
          <div className="flex items-center gap-1.5 truncate text-[14px] text-muted">
            <Icon name="guests" size={15} className="flex-shrink-0" />
            <span className="truncate">{subMeta}</span>
          </div>
        </div>
        <div className="flex flex-shrink-0 basis-full items-center gap-1.5 pl-[84px] md:basis-auto md:flex-col md:items-end md:pl-0">
          <StatusChip tone={STATUS_TONE[booking.status]} label={t(`status.${booking.status}`)} />
          {booking.deposit_state === 'pending' && (
            <StatusChip tone="warning" icon={<Icon name="euro" size={13} />} label={t('deposit.pending')} />
          )}
        </div>
      </div>
    </Link>
  );
}
