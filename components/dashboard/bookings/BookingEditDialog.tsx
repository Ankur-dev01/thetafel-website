'use client';

import { useMemo, useState } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import { useTranslations } from 'next-intl';
import { amsterdamCivilDate, amsterdamWallClockToUtc } from '@/lib/dashboard/date/amsterdamDay';
import type { BookableZoneOption, BookingEditPatch } from '@/lib/dashboard/bookings/types';
import type { BookingActionResult } from '@/lib/dashboard/actions/bookingActions';

type BookingEditDialogProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (patch: BookingEditPatch) => Promise<BookingActionResult>;
  pending: boolean;
  locale: 'nl' | 'en';
  zones: BookableZoneOption[];
  booking: {
    slot_time: string;
    party_size: number;
    zone_id: string | null;
    table_ids: string[];
    guest_note: string | null;
  };
};

const MAX_NOTE_LENGTH = 500;
const MIN_PARTY_SIZE = 1;
const MAX_PARTY_SIZE = 30;

function amsterdamTimeOfDay(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Amsterdam',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

const ERROR_KEYS = new Set([
  'outside_availability',
  'half_full_violated',
  'table_conflict',
  'no_changes',
  'invalid_body',
  'not_found',
  'terminal_state',
  'rate_limited',
  'not_authenticated',
]);

export default function BookingEditDialog({
  open,
  onClose,
  onSubmit,
  pending,
  locale,
  zones,
  booking,
}: BookingEditDialogProps) {
  const t = useTranslations('dashboard.bookings.action.dialog.edit');
  const tError = useTranslations('dashboard.bookings.action.error');

  const initialDate = amsterdamCivilDate(new Date(booking.slot_time));
  const initialTime = amsterdamTimeOfDay(booking.slot_time);

  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const [partySize, setPartySize] = useState(booking.party_size);
  const [zoneId, setZoneId] = useState(booking.zone_id ?? zones[0]?.id ?? '');
  const [tableIds, setTableIds] = useState<string[]>(booking.table_ids);
  const [note, setNote] = useState(booking.guest_note ?? '');
  const [error, setError] = useState<string | null>(null);

  const selectedZone = zones.find((z) => z.id === zoneId) ?? null;

  function toggleTable(tableId: string) {
    setTableIds((prev) => (prev.includes(tableId) ? prev.filter((id) => id !== tableId) : [...prev, tableId]));
  }

  const patch = useMemo<BookingEditPatch>(() => {
    const result: BookingEditPatch = {};
    const newSlotIso = amsterdamWallClockToUtc(date, `${time}:00`).toISOString();
    if (newSlotIso !== booking.slot_time) result.slot_time = newSlotIso;
    if (partySize !== booking.party_size) result.party_size = partySize;
    if (zoneId !== (booking.zone_id ?? '')) result.zone_id = zoneId;
    const sortedNew = [...tableIds].sort();
    const sortedCurrent = [...booking.table_ids].sort();
    if (sortedNew.length !== sortedCurrent.length || sortedNew.some((id, i) => id !== sortedCurrent[i])) {
      result.table_ids = tableIds;
    }
    const trimmedNote = note.trim();
    const currentNote = booking.guest_note ?? '';
    if (trimmedNote !== currentNote) result.guest_note = trimmedNote.length > 0 ? trimmedNote : null;
    return result;
  }, [date, time, partySize, zoneId, tableIds, note, booking]);

  const hasChanges = Object.keys(patch).length > 0;

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!hasChanges || pending) return;
    setError(null);
    const result = await onSubmit(patch);
    if (result.ok) {
      onClose();
    } else {
      setError(ERROR_KEYS.has(result.code) ? result.code : 'unknown');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center md:p-4">
      <div className="absolute inset-0 bg-ink/55" onClick={pending ? undefined : onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label={t('title')}
        className="relative bg-sheet text-ink md:rounded-sheet md:overflow-hidden w-full h-full md:h-auto md:max-w-[560px] md:max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5 md:px-6">
          <h2
            className="text-[30px] md:text-[34px] text-ink tf-display"
          >
            {t('title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="tafel-tap inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-colors hover:bg-charcoal"
            aria-label={locale === 'en' ? 'Close' : 'Sluiten'}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 md:px-6 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('field.date')}>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={pending}
                className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink"
              />
            </Field>
            <Field label={t('field.time')}>
              <input
                type="time"
                step={900}
                value={time}
                onChange={(e) => setTime(e.target.value)}
                disabled={pending}
                className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink"
              />
            </Field>
          </div>

          <Field label={t('field.party')}>
            <input
              type="number"
              min={MIN_PARTY_SIZE}
              max={MAX_PARTY_SIZE}
              value={partySize}
              onChange={(e) => setPartySize(Number(e.target.value))}
              disabled={pending}
              className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink"
            />
          </Field>

          <Field label={t('field.zone')}>
            <select
              value={zoneId}
              onChange={(e) => {
                setZoneId(e.target.value);
                setTableIds([]);
              }}
              disabled={pending}
              className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink"
            >
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t('field.tables')}>
            <div className="flex flex-col gap-1.5">
              {(selectedZone?.tables ?? []).map((table) => (
                <label
                  key={table.id}
                  className="tafel-tap flex items-center gap-2 text-[15px] text-ink px-4 py-3 rounded-field border-[1.5px] border-hairline bg-paper cursor-pointer outline-none transition-colors focus:border-ink"
                >
                  <input
                    type="checkbox"
                    checked={tableIds.includes(table.id)}
                    onChange={() => toggleTable(table.id)}
                    disabled={pending}
                  />
                  {table.label} · {table.seats} {locale === 'nl' ? 'stoelen' : 'seats'}
                </label>
              ))}
            </div>
          </Field>

          <Field label={t('field.note')}>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE_LENGTH))}
              disabled={pending}
              rows={3}
              className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper resize-none outline-none transition-colors focus:border-ink"
            />
            <div className="text-right text-[11px] text-muted mt-1">
              {note.length}/{MAX_NOTE_LENGTH}
            </div>
          </Field>

          {error && (
            <p className="text-[13px] text-danger">
              {tError(ERROR_KEYS.has(error) ? error : 'unknown')}
            </p>
          )}
        </div>

        <div className="px-5 py-4 bg-paper border-t border-hairline flex justify-end gap-2 md:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink font-semibold"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            disabled={pending || !hasChanges}
            className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink disabled:opacity-50 font-semibold"
          >
            {pending ? '…' : t('submit')}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label
        className="block text-[14px] text-muted mb-1 font-semibold"
      >
        {label}
      </label>
      {children}
    </div>
  );
}
