// components/consumer/booking/SlotGrid.tsx
//
// Pure presentational slot grid. Groups slots into Morning / Lunch / Dinner
// by HH:MM threshold (no per-slot shift tag in the API response). Hides any
// empty section. Each slot button reserves space for the capacity hint line
// so the grid doesn't jump between rows with and without hints.

'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import type { AvailabilitySlot } from '@/lib/booking/types';
import { CupIcon, MoonIcon, SunIcon } from './GuestIcons';
import s from './guest.module.css';

interface Props {
  slots: AvailabilitySlot[];
  /** UTC ISO instant currently selected, or null. */
  selectedInstant: string | null;
  /** Called when the user picks a slot. */
  onSelect: (slot: AvailabilitySlot) => void;
}

const MORNING_END = '11:30';
const LUNCH_END = '15:00';
const LOW_CAPACITY_THRESHOLD = 4;

export function SlotGrid({ slots, selectedInstant, onSelect }: Props) {
  const t = useTranslations('booking.r2');

  const morning: AvailabilitySlot[] = [];
  const lunch: AvailabilitySlot[] = [];
  const dinner: AvailabilitySlot[] = [];
  for (const s of slots) {
    if (s.time < MORNING_END) morning.push(s);
    else if (s.time < LUNCH_END) lunch.push(s);
    else dinner.push(s);
  }

  return (
    <div className={s.slotSections}>
      <Section title={t('section_morning')} icon={<CupIcon size={17} />} slots={morning} selectedInstant={selectedInstant} onSelect={onSelect} />
      <Section title={t('section_lunch')} icon={<SunIcon size={17} />} slots={lunch} selectedInstant={selectedInstant} onSelect={onSelect} />
      <Section title={t('section_dinner')} icon={<MoonIcon size={17} />} evening slots={dinner} selectedInstant={selectedInstant} onSelect={onSelect} />
    </div>
  );
}

interface SectionProps {
  title: string;
  icon: ReactNode;
  evening?: boolean;
  slots: AvailabilitySlot[];
  selectedInstant: string | null;
  onSelect: (slot: AvailabilitySlot) => void;
}

function Section({ title, icon, evening, slots, selectedInstant, onSelect }: SectionProps) {
  if (slots.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 className={s.slotHead}>
        <span className={`${s.slotHeadIcon} ${evening ? s.slotHeadIconEvening : ''}`} aria-hidden="true">
          {icon}
        </span>
        {title}
      </h3>
      <div className={s.slotGrid}>
        {slots.map((slot) => (
          <SlotButton
            key={slot.instant}
            slot={slot}
            isSelected={slot.instant === selectedInstant}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

function SlotButton({
  slot,
  isSelected,
  onSelect,
}: {
  slot: AvailabilitySlot;
  isSelected: boolean;
  onSelect: (slot: AvailabilitySlot) => void;
}) {
  const t = useTranslations('booking.r2');
  const showHint = slot.remainingTables < LOW_CAPACITY_THRESHOLD;

  return (
    <button
      type="button"
      onClick={() => onSelect(slot)}
      aria-pressed={isSelected}
      className={`${s.slot} ${isSelected ? s.slotSelected : ''}`}
    >
      <span className={s.slotTime}>{slot.time}</span>
      {/* Reserved space for hint — always rendered to prevent grid jump */}
      <span aria-hidden={!showHint} className={`${s.slotHint} ${showHint ? '' : s.slotHintHidden}`}>
        {showHint ? t('tables_left', { count: slot.remainingTables }) : ' '}
      </span>
    </button>
  );
}
