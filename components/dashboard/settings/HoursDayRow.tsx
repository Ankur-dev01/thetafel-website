'use client';

import type { DayConfig } from '@/lib/dashboard/queries/availability';

type HoursDayRowProps = {
  label: string;
  config: DayConfig;
  onChange: (next: DayConfig) => void;
  disabled: boolean;
  error?: string | null;
  testIdPrefix: string;
  closedLabel: string;
  openLabel: string;
  closeLabel: string;
  closesNextDayLabel: string;
  tagBrunchLabel: string;
  tagLunchLabel: string;
  tagDinnerLabel: string;
};

const timeClass =
  'tf-num h-11 w-[96px] rounded-[14px] border-[1.5px] border-transparent bg-paper px-2 text-center text-[15px] text-ink outline-none transition-colors focus:border-ink disabled:opacity-50';

export default function HoursDayRow({
  label,
  config,
  onChange,
  disabled,
  error,
  testIdPrefix,
  closedLabel,
  openLabel,
  closeLabel,
  closesNextDayLabel,
  tagBrunchLabel,
  tagLunchLabel,
  tagDinnerLabel,
}: HoursDayRowProps) {
  const closesNextDay =
    config.enabled && config.openTime !== '' && config.closeTime !== '' && config.closeTime < config.openTime;

  const tags: { key: 'tagBrunch' | 'tagLunch' | 'tagDinner'; label: string; testId: string }[] = [
    { key: 'tagBrunch', label: tagBrunchLabel, testId: `${testIdPrefix}-tag-brunch` },
    { key: 'tagLunch', label: tagLunchLabel, testId: `${testIdPrefix}-tag-lunch` },
    { key: 'tagDinner', label: tagDinnerLabel, testId: `${testIdPrefix}-tag-dinner` },
  ];

  return (
    <div className="border-b border-hairline py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {/* Open/closed switch. The input itself stays a "closed" checkbox
            (checked = closed); the drawn switch shows ON while open. */}
        <label className="tafel-tap flex w-[200px] flex-shrink-0 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={!config.enabled}
            onChange={(e) => onChange({ ...config, enabled: !e.target.checked })}
            disabled={disabled}
            data-testid={`${testIdPrefix}-closed`}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={[
              'relative h-8 w-[52px] flex-none rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tf-orange',
              config.enabled ? 'bg-tf-orange' : 'bg-hairline',
              disabled ? 'opacity-50' : '',
            ].join(' ')}
          >
            <span
              className={[
                'absolute top-1 h-6 w-6 rounded-full transition-[left,background-color] duration-200',
                config.enabled ? 'left-[24px] bg-ink' : 'left-1 bg-paper shadow-sm',
              ].join(' ')}
            />
          </span>
          <span className="tf-display text-[22px] leading-none text-ink">{label}</span>
          <span className="sr-only">{closedLabel}</span>
        </label>

        {config.enabled ? (
          <>
            <div className="flex flex-wrap items-center gap-2 rounded-full bg-sheet p-1.5 pl-4">
              <label className="sr-only" htmlFor={`${testIdPrefix}-open-input`}>
                {openLabel}
              </label>
              <input
                id={`${testIdPrefix}-open-input`}
                type="time"
                value={config.openTime}
                onChange={(e) => onChange({ ...config, openTime: e.target.value })}
                disabled={disabled}
                data-testid={`${testIdPrefix}-open`}
                aria-label={openLabel}
                className={timeClass}
              />
              <span className="text-muted" aria-hidden="true">–</span>
              <label className="sr-only" htmlFor={`${testIdPrefix}-close-input`}>
                {closeLabel}
              </label>
              <input
                id={`${testIdPrefix}-close-input`}
                type="time"
                value={config.closeTime}
                onChange={(e) => onChange({ ...config, closeTime: e.target.value })}
                disabled={disabled}
                data-testid={`${testIdPrefix}-close`}
                aria-label={closeLabel}
                className={timeClass}
              />
              {closesNextDay && (
                <span
                  data-testid={`${testIdPrefix}-next-day`}
                  className="tf-num rounded-full bg-ochre px-3 py-1.5 text-[12px] text-ink"
                >
                  {closesNextDayLabel}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
              {tags.map((tag) => {
                const on = config[tag.key];
                return (
                  <label
                    key={tag.key}
                    className={[
                      'tafel-tap inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors',
                      on ? 'bg-ink text-sheet' : 'bg-paper text-ink ring-1 ring-inset ring-hairline hover:ring-ink/40',
                      disabled ? 'cursor-not-allowed opacity-50' : '',
                    ].join(' ')}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={(e) => onChange({ ...config, [tag.key]: e.target.checked })}
                      disabled={disabled}
                      data-testid={tag.testId}
                      className="sr-only"
                    />
                    {tag.label}
                  </label>
                );
              })}
            </div>
          </>
        ) : (
          <span className="text-[15px] text-muted">{closedLabel}</span>
        )}
      </div>
      {error && (
        <p className="mt-2 text-[13px] font-medium text-danger" data-testid={`${testIdPrefix}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
