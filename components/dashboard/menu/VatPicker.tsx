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
      <span
        className="block text-[14px] text-muted mb-1 font-semibold"
      >
        {t('label')}
      </span>
      <div className="flex gap-2">
        {VAT_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={
              'tafel-tap flex-1 flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ' +
              (value === option.value ? 'border-tf-orange bg-ochre/30' : 'border-hairline bg-paper')
            }
          >
            <input
              type="radio"
              name="vat-rate"
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              disabled={disabled}
              data-testid={`vat-option-${option.value}`}
              className="w-4 h-4 accent-tf-orange"
            />
            <span className="text-[14px] text-ink font-medium">
              {t(`option.${option.labelKey}`)}
            </span>
          </label>
        ))}
      </div>
      {mismatch && (
        <p className="mt-1.5 text-[12px] text-tf-orange-text" data-testid="vat-alcohol-warning">
          {t('warning.alcohol')}
        </p>
      )}
    </div>
  );
}
