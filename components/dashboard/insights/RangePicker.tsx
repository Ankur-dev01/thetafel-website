'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/routing';

type Props = { preset: '7' | '30' | '90' | 'custom'; from: string; to: string; maxDate: string };

const label = { fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 600 } as const;

export default function RangePicker({ preset, from, to, maxDate }: Props) {
  const t = useTranslations('dashboard.insights.range');
  const router = useRouter();
  const pathname = usePathname();
  const [custom, setCustom] = useState({ from, to });
  const [showCustom, setShowCustom] = useState(preset === 'custom');

  function go(params: Record<string, string>) {
    router.push(`${pathname}?${new URLSearchParams(params).toString()}`);
  }

  const chip = (active: boolean) =>
    `tafel-tap inline-flex h-10 items-center justify-center gap-2 px-4 rounded-full text-[14px] ${active ? 'bg-tf-orange text-ink' : 'bg-paper text-muted'}`;

  return (
    <div className="flex flex-col gap-2" data-testid="insights-range">
      <div className="flex flex-wrap gap-2">
        {(['7', '30', '90'] as const).map((n) => (
          <button key={n} type="button" onClick={() => { setShowCustom(false); go({ range: n }); }} className={`${chip(preset === n)} font-semibold`} data-testid={`range-${n}`} aria-pressed={preset === n}>
            {t('days', { n })}
          </button>
        ))}
        <button type="button" onClick={() => setShowCustom(true)} className={`${chip(preset === 'custom' || showCustom)} font-semibold`} data-testid="range-custom" aria-pressed={preset === 'custom'}>
          {t('custom')}
        </button>
      </div>
      {showCustom && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (custom.from && custom.to) go({ range: 'custom', from: custom.from, to: custom.to });
          }}
        >
          {(['from', 'to'] as const).map((k) => (
            <label key={k} className="block">
              <span className="block text-[11px] text-muted mb-1 font-semibold">{t(k)}</span>
              <input
                type="date"
                value={custom[k]}
                max={maxDate}
                onChange={(e) => setCustom((c) => ({ ...c, [k]: e.target.value }))}
                data-testid={`range-${k}`}
                className="rounded-[10px] border border-hairline bg-paper px-3 py-2 text-[14px] text-ink"
              />
            </label>
          ))}
          <button type="submit" className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink font-semibold" data-testid="range-apply">
            {t('apply')}
          </button>
          <span className="text-[11px] text-muted pb-2.5 font-light">
            {t('max')}
          </span>
        </form>
      )}
    </div>
  );
}
