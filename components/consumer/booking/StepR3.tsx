// components/consumer/booking/StepR3.tsx
//
// Zone picker. Visible only when guestZoneChoiceEnabled is true AND the
// selected slot has more than one available zone (visibleSteps gate upstream).
// Renders one card per available-at-slot zone plus a "No preference" card
// that leaves zoneId=null (system picks at booking time).

'use client';

import { useEffect, useMemo, useState } from 'react';
import { PinIcon } from './GuestIcons';
import s from './guest.module.css';
import { useTranslations } from 'next-intl';
import { useBookingFlow } from '@/lib/booking/state';
import type { ConsumerZone } from '@/lib/booking/zones';

interface Props {
  /** All bookable zones for the restaurant, ordered by displayOrder. */
  zones: ConsumerZone[];
}

export function StepR3({ zones }: Props) {
  const t = useTranslations('booking.r3');
  const { draft, updateDraft, setCanContinue } = useBookingFlow();

  // Filter to zones available at the selected slot.
  const availableZones = useMemo(
    () => zones.filter((z) => draft.selectedSlotZoneIds.includes(z.id)),
    [zones, draft.selectedSlotZoneIds],
  );

  // Tracks whether the user explicitly chose "No preference" (leaving zoneId=null).
  // This is separate from the uninitialized state where no choice has been made.
  const [explicitNoPref, setExplicitNoPref] = useState(false);

  useEffect(() => {
    setCanContinue(draft.zoneId != null || explicitNoPref);
  }, [draft.zoneId, explicitNoPref, setCanContinue]);

  function selectZone(zoneId: string) {
    updateDraft({ zoneId });
    setExplicitNoPref(false);
  }

  function selectNoPreference() {
    updateDraft({ zoneId: null });
    setExplicitNoPref(true);
  }

  return (
    <div className={s.section} style={{ gap: 20 }}>
      <h2 className={s.sectionTitle}>
        <span className={s.stepBadge} aria-hidden="true">
          <PinIcon size={17} />
        </span>
        {t('heading')}
      </h2>

      <div className={s.options}>
        {availableZones.map((zone) => (
          <ZoneCard
            key={zone.id}
            label={zone.name}
            selected={draft.zoneId === zone.id && !explicitNoPref}
            onClick={() => selectZone(zone.id)}
          />
        ))}
        <ZoneCard
          label={t('no_preference')}
          hint={t('no_preference_hint')}
          selected={explicitNoPref}
          onClick={selectNoPreference}
        />
      </div>
    </div>
  );
}

function ZoneCard({
  label,
  hint,
  selected,
  onClick,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`${s.option} ${selected ? s.optionSelected : ''}`}
    >
      <span className={s.radio} aria-hidden="true" />
      <span className={s.optionText}>
        <span className={s.optionLabel}>{label}</span>
        {hint ? <span className={s.optionHint}>{hint}</span> : null}
      </span>
    </button>
  );
}
