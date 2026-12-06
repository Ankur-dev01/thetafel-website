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
    `tafel-tap inline-flex h-11 items-center justify-center gap-2 px-4 rounded-full text-[15px] transition-colors ${active ? 'bg-ink text-sheet' : 'bg-paper text-ink hover:bg-peach/60'}`;

  return (
    <div className="flex flex-col gap-2" data-testid="insights-range">
      <div className="flex flex-wrap gap-2">
        {(['7', '30', '90'] as const).map((n) => (
          <button key={n} type="button" onClick={() => { setShowCustom(false); go({ range: n }); }} className={`${chip(preset === n)} font-medium`} data-testid={`range-${n}`} aria-pressed={preset === n}>
            {t('days', { n })}
          </button>
        ))}
        <button type="button" onClick={() => setShowCustom(true)} className={`${chip(preset === 'custom' || showCustom)} font-medium`} data-testid="range-custom" aria-pressed={preset === 'custom'}>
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
              <span className="block text-[13px] text-muted mb-1 font-semibold">{t(k)}</span>
              <input
                type="date"
                value={custom[k]}
                max={maxDate}
                onChange={(e) => setCustom((c) => ({ ...c, [k]: e.target.value }))}
                data-testid={`range-${k}`}
                className="h-12 rounded-field border-[1.5px] border-hairline bg-paper px-4 text-[15px] text-ink outline-none transition-colors focus:border-ink"
              />
            </label>
          ))}
          <button type="submit" className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink font-semibold" data-testid="range-apply">
            {t('apply')}
          </button>
          <span className="text-[13px] text-muted pb-2.5 font-light">
            {t('max')}
          </span>
        </form>
      )}
    </div>
  );
}
