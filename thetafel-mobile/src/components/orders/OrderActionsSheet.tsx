import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import {
  advanceButtonLabelKey,
  awaitsTabClose,
  canCancel,
  canRefund,
  legalAdvanceTarget,
} from '@/lib/orders/state';
import type { OrderListRow } from '@/lib/orders/types';
import { useCanAcceptOrders, useCanCancelOrders } from '@/hooks/useMe';
import { useT } from '@/i18n';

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
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  // APP-12: hide what this role's server permissions would refuse (kitchen:
  // no accepting unpaid pending orders, no cancelling) instead of a 403.
  const mayAccept = useCanAcceptOrders();
  const mayCancel = useCanCancelOrders();
  if (!order) return null;

  const target = legalAdvanceTarget(order);
  const nextStatus = target === 'confirmed' && !mayAccept ? null : target;
  const advanceKey = nextStatus ? advanceButtonLabelKey(order) : null;
  const advanceLabel = advanceKey ? t(advanceKey) : null;
  const showCancel = mayCancel && canCancel(order);
  const showRefund = isOwner && canRefund(order);

  const hasAnyAction = !!(nextStatus && advanceLabel) || showCancel || showRefund;

  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={t("sheets_more.actionsTitle")}>
      <View style={{ gap: spacing.md }}>
        {nextStatus && advanceLabel ? (
          <Button
            label={submitting === 'advance' ? t('common.working') : advanceLabel}
            icon="arrow"
            size="lg"
            onPress={onAdvance}
            loading={submitting === 'advance'}
            fullWidth
          />
        ) : null}

        {showCancel ? (
          <Button
            label={t("orders_fields.cancelOrder")}
            variant="destructive"
            icon="close"
            size="lg"
            onPress={onCancel}
            disabled={submitting !== null}
            fullWidth
          />
        ) : null}

        {showRefund ? (
          <Button
            label={t("orders_fields.refund")}
            variant="secondary"
            icon="refund"
            size="lg"
            onPress={onRefund}
            disabled={submitting !== null}
            fullWidth
          />
        ) : null}

        {!hasAnyAction ? (
          <Text tone="secondary" style={{ textAlign: 'center' }}>
            {awaitsTabClose(order) ? t('orders_tab.awaitsClose') : t('orders_tab.noActions')}
          </Text>
        ) : null}

        {!isOwner && canRefund(order) ? (
          <View style={styles.notice}>
            <Text tone="muted" variant="caption" style={{ textAlign: 'center' }}>
              {t('orders_tab.refundNotAllowed')}
            </Text>
          </View>
        ) : null}

        <Button label={t("common.close")} variant="ghost" onPress={onDismiss} fullWidth />
      </View>
    </Sheet>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  notice: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    paddingTop: spacing.md,
  },
});
