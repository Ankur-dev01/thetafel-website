// Refund-order confirm sheet.
//
// Contract §5 Orders: `POST /api/dashboard/orders/{id}/refund { reason? }`
// is a REAL Mollie refund (full amount), gated on `order_refund`
// (owner / manager). On confirm this sheet calls `onConfirm(reason)` and
// the caller handles the HTTP request; failure codes (`already_refunded`,
// `refund_failed`, `refund_in_progress`) surface as toasts, not through
// this sheet.
//
// Never updates the parent screen optimistically — the parent should
// render "Refunding…" while the request is in flight.

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Sheet } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { formatMoneyCents, useT } from '@/i18n';

const MAX = 500;

type Props = {
  visible: boolean;
  /** Order total in cents — shown in the confirm copy so staff see the
   *  amount they're about to refund. `null` suppresses the amount line. */
  amountCents: number | null;
  submitting?: boolean;
  onDismiss: () => void;
  onConfirm: (reason: string | undefined) => Promise<void> | void;
};

export function RefundOrderSheet({
  visible,
  amountCents,
  submitting,
  onDismiss,
  onConfirm,
}: Props) {
  const { t } = useT();
  const [reason, setReason] = useState('');

  // Reset the draft reason on the open edge.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) setReason('');
  }, [visible]);

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t('orders.refund.title')}
      subtitle={t('orders.refund.preamble')}
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        <Card variant="well">
          {amountCents != null ? (
            <Text variant="bodyStrong">
              {t('orders.refund.amount', { amount: formatMoneyCents(amountCents) })}
            </Text>
          ) : null}
          <Text
            tone="secondary"
            variant="caption"
            style={{ marginTop: spacing.xs }}>
            {t('orders.refund.mollieNote')}
          </Text>
        </Card>

        <Input
          label={t('orders.refund.reasonLabel', { max: MAX })}
          placeholder={t('orders.refund.reasonPlaceholder')}
          value={reason}
          onChangeText={(txt) => setReason(txt.slice(0, MAX))}
          multiline
          numberOfLines={4}
          editable={!submitting}
        />
        <Text tone="muted" variant="caption">
          {reason.trim().length} / {MAX}
        </Text>

        <View style={styles.actions}>
          <Button
            label={t('orders.refund.keep')}
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            fullWidth
          />
          <Button
            label={submitting ? t('orders.refund.submitting') : t('orders.refund.confirm')}
            variant="destructive"
            onPress={() => {
              const trimmed = reason.trim();
              void onConfirm(trimmed.length > 0 ? trimmed : undefined);
            }}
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
