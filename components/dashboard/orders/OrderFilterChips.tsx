'use client';

import { useTranslations } from 'next-intl';
import FilterPill, { FILTER_ROW } from '@/components/dashboard/kit/FilterPill';

export type OrderTypeFilter = 'all' | 'qr' | 'takeaway';

type OrderFilterChipsProps = {
  value: OrderTypeFilter;
  onChange: (value: OrderTypeFilter) => void;
  counts: Record<OrderTypeFilter, number>;
};

const KEYS: OrderTypeFilter[] = ['all', 'qr', 'takeaway'];

export default function OrderFilterChips({ value, onChange, counts }: OrderFilterChipsProps) {
  const t = useTranslations('dashboard.orders.filter');

  return (
    <div className={FILTER_ROW}>
      {KEYS.map((key) => (
        <FilterPill key={key} label={t(key)} count={counts[key]} active={value === key} onClick={() => onChange(key)} />
      ))}
    </div>
  );
}
