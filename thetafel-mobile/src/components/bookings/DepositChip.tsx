// Status chip + optional retry button for a booking's `deposit` object
// (contract §5). Pure presentation — the retry call is wired by the
// caller via `onRetry`, gated on `me.can.deposit_refund`.

import { StyleSheet, View } from 'react-native';

import { Button, StatusChip, Text, type Status } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';
import type { DepositObject, DepositStatus } from '@/lib/bookings/types';

const STATUS_MAP: Record<DepositStatus, Status> = {
  paid: 'confirmed',
  pending: 'pending',
  refunded: 'seated',
  kept: 'pending',
  // StatusChip has no explicit danger variant yet; `cancelled` is the
  // red-tinted chip, which reads correctly for a failed state.
  refund_failed: 'cancelled',
  failed: 'cancelled',
};

const LABEL_KEY: Record<DepositStatus, string> = {
  paid: 'orders.deposit.paid',
  pending: 'orders.deposit.pending',
  refunded: 'orders.deposit.refunded',
  kept: 'orders.deposit.kept',
  refund_failed: 'orders.deposit.refundFailed',
  failed: 'orders.deposit.failed',
};

type Props = {
  deposit: NonNullable<DepositObject>;
  /** Current locale, so we pick the right `line` string without recomputing. */
  locale: 'nl' | 'en';
  /** Owner / manager retry handler. Shown only for `refund_failed`. */
  onRetryRefund?: () => void;
  retrying?: boolean;
};

export function DepositChip({ deposit, locale, onRetryRefund, retrying }: Props) {
  const { t } = useT();
  const line = deposit.status === 'paid' ? (deposit.line?.[locale] ?? null) : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <StatusChip status={STATUS_MAP[deposit.status]} label={t(LABEL_KEY[deposit.status])} />
      </View>
      {line ? (
        <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
          {line}
        </Text>
      ) : null}
      {deposit.status === 'refund_failed' && onRetryRefund ? (
        <View style={{ marginTop: spacing.sm }}>
          <Button
            label={retrying ? t('orders.refund.submitting') : t('orders.deposit.retryRefund')}
            variant="secondary"
            onPress={onRetryRefund}
            loading={retrying}
            disabled={retrying}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
