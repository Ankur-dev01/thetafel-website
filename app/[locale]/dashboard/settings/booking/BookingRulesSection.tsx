'use client';

import { useTranslations } from 'next-intl';
import {
  MIN_LEAD_TIME_OPTIONS,
  MAX_PARTY_SIZE_ONLINE_OPTIONS,
  BOOKING_WINDOW_OPTIONS,
} from '@/lib/dashboard/settings/bookingRulesValidation';

type BookingRulesSectionProps = {
  minLeadTimeMinutes: number;
  maxPartySizeOnline: number | null;
  bookingWindowDays: number;
  maxGuestsPerSlot: number | null;
  waitlistEnabled: boolean;
  guestZoneChoiceEnabled: boolean;
  onChangeMinLeadTime: (v: number) => void;
  onChangeMaxPartySize: (v: number | null) => void;
  onChangeBookingWindow: (v: number) => void;
  onChangeMaxGuestsPerSlot: (v: number | null) => void;
  onChangeWaitlist: (v: boolean) => void;
  onChangeZoneChoice: (v: boolean) => void;
  disabled: boolean;
};

const labelClass = 'block text-[14px] text-muted mb-1';

const selectClass =
  'w-full rounded-field border-[1.5px] border-hairline px-4 py-2.5 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink disabled:opacity-50';

export default function BookingRulesSection({
  minLeadTimeMinutes,
  maxPartySizeOnline,
  bookingWindowDays,
  maxGuestsPerSlot,
  waitlistEnabled,
  guestZoneChoiceEnabled,
  onChangeMinLeadTime,
  onChangeMaxPartySize,
  onChangeBookingWindow,
  onChangeMaxGuestsPerSlot,
  onChangeWaitlist,
  onChangeZoneChoice,
  disabled,
}: BookingRulesSectionProps) {
  const t = useTranslations('dashboard.settings.booking.rules');

  return (
    <div className="bg-paper rounded-block p-5 md:p-6 mb-4" data-testid="booking-rules-section">
      <h3 className="text-[16px] text-ink mb-3 font-semibold">
        {t('sectionTitle')}
      </h3>

      <div className="mb-4">
        <label htmlFor="booking-min-lead-time" className={`${labelClass} font-semibold`}>
          {t('minLeadTime.label')}
        </label>
        <select
          id="booking-min-lead-time"
          value={minLeadTimeMinutes}
          onChange={(e) => onChangeMinLeadTime(Number(e.target.value))}
          disabled={disabled}
          data-testid="booking-min-lead-time"
          className={`${selectClass} font-normal`}
        >
          {MIN_LEAD_TIME_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {t(`minLeadTime.options.${value === 0 ? 'off' : value}`)}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[12px] text-muted">{t('minLeadTime.help')}</p>
      </div>

      <div className="mb-4">
        <label htmlFor="booking-max-party-size" className={`${labelClass} font-semibold`}>
          {t('maxPartySize.label')}
        </label>
        <select
          id="booking-max-party-size"
          value={maxPartySizeOnline === null ? 'null' : maxPartySizeOnline}
          onChange={(e) => onChangeMaxPartySize(e.target.value === 'null' ? null : Number(e.target.value))}
          disabled={disabled}
          data-testid="booking-max-party-size"
          className={`${selectClass} font-normal`}
        >
          {MAX_PARTY_SIZE_ONLINE_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
          <option value="null">{t('maxPartySize.noLimit')}</option>
        </select>
        <p className="mt-1 text-[12px] text-muted">{t('maxPartySize.help')}</p>
      </div>

      <div className="mb-4">
        <label htmlFor="booking-window-days" className={`${labelClass} font-semibold`}>
          {t('bookingWindow.label')}
        </label>
        <select
          id="booking-window-days"
          value={bookingWindowDays}
          onChange={(e) => onChangeBookingWindow(Number(e.target.value))}
          disabled={disabled}
          data-testid="booking-window-days"
          className={`${selectClass} font-normal`}
        >
          {BOOKING_WINDOW_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {t('bookingWindow.days', { count: value })}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[12px] text-muted">{t('bookingWindow.help')}</p>
      </div>

      <div className="mb-4">
        <span className={`${labelClass} font-semibold`}>
          {t('maxGuestsPerSlot.label')}
        </span>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 tafel-tap">
            <input
              type="radio"
              name="max-guests-per-slot"
              checked={maxGuestsPerSlot === null}
              onChange={() => onChangeMaxGuestsPerSlot(null)}
              disabled={disabled}
              data-testid="booking-max-guests-per-slot-none"
              className="w-4 h-4 accent-tf-orange"
            />
            <span className="text-[14px] text-ink font-normal">
              {t('maxGuestsPerSlot.noLimit')}
            </span>
          </label>
          <label className="flex items-center gap-2 tafel-tap">
            <input
              type="radio"
              name="max-guests-per-slot"
              checked={maxGuestsPerSlot !== null}
              onChange={() => onChangeMaxGuestsPerSlot(maxGuestsPerSlot ?? 20)}
              disabled={disabled}
              data-testid="booking-max-guests-per-slot-limit"
              className="w-4 h-4 accent-tf-orange"
            />
            <span className="text-[14px] text-ink font-normal">
              {t('maxGuestsPerSlot.limitLabel')}
            </span>
          </label>
          {maxGuestsPerSlot !== null && (
            <input
              type="number"
              min={2}
              max={500}
              value={maxGuestsPerSlot}
              onChange={(e) => onChangeMaxGuestsPerSlot(Number(e.target.value))}
              disabled={disabled}
              data-testid="booking-max-guests-per-slot-value"
              className="tf-num w-24 rounded-field border-[1.5px] border-hairline px-3 py-2 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink disabled:opacity-50 font-normal"
            />
          )}
        </div>
        <p className="mt-1 text-[12px] text-muted">{t('maxGuestsPerSlot.help')}</p>
      </div>

      <label className="flex items-center gap-2 tafel-tap mb-2">
        <input
          type="checkbox"
          checked={waitlistEnabled}
          onChange={(e) => onChangeWaitlist(e.target.checked)}
          disabled={disabled}
          data-testid="booking-waitlist-enabled"
          className="w-4 h-4 accent-tf-orange"
        />
        <span className="text-[14px] text-ink font-normal">
          {t('waitlist.label')}
        </span>
      </label>
      <p className="mt-[-4px] mb-3 ml-6 text-[12px] text-muted">{t('waitlist.help')}</p>

      <label className="flex items-center gap-2 tafel-tap">
        <input
          type="checkbox"
          checked={guestZoneChoiceEnabled}
          onChange={(e) => onChangeZoneChoice(e.target.checked)}
          disabled={disabled}
          data-testid="booking-zone-choice-enabled"
          className="w-4 h-4 accent-tf-orange"
        />
        <span className="text-[14px] text-ink font-normal">
          {t('zoneChoice.label')}
        </span>
      </label>
      <p className="mt-1 ml-6 text-[12px] text-muted">{t('zoneChoice.help')}</p>
    </div>
  );
}
