'use client';

import { useState } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import { useTranslations } from 'next-intl';
import StatusChip, { type StatusTone } from '@/components/dashboard/ui/StatusChip';
import { formatWallClockAmsterdam } from '@/lib/dashboard/format/time';
import GuestSummary from './GuestSummary';
import BookingHistory from './BookingHistory';
import DeliveryTimeline from './DeliveryTimeline';
import DetailTabs, { type DetailTabKey } from './DetailTabs';
import CancelDialog from './CancelDialog';
import NoShowDialog from './NoShowDialog';
import BookingEditDialog from './BookingEditDialog';
import { useBookingActions } from '@/lib/dashboard/actions/bookingActions';
import type { BookableZoneOption, BookingDetailPayload } from '@/lib/dashboard/bookings/types';

const STATUS_TONE: Record<BookingDetailPayload['booking']['status'], StatusTone> = {
  pending: 'warning',
  confirmed: 'warning',
  attended: 'success',
  cancelled: 'neutral',
  no_show: 'danger',
};

const currencyFormatter = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });

const NO_SHOW_GRACE_MINUTES = 30;

const KNOWN_ACTION_ERROR_CODES = new Set([
  'already_attended',
  'already_no_show',
  'already_cancelled',
  'terminal_state',
  'too_early',
  'outside_availability',
  'half_full_violated',
  'table_conflict',
  'no_changes',
  'rate_limited',
  'not_found',
  'not_authenticated',
  'refund_failed',
  'refund_in_progress',
  'already_refunded',
  'not_refundable',
  'no_deposit',
  'deposit_refund_failed',
]);

type BookingDetailProps = {
  payload: BookingDetailPayload;
  zones: BookableZoneOption[];
  locale: 'nl' | 'en';
  /** Owner/manager only (booking.refund_deposit). */
  canRefundDeposit?: boolean;
  /** "Now" from the server render (then refreshed by the parent): never Date.now() during render, so the
   *  first client render matches the server render. */
  nowIso: string;
};

export default function BookingDetail({ payload, zones, locale, canRefundDeposit = false, nowIso }: BookingDetailProps) {
  const { booking, guestSummary, guestNote, history, delivery } = payload;
  const t = useTranslations('dashboard.bookings');
  const [activeTab, setActiveTab] = useState<DetailTabKey>('overview');
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showNoShowDialog, setShowNoShowDialog] = useState(false);
  const [refundRetryError, setRefundRetryError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const actions = useBookingActions(booking.id);

  const canMarkAttended = booking.status === 'pending' || booking.status === 'confirmed';
  const minutesAfterSlot = (new Date(nowIso).getTime() - new Date(booking.slot_time).getTime()) / 60_000;
  const canMarkNoShow = booking.status === 'confirmed';
  const depositPaid = delivery.depositIntent.state === 'paid';
  const depositAmountCents = delivery.depositIntent.amountCents ?? 0;
  // Product decision: the deposit is never refunded on arrival. It is deducted
  // from the bill at the till, so tell the staff at the moment it matters.
  const showDeductFromBill =
    depositPaid && depositAmountCents > 0 && (booking.status === 'pending' || booking.status === 'confirmed' || booking.status === 'attended');
  const noShowGraceElapsed = minutesAfterSlot >= NO_SHOW_GRACE_MINUTES;
  const canCancel = booking.status === 'pending' || booking.status === 'confirmed' || booking.status === 'attended';
  const canEdit = booking.status === 'pending' || booking.status === 'confirmed';

  const activeButtonClass = buttonClasses({ variant: 'outline', className: 'disabled:opacity-50' });
  const primaryButtonClass = buttonClasses({ variant: 'accent', className: 'disabled:opacity-50' });
  const destructiveButtonClass = buttonClasses({ variant: 'danger', className: 'disabled:opacity-50' });

  function errorLabel(code: string): string {
    return t(`action.error.${KNOWN_ACTION_ERROR_CODES.has(code) ? code : 'unknown'}`);
  }

  async function handleAttend() {
    setActionError(null);
    const result = await actions.attend();
    if (!result.ok) setActionError(result.code);
  }

  // A paid deposit is kept on a no-show: say so in a confirm dialog first.
  // Without a deposit the action stays one click, as before.
  function handleNoShowClick() {
    if (depositPaid) {
      setShowNoShowDialog(true);
    } else {
      void handleNoShow();
    }
  }

  async function handleNoShow() {
    setActionError(null);
    const result = await actions.noShow();
    if (result.ok) {
      setShowNoShowDialog(false);
    } else {
      setShowNoShowDialog(false);
      setActionError(result.code);
    }
  }

  // Money is never optimistic: the dialog shows an explicit pending state for
  // the whole round trip; if the booking was cancelled but Mollie did not
  // confirm the refund, say so plainly (the timeline then offers a retry).
  async function handleCancelConfirm(reason?: string) {
    setActionError(null);
    const result = await actions.cancel(reason);
    if (result.ok) {
      setShowCancelDialog(false);
      const refundStatus = (result.data?.deposit as { status?: string } | undefined)?.status;
      if (refundStatus === 'refund_failed') setActionError('deposit_refund_failed');
    } else {
      setActionError(result.code);
    }
  }

  async function handleRetryRefund() {
    setRefundRetryError(null);
    setActionError(null);
    const result = await actions.retryDepositRefund();
    if (!result.ok) setRefundRetryError(errorLabel(result.code === 'refund_failed' ? 'refund_failed' : result.code));
  }

  const guestDisplayName = booking.guest_anonymised
    ? t('anonymisedGuest')
    : booking.guest_name || '—';

  const header = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 flex-wrap">
        <span className="tf-num inline-flex h-11 items-center rounded-full bg-ink px-4 text-[18px] text-sheet">
          {formatWallClockAmsterdam(booking.slot_time)}
        </span>
        <StatusChip tone={STATUS_TONE[booking.status]} label={t(`status.${booking.status}`)} />
        {booking.source === 'walk_in' && <StatusChip tone="neutral" label={t('source.walkin')} />}
      </div>

      <div>
        <div className="text-[20px] font-semibold leading-tight text-ink">
          {guestDisplayName}
        </div>
        {!booking.guest_anonymised && booking.guest_phone && (
          <a
            href={`tel:${booking.guest_phone}`}
            className="tafel-tap tf-num mt-1 inline-flex items-center gap-1.5 text-[14px] text-tf-orange-text underline underline-offset-2"
          >
            <Icon name="phone" size={15} />
            {booking.guest_phone}
          </a>
        )}
      </div>
    </div>
  );

  const overviewSection = (
    <div className="flex flex-col gap-4">
      {booking.guest_note && (
        <p className="rounded-block bg-ochre/50 px-4 py-3 text-[15px] leading-relaxed text-ink">
          <span className="font-semibold">{t('detail.guestNoteFromBooking.title')}:</span> {booking.guest_note}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-row bg-paper p-4">
          <Icon name="guests" size={20} className="text-tf-orange-text" />
          <div className="mt-2 text-[16px] font-semibold text-ink">{t('detail.party', { count: booking.party_size })}</div>
        </div>
        <div className="rounded-row bg-paper p-4">
          <div className="text-[13px] font-medium text-muted">
            {t('detail.zone')} · {t('detail.tables')}
          </div>
          <div className="mt-1 text-[16px] font-semibold text-ink">
            {booking.zone_name ?? '—'} · {booking.table_labels.length > 0 ? booking.table_labels.join(', ') : '—'}
          </div>
        </div>
      </div>

      {booking.deposit_amount_cents !== null && booking.deposit_amount_cents > 0 && (
        <div className="text-[15px] font-medium text-ink">
          {t('detail.deposit', { amount: currencyFormatter.format(booking.deposit_amount_cents / 100) })}
        </div>
      )}

      {showDeductFromBill && (
        <div
          className="rounded-row bg-peach px-4 py-3 text-[14px] font-medium text-ink"
          data-testid="detail-deposit-deduct"
        >
          {t('detail.deductFromBill', { amount: currencyFormatter.format(depositAmountCents / 100) })}
        </div>
      )}

      <DeliveryTimeline
        delivery={delivery}
        locale={locale}
        canRetryRefund={canRefundDeposit}
        onRetryRefund={handleRetryRefund}
        retryingRefund={actions.pending}
        retryError={refundRetryError}
      />
    </div>
  );

  const historySection = <BookingHistory history={history} locale={locale} />;
  const guestSection = <GuestSummary summary={guestSummary} guestNote={guestNote} locale={locale} />;

  const actionsRow = (
    <div className="flex flex-col gap-2 border-t border-hairline pt-4">
      <div className="flex flex-wrap gap-2">
        {canMarkAttended && (
          <button
            type="button"
            onClick={handleAttend}
            disabled={actions.pending}
            data-testid="detail-mark-attended"
            className={primaryButtonClass}
          >
            {t('action.markAttended')}
          </button>
        )}
        {canMarkNoShow && (
          <button
            type="button"
            onClick={handleNoShowClick}
            disabled={actions.pending || !noShowGraceElapsed}
            title={noShowGraceElapsed ? undefined : t('action.tooltip.tooEarly')}
            data-testid="detail-mark-noshow"
            className={activeButtonClass}
          >
            {t('action.markNoShow')}
          </button>
        )}
        {canCancel && (
          <button
            type="button"
            onClick={() => setShowCancelDialog(true)}
            disabled={actions.pending}
            data-testid="detail-cancel"
            className={destructiveButtonClass}
          >
            {t('action.cancel')}
          </button>
        )}
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowEditDialog(true)}
            disabled={actions.pending}
            data-testid="detail-edit"
            className={activeButtonClass}
          >
            {t('action.edit')}
          </button>
        )}
      </div>
      {actionError && (
        <p className="text-[13px] text-danger" data-testid="detail-action-error">
          {errorLabel(actionError)}
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {header}

      {/* Desktop (>=768px): everything stacked, one scroll. Both this block
          and the phone block below are always mounted (CSS toggles which is
          visible) — same dual-mount pattern as D2.1's DetailPanel/DetailSheet.
          data-testid + :visible scoping in tests distinguishes them. */}
      <div className="hidden md:flex md:flex-col gap-5" data-testid="detail-body-desktop">
        {overviewSection}
        {guestSection}
        {historySection}
        {actionsRow}
      </div>

      {/* Phone (<768px): tabbed. Actions stay visible on every tab. */}
      <div className="md:hidden flex flex-col gap-4" data-testid="detail-body-phone">
        <DetailTabs active={activeTab} onChange={setActiveTab} />
        {activeTab === 'overview' && overviewSection}
        {activeTab === 'history' && historySection}
        {activeTab === 'guest' && guestSection}
        {actionsRow}
      </div>

      <CancelDialog
        open={showCancelDialog}
        onCancel={() => setShowCancelDialog(false)}
        onConfirm={handleCancelConfirm}
        pending={actions.pending}
        depositState={delivery.depositIntent.state}
        depositAmountCents={delivery.depositIntent.amountCents}
        locale={locale}
      />

      <NoShowDialog
        open={showNoShowDialog}
        onCancel={() => setShowNoShowDialog(false)}
        onConfirm={() => void handleNoShow()}
        pending={actions.pending}
        depositAmountCents={depositAmountCents}
        locale={locale}
      />

      {showEditDialog && (
        <BookingEditDialog
          open={showEditDialog}
          onClose={() => setShowEditDialog(false)}
          onSubmit={actions.edit}
          pending={actions.pending}
          locale={locale}
          zones={zones}
          booking={{
            slot_time: booking.slot_time,
            party_size: booking.party_size,
            zone_id: booking.zone_id,
            table_ids: booking.table_ids,
            guest_note: booking.guest_note,
          }}
        />
      )}
    </div>
  );
}
