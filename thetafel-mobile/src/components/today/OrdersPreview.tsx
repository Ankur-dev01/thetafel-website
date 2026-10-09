import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import type { TodayOrder, TodayOrderStatus } from '@/api';
import { Card, EmptyState, ListRow } from '@/components/composite';
import { Button, StatusChip, Text, type Status } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { formatEuros, formatTime } from '@/lib/format';
import { useT } from '@/i18n';

type Props = {
  orders: TodayOrder[];
};

const STATUS_MAP: Record<TodayOrderStatus, Status> = {
  pending: 'pending',
  confirmed: 'confirmed',
  preparing: 'in-progress',
  ready: 'ready',
  served: 'completed',
  completed: 'completed',
  cancelled: 'cancelled',
  refunded: 'cancelled',
};

const ACTIVE_STATUSES: TodayOrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
];

export function OrdersPreview({ orders }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).slice(0, 4);

  if (active.length === 0) {
    return (
      <Card>
        <View style={styles.sectionHeader}>
          <Text variant="h3">{t("inline_text.activeOrders")}</Text>
        </View>
        <EmptyState
          title={t("empty.noActiveOrders")}
          description="Everything is served or closed. New orders will appear here."
          actionLabel="View all orders"
          onAction={() => router.push('/orders')}
        />
      </Card>
    );
  }

  return (
    <Card padding="none">
      <View style={styles.header}>
        <View style={styles.sectionHeader}>
          <Text variant="h3">{t("inline_text.activeOrders")}</Text>
          <Text tone="muted" variant="caption">
            {orders.length} total
          </Text>
        </View>
      </View>
      {active.map((o, i) => (
        <View key={o.id}>
          <ListRow
            title={`Order ${o.order_ref}`}
            subtitle={`${labelFor(o)} · ${formatEuros(o.total_cents)}`}
            meta={formatTime(o.pickup_time ?? o.created_at)}
            trailing={<StatusChip status={STATUS_MAP[o.status]} />}
            onPress={() => router.push(`/orders/${o.id}`)}
          />
          {i < active.length - 1 ? <View style={styles.divider} /> : null}
        </View>
      ))}
      <View style={styles.footer}>
        <Button
          label={t("today_labels.seeAllOrders")}
          variant="ghost"
          onPress={() => router.push('/orders')}
          fullWidth
        />
      </View>
    </Card>
  );
}

function labelFor(order: TodayOrder): string {
  const type = order.order_type === 'takeaway' ? 'Takeaway' : 'QR';
  const who = order.guest_name ? ` · ${order.guest_name}` : '';
  return `${type}${who}`;
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginHorizontal: spacing.base,
  },
  footer: {
    padding: spacing.md,
  },
});
