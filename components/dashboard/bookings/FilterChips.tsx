'use client';

import { useTranslations } from 'next-intl';
import FilterPill, { FILTER_ROW } from '@/components/dashboard/kit/FilterPill';
import type { BookingFilterKey } from '@/lib/dashboard/bookings/filters';
import { BOOKING_FILTER_KEYS } from '@/lib/dashboard/bookings/filters';

const LABEL_KEY: Record<BookingFilterKey, string> = {
  verwacht: 'expected',
  aangekomen: 'attended',
  geannuleerd: 'cancelled',
  no_show: 'noShow',
  deposit_pending: 'depositPending',
  upcoming: 'upcoming',
  payment_failed: 'paymentFailed',
};

type FilterChipsProps = {
  value: BookingFilterKey | null;
  onChange: (value: BookingFilterKey | null) => void;
  counts: Record<BookingFilterKey, number>;
};

export default function FilterChips({ value, onChange, counts }: FilterChipsProps) {
  const t = useTranslations('dashboard.bookings.filter');

  return (
    <div className={FILTER_ROW}>
      <FilterPill label={t('all')} active={value === null} onClick={() => onChange(null)} />
      {BOOKING_FILTER_KEYS.map((key) => (
        <FilterPill
          key={key}
          label={t(LABEL_KEY[key])}
          count={counts[key]}
          active={value === key}
          onClick={() => onChange(key)}
        />
      ))}
    </div>
  );
}
