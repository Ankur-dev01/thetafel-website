'use client';

import { useTranslations } from 'next-intl';
import { VAT_OPTIONS, isAlcoholVatMismatch } from '@/lib/dashboard/menu/vatRates';

type VatPickerProps = {
  value: number;
  onChange: (value: number) => void;
  /** Current tag selection — drives the alcohol warning, live as either side changes. */
  tags: string[];
  disabled?: boolean;
};

export default function VatPicker({ value, onChange, tags, disabled }: VatPickerProps) {
  const t = useTranslations('dashboard.menu.item.field.vat');
  const mismatch = isAlcoholVatMismatch(tags, value);

  return (
    <div>
      <span className="mb-2 block text-[14px] font-semibold text-ink">{t('label')}</span>
      <div className="flex h-12 gap-1 rounded-full bg-paper p-1 ring-1 ring-inset ring-hairline" role="radiogroup" aria-label={t('label')}>
        {VAT_OPTIONS.map((option) => {
          const active = value === option.value;
          return (
            <label
              key={option.value}
              className={
                'tafel-tap flex flex-1 cursor-pointer items-center justify-center rounded-full px-3 text-[14px] font-semibold transition-colors ' +
                (active ? 'bg-ink text-sheet' : 'text-ink hover:bg-sheet') +
                (disabled ? ' cursor-not-allowed opacity-60' : '')
              }
            >
              <input
                type="radio"
                name="vat-rate"
                value={option.value}
                checked={active}
                onChange={() => onChange(option.value)}
                disabled={disabled}
                data-testid={`vat-option-${option.value}`}
                className="sr-only"
              />
              {t(`option.${option.labelKey}`)}
            </label>
          );
        })}
      </div>
      {mismatch && (
        <p className="mt-2 rounded-row bg-ochre px-3.5 py-2.5 text-[13px] leading-snug text-ink" data-testid="vat-alcohol-warning">
          {t('warning.alcohol')}
        </p>
      )}
    </div>
  );
}
