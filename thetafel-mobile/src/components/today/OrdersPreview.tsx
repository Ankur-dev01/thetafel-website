import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import type { TodayOrder, TodayOrderStatus, TodayPayload } from '@/api';
import { Card, EmptyState, ListRow } from '@/components/composite';
import { Button, StatusChip, Text, type Status } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { formatEuros, formatTime } from '@/lib/format';
import { useT } from '@/i18n';

type Props = {
  orders: TodayOrder[];
  openTabs: TodayPayload['tiles']['open_tabs'];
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

const KITCHEN_STATUSES: TodayOrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
];

/** Still needs staff: in the kitchen, or served but not on a tab (needs "Complete"). */
function needsAction(o: TodayOrder): boolean {
  return KITCHEN_STATUSES.includes(o.status) || (o.status === 'served' && o.tab_id == null);
}

export function OrdersPreview({ orders, openTabs }: Props) {
  const { t } = useT();
  const { locale } = useRestaurantTime();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const needing = orders.filter(needsAction);
  const active = needing.slice(0, 4);

  if (active.length === 0) {
    // Before APP-9 a served order on an open tab made this card say "no active
    // orders" while €42 was still open. Open tabs now show here until closed.
    if (openTabs.count > 0) {
      const tabs = openTabs.tabs ?? [];
      const amount = formatEuros(openTabs.total_cents, locale);
      const single = openTabs.count === 1 && tabs.length === 1 ? tabs[0] : null;
      return (
        <Card>
          <View style={styles.sectionHeader}>
            <Text variant="h3">{t('inline_text.activeOrders')}</Text>
          </View>
          <EmptyState
            title={
              openTabs.count === 1
                ? t('today_orders.openTabsOne', { amount })
                : t('today_orders.openTabsOther', { count: openTabs.count, amount })
            }
            description={t('today_orders.openTabsHint')}
            actionLabel={single ? t('today_orders.openTabOne') : t('today_orders.openTabOther')}
            onAction={() => router.push(single ? `/tables/${single.id}` : { pathname: '/tables', params: { segment: 'tabs' } })}
          />
        </Card>
      );
    }
    return (
      <Card>
        <View style={styles.sectionHeader}>
          <Text variant="h3">{t('inline_text.activeOrders')}</Text>
        </View>
        <EmptyState
          title={t('empty.noActiveOrders')}
          description={t('today_orders.emptyDescription')}
          actionLabel={t('today_orders.viewAll')}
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
            {/* Counts the active orders this card is about — it used to count
                every order of the day (finished and cancelled too), so the
                number never matched the list under "Active orders". */}
            {t('today_orders.total', { count: needing.length })}
          </Text>
        </View>
      </View>
      {active.map((o, i) => (
        <View key={o.id}>
          <ListRow
            title={`${t('orders.detailTitle')} ${o.order_ref}`}
            subtitle={`${labelFor(o, t('order_labels.takeaway'))} · ${formatEuros(o.total_cents)}`}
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

function labelFor(order: TodayOrder, takeawayLabel: string): string {
  const type = order.order_type === 'takeaway' ? takeawayLabel : 'QR';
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
