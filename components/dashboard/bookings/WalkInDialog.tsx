'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import { useTranslations } from 'next-intl';
import type { BookableZoneOption } from '@/lib/dashboard/bookings/types';
import { useWalkInCreate, type WalkInResult } from '@/lib/dashboard/actions/bookingActions';

type WalkInDialogProps = {
  open: boolean;
  onClose: () => void;
  onViewBooking: (bookingId: string) => void;
  zones: BookableZoneOption[];
  locale: 'nl' | 'en';
};

const MAX_NAME_LENGTH = 80;
const MAX_NOTE_LENGTH = 500;
const MIN_PARTY_SIZE = 1;
const MAX_PARTY_SIZE = 30;
const MIN_DURATION_MINUTES = 15;
const MAX_DURATION_MINUTES = 360;

const ERROR_KEYS = new Set([
  'invalid_body',
  'party_size_out_of_range',
  'invalid_phone',
  'zone_or_table_mismatch',
  'over_capacity',
  'half_full_violated',
  'table_conflict',
  'slot_lock_timeout',
  'rate_limited',
]);

export default function WalkInDialog({ open, onClose, onViewBooking, zones, locale }: WalkInDialogProps) {
  const t = useTranslations('dashboard.walkin');
  const { pending, create } = useWalkInCreate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? '');
  const [tableIds, setTableIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [customDuration, setCustomDuration] = useState(false);
  const [duration, setDuration] = useState(90);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<WalkInResult & { ok: true } | null>(null);
  const [successName, setSuccessName] = useState<string>('');

  const selectedZone = zones.find((z) => z.id === zoneId) ?? null;

  function toggleTable(tableId: string) {
    setTableIds((prev) => (prev.includes(tableId) ? prev.filter((id) => id !== tableId) : [...prev, tableId]));
  }

  const totalSeats = useMemo(
    () => tableIds.reduce((sum, id) => sum + (selectedZone?.tables.find((t) => t.id === id)?.seats ?? 0), 0),
    [tableIds, selectedZone],
  );

  const seatsHint = useMemo(() => {
    if (tableIds.length === 0) return null;
    if (partySize > totalSeats || partySize * 2 < totalSeats) {
      return { tooMuch: true, text: t('field.tables.tooMuchRoom') };
    }
    return { tooMuch: false, text: t('field.tables.seatsOver', { n: totalSeats - partySize }) };
  }, [tableIds.length, partySize, totalSeats, t]);

  const canSubmit = fullName.trim().length > 0 && tableIds.length > 0 && zoneId.length > 0 && !pending;

  function resetForm() {
    setFullName('');
    setPhone('');
    setPartySize(2);
    setZoneId(zones[0]?.id ?? '');
    setTableIds([]);
    setNote('');
    setCustomDuration(false);
    setDuration(90);
    setError(null);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);

    const trimmedName = fullName.trim();
    const result = await create({
      full_name: trimmedName,
      phone: phone.trim() || undefined,
      party_size: partySize,
      zone_id: zoneId,
      table_ids: tableIds,
      guest_note: note.trim() || undefined,
      duration_minutes: customDuration ? duration : undefined,
    });

    if (result.ok) {
      setSuccessName(trimmedName);
      setSuccess(result);
      resetForm();
      onClose();
    } else {
      setError(ERROR_KEYS.has(result.code) ? result.code : 'unknown');
    }
  }

  return (
    <>
      {open && (
      <div className="fixed inset-0 z-50 flex items-center justify-center md:p-4">
        <div className="absolute inset-0 bg-ink/55" onClick={pending ? undefined : handleClose} aria-hidden="true" />
        <form
          onSubmit={handleSubmit}
          role="dialog"
          aria-modal="true"
          aria-label={t('dialog.title')}
          className="relative bg-sheet text-ink md:rounded-sheet md:overflow-hidden w-full h-full md:h-auto md:max-w-[560px] md:max-h-[85vh] flex flex-col"
        >
          <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5 md:px-6">
            <h2
              className="text-[30px] md:text-[34px] text-ink tf-display"
            >
              {t('dialog.title')}
            </h2>
            <button
              type="button"
              onClick={handleClose}
              disabled={pending}
              className="tafel-tap inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-ink text-sheet transition-colors hover:bg-charcoal"
              aria-label={locale === 'en' ? 'Close' : 'Sluiten'}
            >
              <Icon name="close" size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 md:px-6 flex flex-col gap-4">
            <Field label={t('field.name.label')}>
              <input
                type="text"
                autoFocus
                data-testid="walkin-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value.slice(0, MAX_NAME_LENGTH))}
                placeholder={t('field.name.placeholder')}
                disabled={pending}
                className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink"
              />
            </Field>

            <Field label={t('field.phone.label')}>
              <input
                type="text"
                inputMode="tel"
                data-testid="walkin-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('field.phone.placeholder')}
                disabled={pending}
                className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink"
              />
            </Field>

            <Field label={t('field.party.label')}>
              <input
                type="number"
                data-testid="walkin-party"
                min={MIN_PARTY_SIZE}
                max={MAX_PARTY_SIZE}
                value={partySize}
                onChange={(e) => setPartySize(Number(e.target.value))}
                disabled={pending}
                className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink"
              />
            </Field>

            <Field label={t('field.zone.label')}>
              <select
                data-testid="walkin-zone"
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

            <Field label={t('field.tables.label')}>
              <div className="flex flex-col gap-1.5">
                {(selectedZone?.tables ?? []).map((table) => (
                  <label
                    key={table.id}
                    className="tafel-tap flex items-center gap-2 text-[15px] text-ink px-4 py-3 rounded-field border-[1.5px] border-hairline bg-paper cursor-pointer outline-none transition-colors focus:border-ink"
                  >
                    <input
                      type="checkbox"
                      data-testid={`walkin-table-${table.id}`}
                      checked={tableIds.includes(table.id)}
                      onChange={() => toggleTable(table.id)}
                      disabled={pending}
                    />
                    {table.label} · {table.seats} {locale === 'nl' ? 'stoelen' : 'seats'}
                  </label>
                ))}
              </div>
              <p className="text-[12px] text-muted mt-1.5">{t('field.tables.hint', { n: partySize })}</p>
              {seatsHint && (
                <p className={`text-[12px] mt-1 ${seatsHint.tooMuch ? 'text-danger' : 'text-sage-ink'}`}>
                  {seatsHint.text}
                </p>
              )}
            </Field>

            <Field label={t('field.note.label')}>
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

            <div>
              <button
                type="button"
                onClick={() => setCustomDuration((v) => !v)}
                className="tafel-tap text-[14px] text-muted font-semibold"
              >
                {t('field.duration.toggle')}
              </button>
              {customDuration && (
                <div className="mt-2">
                  <Field label={t('field.duration.label')}>
                    <input
                      type="number"
                      min={MIN_DURATION_MINUTES}
                      max={MAX_DURATION_MINUTES}
                      step={15}
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      disabled={pending}
                      className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink"
                    />
                  </Field>
                </div>
              )}
            </div>

            {error && (
              <p className="text-[13px] text-danger" data-testid="walkin-error">
                {t(`error.${error}`)}
              </p>
            )}
          </div>

          <div className="px-5 py-4 bg-paper border-t border-hairline flex justify-end gap-2 md:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={handleClose}
              disabled={pending}
              className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink font-semibold"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              data-testid="walkin-submit"
              disabled={!canSubmit}
              className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink disabled:opacity-50 font-semibold"
            >
              {pending ? '…' : t('submit')}
            </button>
          </div>
        </form>
      </div>
      )}

      {success && (
        <SuccessToast
          result={success}
          name={successName}
          t={t}
          onViewBooking={() => {
            onViewBooking(success.bookingId);
            setSuccess(null);
          }}
          onDismiss={() => setSuccess(null)}
        />
      )}
    </>
  );
}

function SuccessToast({
  result,
  name,
  t,
  onViewBooking,
  onDismiss,
}: {
  result: WalkInResult & { ok: true };
  name: string;
  t: ReturnType<typeof useTranslations>;
  onViewBooking: () => void;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-ink px-5 py-3 text-sheet shadow-[0_10px_30px_rgba(16,16,16,0.25)] flex items-center gap-3"
      data-testid="walkin-success-toast"
    >
      <span className="text-[13px] text-sheet">
        {result.matchedExistingGuest
          ? t('success.matched', { name, count: result.visitCountBefore })
          : t('success.plain')}
      </span>
      <button
        type="button"
        onClick={onViewBooking}
        className="tafel-tap text-[14px] text-sheet underline font-semibold"
      >
        {t('success.viewBooking')}
      </button>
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
