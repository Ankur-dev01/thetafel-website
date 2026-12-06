'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import ConfirmDialog from '@/components/dashboard/ui/ConfirmDialog';

type RefundOrderDialogProps = {
  open: boolean;
  onCancel: () => void;
  onConfirm: (reason?: string) => void;
  pending: boolean;
  totalCents: number;
  locale: 'nl' | 'en';
  /** Localised failure text shown inside the dialog; the confirm button stays available (retryable). */
  errorMessage?: string | null;
};

const MAX_REASON_LENGTH = 500;

export default function RefundOrderDialog({
  open,
  onCancel,
  onConfirm,
  pending,
  totalCents,
  locale,
  errorMessage,
}: RefundOrderDialogProps) {
  const t = useTranslations('dashboard.orders.refund.dialog');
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
      <p>{t('body', { amount: currencyFormatter.format(totalCents / 100) })}</p>
      <p className="text-[13px] text-muted">{t('note')}</p>

      <div>
        <label
          htmlFor="refund-order-reason"
          className="block text-[14px] text-muted mb-1 font-semibold"
        >
          {t('reason.label')}
        </label>
        <textarea
          id="refund-order-reason"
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

      {errorMessage && (
        <p className="text-[13px] text-danger" role="alert" data-testid="refund-dialog-error">
          {errorMessage}
        </p>
      )}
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
      cancelLabel={t('back')}
      destructive
      pending={pending}
      pendingLabel={t('confirming')}
    />
  );
}
