'use client';

import { useTranslations } from 'next-intl';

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
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible">
      {KEYS.map((key) => {
        const count = counts[key];
        const active = value === key;
        const name = `${t(key)}${count > 0 ? ` (${count})` : ''}`;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-label={name}
            aria-pressed={active}
            className={`tafel-tap inline-flex h-11 flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-4 text-[15px] font-medium transition-colors ${
              count > 0 ? 'pr-1.5' : 'pr-4'
            } ${active ? 'bg-ink text-sheet' : 'bg-paper text-ink hover:bg-peach/60'}`}
          >
            {t(key)}
            {count > 0 && (
              <span
                aria-hidden
                className={`tf-num inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[13px] ${
                  active ? 'bg-tf-orange text-ink' : 'bg-sheet text-ink'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
