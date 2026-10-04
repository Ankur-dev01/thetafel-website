import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Badge, Text } from '@/components/primitives';
import { palette, semantic, spacing } from '@/design-system';
import { formatEuros, formatTime } from '@/lib/format';
import { elapsedLabel } from '@/lib/orders/state';
import {
  ORDER_TYPE_LABELS,
  type OrderListRow,
} from '@/lib/orders/types';

import { OrderStatusChip } from './OrderStatusChip';

type Props = {
  order: OrderListRow;
  now: Date;
  onPress: () => void;
};

export function OrderCard({ order, now, onPress }: Props) {
  const type = ORDER_TYPE_LABELS[order.order_type].en;
  const tableOrTab = order.table_label
    ? `Table ${order.table_label}`
    : order.tab_id
      ? 'On tab'
      : order.order_type === 'takeaway'
        ? 'Takeaway'
        : 'No table';
  const guest = order.guest_name ?? '—';

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <Card padding="md" style={pressed ? styles.pressed : undefined}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.refRow}>
                <Text variant="h3">{order.order_ref}</Text>
                <Badge
                  label={type}
                  tone={order.order_type === 'takeaway' ? 'accent' : 'neutral'}
                />
              </View>
              <Text tone="secondary" variant="caption" style={{ marginTop: 2 }}>
                {tableOrTab} · {guest}
              </Text>
            </View>
            <OrderStatusChip status={order.status} />
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaCell}>
              <Text variant="overline" tone="muted">
                ELAPSED
              </Text>
              <Text variant="bodyStrong">{elapsedLabel(order.created_at, now)}</Text>
            </View>
            <View style={styles.metaCell}>
              <Text variant="overline" tone="muted">
                {order.pickup_time ? 'PICKUP' : 'PLACED'}
              </Text>
              <Text variant="bodyStrong">
                {formatTime(order.pickup_time ?? order.created_at)}
              </Text>
            </View>
            <View style={[styles.metaCell, styles.metaRight]}>
              <Text variant="overline" tone="muted">
                TOTAL
              </Text>
              <Text variant="bodyStrong">{formatEuros(order.total_cents)}</Text>
              <Text tone="muted" variant="caption">
                {order.item_count} {order.item_count === 1 ? 'item' : 'items'}
              </Text>
            </View>
          </View>
        </Card>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    backgroundColor: semantic.bg.muted,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  refRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    gap: spacing.md,
  },
  metaCell: {
    flex: 1,
    gap: 2,
  },
  metaRight: {
    alignItems: 'flex-end',
  },
});

// silence unused palette import if not directly used
void palette;
