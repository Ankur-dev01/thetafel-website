'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import ConfirmDialog from '@/components/dashboard/ui/ConfirmDialog';

type PaymentStatus = 'pending' | 'paid' | 'open_tab' | 'refunded';

type CancelOrderDialogProps = {
  open: boolean;
  onCancel: () => void;
  onConfirm: (reason?: string) => void;
  pending: boolean;
  paymentStatus: PaymentStatus;
  totalCents: number;
  locale: 'nl' | 'en';
};

const MAX_REASON_LENGTH = 500;

export default function CancelOrderDialog({
  open,
  onCancel,
  onConfirm,
  pending,
  paymentStatus,
  totalCents,
  locale,
}: CancelOrderDialogProps) {
  const t = useTranslations('dashboard.orders.cancel.dialog');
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
      <p>{t('body')}</p>

      {paymentStatus === 'paid' && (
        <p className="text-[13px] text-tf-orange-text bg-ochre/30 rounded-lg px-3 py-2">
          {t('paid.info', { amount: currencyFormatter.format(totalCents / 100) })}
        </p>
      )}
      {paymentStatus === 'open_tab' && (
        <p className="text-[13px] text-muted bg-paper rounded-row px-3 py-2">{t('openTab.info')}</p>
      )}

      <div>
        <label
          htmlFor="cancel-order-reason"
          className="block text-[14px] text-muted mb-1 font-semibold"
        >
          {t('reason.label')}
        </label>
        <textarea
          id="cancel-order-reason"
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
      cancelLabel={t('back')}
      destructive
      pending={pending}
    />
  );
}
