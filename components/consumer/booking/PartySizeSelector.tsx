// components/consumer/booking/PartySizeSelector.tsx
//
// Grid of party-size tiles. Sizes 1..max are interactive; `max+` is rendered
// as a permanently-disabled tile that hints at the call-the-restaurant flow.

'use client';

import { useTranslations } from 'next-intl';
import { InfoIcon } from './GuestIcons';
import s from './guest.module.css';

interface Props {
  selectedPartySize: number | null;
  /** Highest selectable size (config.maxPartySizeOnline). */
  max: number;
  onSelect: (size: number) => void;
}

export function PartySizeSelector({ selectedPartySize, max, onSelect }: Props) {
  const shared = useTranslations('booking.shared');
  const sizes = Array.from({ length: Math.max(1, max) }, (_, i) => i + 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className={s.chips}>
        {sizes.map((n) => {
          const isSelected = n === selectedPartySize;
          return (
            <button
              key={n}
              type="button"
              onClick={() => onSelect(n)}
              aria-pressed={isSelected}
              className={`${s.chip} ${isSelected ? s.chipSelected : ''}`}
            >
              {n}
            </button>
          );
        })}
        {/* Disabled N+ tile */}
        <span aria-disabled="true" title={shared('contact_restaurant', { max })} className={s.chipDisabled}>
          {max}+
        </span>
      </div>
      <p className={s.note}>
        <span className={s.noteIcon}>
          <InfoIcon size={16} />
        </span>
        <span>{shared('contact_restaurant', { max })}</span>
      </p>
    </div>
  );
}
