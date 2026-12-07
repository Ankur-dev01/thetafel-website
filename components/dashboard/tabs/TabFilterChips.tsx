'use client';

import { useTranslations } from 'next-intl';
import FilterPill, { FILTER_ROW } from '@/components/dashboard/kit/FilterPill';

export type TabFilter = 'all' | 'stale';

type TabFilterChipsProps = {
  value: TabFilter;
  onChange: (value: TabFilter) => void;
  counts: Record<TabFilter, number>;
};

const KEYS: TabFilter[] = ['all', 'stale'];

export default function TabFilterChips({ value, onChange, counts }: TabFilterChipsProps) {
  const t = useTranslations('dashboard.tabs.filter');

  return (
    <div className={FILTER_ROW}>
      {KEYS.map((key) => (
        <FilterPill
          key={key}
          label={t(key)}
          count={counts[key]}
          active={value === key}
          onClick={() => onChange(key)}
          testId={`tabs-filter-${key}`}
        />
      ))}
    </div>
  );
}
