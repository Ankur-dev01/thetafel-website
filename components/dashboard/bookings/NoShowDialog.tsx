'use client';

import { useTranslations } from 'next-intl';
import ConfirmDialog from '@/components/dashboard/ui/ConfirmDialog';

type NoShowDialogProps = {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  pending: boolean;
  /** Paid deposit that will be kept. The dialog is only opened when there is one. */
  depositAmountCents: number;
  locale: 'nl' | 'en';
};

export default function NoShowDialog({
  open,
  onCancel,
  onConfirm,
  pending,
  depositAmountCents,
  locale,
}: NoShowDialogProps) {
  const t = useTranslations('dashboard.bookings.action.dialog.noShow');
  const amount = new Intl.NumberFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    style: 'currency',
    currency: 'EUR',
  }).format(depositAmountCents / 100);

  return (
    <ConfirmDialog
      open={open}
      onCancel={onCancel}
      onConfirm={onConfirm}
      title={t('title')}
      body={
        <div className="flex flex-col gap-3">
          <p>{t('body')}</p>
          <p
            className="text-[13px] text-tf-orange-text bg-[#fdf3e0] rounded-lg px-3 py-2"
            data-testid="noshow-dialog-deposit"
          >
            {t('deposit', { amount })}
          </p>
        </div>
      }
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      destructive
      pending={pending}
    />
  );
}
