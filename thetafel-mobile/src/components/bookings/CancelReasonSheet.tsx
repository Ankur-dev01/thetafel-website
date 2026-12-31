import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Notice, Sheet } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { formatMoneyCents, useT } from '@/i18n';
import type { DepositObject } from '@/lib/bookings/types';

type Props = {
  visible: boolean;
  /** Deposit object from the booking (contract §5). When present and
   *  `status === 'paid'` we render the mandatory full-refund copy from
   *  contract §5 verbatim ("Terugbetaling duurt 1–3 werkdagen via
   *  Mollie…" / "Refunds take 1–3 business days…"). Pass `null` if the
   *  server hasn't returned the rich `deposit` yet. */
  deposit?: DepositObject;
  onDismiss: () => void;
  onConfirm: (reason: string | undefined) => Promise<void> | void;
  submitting?: boolean;
};

const MAX_REASON = 500;

// Bottom sheet for capturing an optional cancellation reason before hitting
// POST /api/dashboard/bookings/[id]/cancel. Server accepts a missing body
// too; the operator can submit without a reason.
export function CancelReasonSheet({
  visible,
  deposit,
  onDismiss,
  onConfirm,
  submitting,
}: Props) {
  const { t } = useT();
  const [reason, setReason] = useState('');

  // Reset the draft on the open edge so a prior reason doesn't leak into
  // a new cancellation.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) setReason('');
  }, [visible]);

  async function handleConfirm() {
    const trimmed = reason.trim();
    await onConfirm(trimmed.length > 0 ? trimmed : undefined);
  }

  const hasPaidDeposit = deposit?.status === 'paid' && deposit.amount_cents > 0;

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t('bookings_dialog.cancelTitle')}
      subtitle={t('bookings_dialog.cancelSubtitle')}
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        {hasPaidDeposit ? (
          <Notice tone="attention" icon="euro">
            {t('bookings_dialog.cancelPaidDeposit', {
                amount: formatMoneyCents(deposit!.amount_cents),
              })}
          </Notice>
        ) : null}
        <Input
          label={t('bookings_dialog.cancelReasonLabel', { max: MAX_REASON })}
          placeholder={t('bookings_dialog.cancelReasonPlaceholder')}
          value={reason}
          onChangeText={(txt) => setReason(txt.slice(0, MAX_REASON))}
          multiline
          numberOfLines={4}
          editable={!submitting}
        />
        <Text tone="muted" variant="caption">
          {reason.trim().length} / {MAX_REASON}
        </Text>
        <View style={styles.actions}>
          <Button
            label={t('bookings_dialog.cancelKeep')}
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            fullWidth
          />
          <Button
            label={submitting ? t('bookings_dialog.cancelSubmitting') : t('bookings_dialog.cancelConfirm')}
            variant="destructive"
            onPress={handleConfirm}
            loading={submitting}
            fullWidth
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Stacked: these labels are too long to sit side by side. The action comes
  // first, "keep" sits at the bottom.
  actions: {
    flexDirection: 'column-reverse',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
