// components/consumer/booking/StepR1.tsx
//
// First booking step: pick a date and a party size. Both selections write
// directly to the booking draft so a Back from R2 restores them.

'use client';

import { useEffect } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { BookingConfig } from '@/lib/booking/types';
import { latestBookableDate } from '@/lib/booking/types';
import { useBookingFlow } from '@/lib/booking/state';
import { DatePicker } from './DatePicker';
import { PartySizeSelector } from './PartySizeSelector';
import { CalendarIcon, GuestsIcon } from './GuestIcons';
import s from './guest.module.css';

interface Props {
  config: BookingConfig;
  openDaysOfWeek: number[];
}

export function StepR1({ config, openDaysOfWeek }: Props) {
  const t = useTranslations('booking.r1');
  const locale = useLocale();
  const { draft, updateDraft, setCanContinue } = useBookingFlow();

  const minDate = todayInAmsterdam();
  const maxDate = latestBookableDate(config);

  useEffect(() => {
    const valid =
      draft.date != null &&
      draft.partySize != null &&
      draft.partySize >= 1 &&
      draft.partySize <= config.maxPartySizeOnline;
    setCanContinue(valid);
  }, [draft.date, draft.partySize, config.maxPartySizeOnline, setCanContinue]);

  return (
    <div className={s.stack}>
      {/* Date section */}
      <div className={s.section}>
        <h2 className={s.sectionTitle}>
          <span className={s.stepBadge} aria-hidden="true">
            <CalendarIcon size={17} />
          </span>
          {t('date_label')}
        </h2>
        <DatePicker
          selectedDate={draft.date}
          onSelect={(date) => updateDraft({ date })}
          minDate={minDate}
          maxDate={maxDate}
          openDaysOfWeek={openDaysOfWeek}
          locale={locale}
        />
      </div>

      <hr className={s.divider} />

      {/* Party size section */}
      <div className={s.section}>
        <h2 className={s.sectionTitle}>
          <span className={s.stepBadge} aria-hidden="true">
            <GuestsIcon size={17} />
          </span>
          {t('party_label')}
        </h2>
        <PartySizeSelector
          selectedPartySize={draft.partySize}
          max={config.maxPartySizeOnline}
          onSelect={(partySize) => updateDraft({ partySize })}
        />
      </div>
    </div>
  );
}

function todayInAmsterdam(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
