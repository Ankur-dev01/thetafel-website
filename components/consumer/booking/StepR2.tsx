// components/consumer/booking/StepR2.tsx
//
// Slot picker. Fetches the public availability endpoint when (date, partySize)
// is set. If state is incomplete (e.g. refresh on R2 without persisted state),
// redirects back to R1. Selecting a slot writes slotInstant to the draft.

'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { AvailabilityResponse, AvailabilityResult, AvailabilitySlot } from '@/lib/booking/types';
import { useBookingFlow } from '@/lib/booking/state';
import { SlotGrid } from './SlotGrid';
import { CalendarIcon, ClockIcon, GuestsIcon, InfoIcon } from './GuestIcons';
import s from './guest.module.css';

interface Props {
  slug: string;
}

type ViewState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'data'; result: AvailabilityResult };

export function StepR2({ slug }: Props) {
  const t = useTranslations('booking.r2');
  const tShared = useTranslations('booking.shared');
  const locale = useLocale();
  const { draft, updateDraft, setCanContinue, setStep } = useBookingFlow();
  const { date, partySize, slotInstant } = draft;

  const [view, setView] = useState<ViewState>({ kind: 'loading' });
  const [fetchKey, setFetchKey] = useState(0);

  // Bounce back to R1 when R1 state is missing (refresh on R2 without
  // persisted state — step resets to 1 automatically on reload anyway,
  // but this guard handles edge cases in future when we persist step).
  useEffect(() => {
    if (!date || !partySize) setStep(1);
  }, [date, partySize, setStep]);

  // Keep canContinue in sync with draft.slotInstant.
  useEffect(() => {
    setCanContinue(slotInstant != null);
  }, [slotInstant, setCanContinue]);

  // Fetch availability whenever (slug, date, partySize, fetchKey) change.
  useEffect(() => {
    if (!date || !partySize) return;
    const controller = new AbortController();
    setView({ kind: 'loading' });

    const url =
      `/api/v1/public/${encodeURIComponent(slug)}/availability` +
      `?date=${encodeURIComponent(date)}&partySize=${encodeURIComponent(String(partySize))}`;

    fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
      .then(async (r) => {
        const json = (await r.json()) as AvailabilityResponse;
        if (!json.ok) {
          setView({ kind: 'error' });
          return;
        }
        setView({ kind: 'data', result: json });
      })
      .catch((e: unknown) => {
        if ((e as { name?: string }).name === 'AbortError') return;
        setView({ kind: 'error' });
      });

    return () => controller.abort();
  }, [slug, date, partySize, fetchKey]);

  const handleSelect = useCallback(
    (slot: AvailabilitySlot) => {
      updateDraft({ slotInstant: slot.instant, selectedSlotZoneIds: slot.availableZoneIds });
    },
    [updateDraft],
  );

  // "Wijzig / Edit" — clear slot + zone state, go back to R1.
  const handleEdit = useCallback(() => {
    updateDraft({ slotInstant: null, selectedSlotZoneIds: [], zoneId: null });
    setStep(1);
  }, [updateDraft, setStep]);

  const handleRetry = useCallback(() => setFetchKey((k) => k + 1), []);

  if (!date || !partySize) return null;

  const guestsLabel =
    partySize === 1
      ? tShared('guests_one', { count: 1 })
      : tShared('guests_other', { count: partySize });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header summary row */}
      <div className={s.summary}>
        <div className={s.summaryItems}>
          <span className={`${s.summaryItem} ${s.summaryItemFirst}`}>
            <CalendarIcon size={18} />
            <span>{formatDateSummary(date, locale)}</span>
          </span>
          <span className={s.summaryItem}>
            <GuestsIcon size={18} />
            <span>{guestsLabel}</span>
          </span>
        </div>
        <button type="button" onClick={handleEdit} className={s.summaryEdit}>
          {t('edit_summary')}
        </button>
      </div>

      <h2 className={s.sectionTitle}>
        <span className={s.stepBadge} aria-hidden="true">
          <ClockIcon size={17} />
        </span>
        {t('heading')}
      </h2>

      {/* Body */}
      {view.kind === 'loading' && <LoadingSkeleton />}
      {view.kind === 'error' && <ErrorState onRetry={handleRetry} />}
      {view.kind === 'data' && (
        <ResultBody
          result={view.result}
          selectedInstant={slotInstant}
          onSelect={handleSelect}
          onChangeDate={handleEdit}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sub-views                                                                 */
/* -------------------------------------------------------------------------- */

function ResultBody({
  result,
  selectedInstant,
  onSelect,
  onChangeDate,
}: {
  result: AvailabilityResult;
  selectedInstant: string | null;
  onSelect: (slot: AvailabilitySlot) => void;
  onChangeDate: () => void;
}) {
  if (result.partyTooLarge) {
    return (
      <EmptyState
        titleKey="empty_party_too_large_title"
        bodyKey="empty_party_too_large_body"
        onChangeDate={onChangeDate}
        changeDateKey="change_date"
      />
    );
  }
  if (result.closed) {
    return (
      <EmptyState
        titleKey="empty_closed_title"
        bodyKey="empty_closed_body"
        onChangeDate={onChangeDate}
        changeDateKey="change_date"
      />
    );
  }
  if (result.inPast || result.beyondWindow) {
    return (
      <EmptyState
        titleKey="empty_out_of_window_title"
        bodyKey="empty_out_of_window_body"
        onChangeDate={onChangeDate}
        changeDateKey="change_date"
      />
    );
  }
  if (result.slots.length === 0) {
    return (
      <EmptyState
        titleKey="empty_no_slots_title"
        bodyKey="empty_no_slots_body"
        onChangeDate={onChangeDate}
        changeDateKey="change_date"
      />
    );
  }

  return (
    <SlotGrid slots={result.slots} selectedInstant={selectedInstant} onSelect={onSelect} />
  );
}

function LoadingSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }} aria-live="polite" aria-busy="true">
      {[0, 1].map((row) => (
        <div key={row} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className={s.skeleton} style={{ height: 32, width: 140, borderRadius: 999 }} />
          <div className={s.slotGrid}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className={s.skeleton} style={{ height: 60, animationDelay: `${i * 60}ms` }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations('booking.r2');
  return (
    <div className={s.empty}>
      <span className={s.emptyIcon} aria-hidden="true">
        <InfoIcon size={22} />
      </span>
      <h3 className={s.emptyTitle}>{t('error_title')}</h3>
      <p className={s.emptyBody}>{t('error_body')}</p>
      <button type="button" onClick={onRetry} className={s.btnSecondary} style={{ marginTop: 6 }}>
        {t('retry')}
      </button>
    </div>
  );
}

function EmptyState({
  titleKey,
  bodyKey,
  onChangeDate,
  changeDateKey,
}: {
  titleKey: string;
  bodyKey: string;
  onChangeDate: () => void;
  changeDateKey: string;
}) {
  const t = useTranslations('booking.r2');
  return (
    <div className={s.empty}>
      <span className={s.emptyIcon} aria-hidden="true">
        <CalendarIcon size={22} />
      </span>
      <h3 className={s.emptyTitle}>{t(titleKey)}</h3>
      <p className={s.emptyBody}>{t(bodyKey)}</p>
      <button type="button" onClick={onChangeDate} className={s.btnSecondary} style={{ marginTop: 6 }}>
        {t(changeDateKey)}
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

function formatDateSummary(dateLocal: string, locale: string): string {
  const [y, m, d] = dateLocal.split('-').map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(probe);
}
