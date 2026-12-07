'use client';

import { useTranslations } from 'next-intl';

export type DetailTabKey = 'overview' | 'history' | 'guest';

const TAB_KEYS: DetailTabKey[] = ['overview', 'history', 'guest'];

type DetailTabsProps = {
  active: DetailTabKey;
  onChange: (tab: DetailTabKey) => void;
};

/**
 * Phone-only three-tab strip (Overzicht / Historie / Gast). Purely local
 * state in the parent — tab selection is transient UI, not URL-owned (only
 * booking selection lives in the URL, per D2.1's contract).
 */
export default function DetailTabs({ active, onChange }: DetailTabsProps) {
  const t = useTranslations('dashboard.bookings.detail.tab');

  return (
    <div className="flex gap-1 rounded-full bg-paper p-1" role="tablist">
      {TAB_KEYS.map((key) => {
        const isActive = active === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(key)}
            className={
              'tafel-tap h-10 flex-1 rounded-full text-[14px] font-medium transition-colors ' +
              (isActive ? 'bg-ink text-sheet' : 'text-muted hover:text-ink')
            }
          >
            {t(key)}
          </button>
        );
      })}
    </div>
  );
}
