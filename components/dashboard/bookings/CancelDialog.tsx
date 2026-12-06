'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import ConfirmDialog from '@/components/dashboard/ui/ConfirmDialog';

import type { DepositDeliveryState as DepositState } from '@/lib/dashboard/bookings/depositState';

type CancelDialogProps = {
  open: boolean;
  onCancel: () => void;
  onConfirm: (reason?: string) => void;
  pending: boolean;
  depositState: DepositState;
  depositAmountCents: number | null;
  locale: 'nl' | 'en';
};

const MAX_REASON_LENGTH = 500;

export default function CancelDialog({
  open,
  onCancel,
  onConfirm,
  pending,
  depositState,
  depositAmountCents,
  locale,
}: CancelDialogProps) {
  const t = useTranslations('dashboard.bookings.action.dialog.cancel');
  const [reason, setReason] = useState('');

  const currencyFormatter = new Intl.NumberFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    style: 'currency',
    currency: 'EUR',
  });

  function handleConfirm() {
    onConfirm(reason.trim().length > 0 ? reason.trim() : undefined);
  }

  function handleCancel() {
    setReason('');
    onCancel();
  }

  const body = (
    <div className="flex flex-col gap-3">
      <p>{depositState === 'paid' ? t('bodyWithDeposit') : t('body')}</p>

      {depositState === 'paid' && depositAmountCents !== null && (
        <div
          className="flex flex-col gap-1 text-[13px] text-tf-orange-text bg-ochre/30 rounded-lg px-3 py-2"
          data-testid="cancel-dialog-deposit"
        >
          <p>{t('deposit.paid', { amount: currencyFormatter.format(depositAmountCents / 100) })}</p>
          <p>{t('deposit.timing')}</p>
          <p>{t('deposit.guestEmail')}</p>
        </div>
      )}
      {depositState === 'pending' && (
        <p className="text-[13px] text-tf-orange-text bg-ochre/30 rounded-lg px-3 py-2">{t('deposit.pending')}</p>
      )}

      <div>
        <label
          htmlFor="cancel-reason"
          className="block text-[14px] text-muted mb-1 font-semibold"
        >
          {t('reason.label')}
        </label>
        <textarea
          id="cancel-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value.slice(0, MAX_REASON_LENGTH))}
          disabled={pending}
          rows={3}
          className="w-full rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper resize-none focus:outline-none focus:ring-2 focus:ring-amber font-normal"
        />
        <div className="text-right text-[11px] text-muted mt-1">
          {reason.length}/{MAX_REASON_LENGTH}
        </div>
      </div>
    </div>
  );

  return (
    <ConfirmDialog
      open={open}
      onCancel={handleCancel}
      onConfirm={handleConfirm}
      title={t('title')}
      body={body}
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      destructive
      pending={pending}
      pendingLabel={depositState === 'paid' ? t('deposit.refunding') : undefined}
    />
  );
}
