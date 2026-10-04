import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { semantic, spacing } from '@/design-system';
import {
  advanceButtonLabel,
  canCancel,
  canRefund,
  legalAdvanceTarget,
} from '@/lib/orders/state';
import type { OrderListRow } from '@/lib/orders/types';

type Props = {
  visible: boolean;
  order: OrderListRow | null;
  isOwner: boolean;
  submitting: 'advance' | null;
  onDismiss: () => void;
  onAdvance: () => void;
  onCancel: () => void;
  onRefund: () => void;
};

export function OrderActionsSheet({
  visible,
  order,
  isOwner,
  submitting,
  onDismiss,
  onAdvance,
  onCancel,
  onRefund,
}: Props) {
  if (!order) return null;

  const nextStatus = legalAdvanceTarget(order.status, order.order_type);
  const advanceLabel = advanceButtonLabel(order.status, order.order_type);
  const showCancel = canCancel(order);
  const showRefund = isOwner && canRefund(order);

  const hasAnyAction = !!(nextStatus && advanceLabel) || showCancel || showRefund;

  return (
    <Sheet visible={visible} onDismiss={onDismiss} title="Actions">
      <View style={{ gap: spacing.md }}>
        {nextStatus && advanceLabel ? (
          <Button
            label={submitting === 'advance' ? 'Working…' : advanceLabel}
            onPress={onAdvance}
            loading={submitting === 'advance'}
            fullWidth
          />
        ) : null}

        {showCancel ? (
          <Button
            label="Cancel order"
            variant="destructive"
            onPress={onCancel}
            disabled={submitting !== null}
            fullWidth
          />
        ) : null}

        {showRefund ? (
          <Button
            label="Refund"
            variant="secondary"
            onPress={onRefund}
            disabled={submitting !== null}
            fullWidth
          />
        ) : null}

        {!hasAnyAction ? (
          <Text tone="secondary" style={{ textAlign: 'center' }}>
            No further actions are available for this order.
          </Text>
        ) : null}

        {!isOwner && canRefund(order) ? (
          <View style={styles.notice}>
            <Text tone="muted" variant="caption" style={{ textAlign: 'center' }}>
              Refund is available for owners only.
            </Text>
          </View>
        ) : null}

        <Button label="Close" variant="ghost" onPress={onDismiss} fullWidth />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    paddingTop: spacing.md,
  },
});
