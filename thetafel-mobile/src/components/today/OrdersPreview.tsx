import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import type { TodayOrder, TodayOrderStatus, TodayPayload } from '@/api';
import { Card, EmptyState } from '@/components/composite';
import { PressableScale, SectionTitle } from '@/components/kit';
import { Button, IconButton, StatusChip, Text, type Status } from '@/components/primitives';
import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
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
  const { semantic, isDark } = useTheme();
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
          <SectionTitle title={t('inline_text.activeOrders')} />
          <EmptyState
            title={
              openTabs.count === 1
                ? t('today_orders.openTabsOne', { amount })
                : t('today_orders.openTabsOther', { count: openTabs.count, amount })
            }
            description={t('today_orders.openTabsHint')}
            actionLabel={single ? t('today_orders.openTabOne') : t('today_orders.openTabOther')}
            onAction={() => (single ? router.push(`/tables/${single.id}`, { withAnchor: true }) : router.push({ pathname: '/tables', params: { segment: 'tabs' } }))}
          />
        </Card>
      );
    }
    return (
      <Card>
        <SectionTitle title={t('inline_text.activeOrders')} onSeeAll={() => router.push('/orders')} seeAllLabel={t('today_labels.seeAllOrders')} />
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
    // Redesign: the web's ink "Active orders" panel — cream-on-ink in light
    // mode, a raised charcoal panel in dark mode — with one dark row per order.
    <Card variant="ink" padding="sm" style={isDark && { borderWidth: 1, borderColor: semantic.border.default }}>
      <View style={styles.header}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text variant="h2" style={{ color: '#fff6ec' }} numberOfLines={1}>
              {t('inline_text.activeOrders')}
            </Text>
            {/* Counts the active orders this card is about (not every order of the day). */}
            <Text style={[styles.count, { marginTop: 2 }]}>{t('today_orders.total', { count: needing.length })}</Text>
          </View>
          <IconButton icon="arrow" variant="light" size={44} accessibilityLabel={t('today_labels.seeAllOrders')} onPress={() => router.push('/orders')} />
        </View>
      </View>
      <View style={{ gap: spacing.sm }}>
        {active.map((o) => (
          <PressableScale
            key={o.id}
            accessibilityRole="button"
            accessibilityLabel={`${t('orders.detailTitle')} ${o.order_ref}`}
            scaleTo={0.985}
            onPress={() => router.push(`/orders/${o.id}`, { withAnchor: true })}
            style={({ pressed }) => [styles.orderRow, pressed && { backgroundColor: '#2a2826' }]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.ref} numberOfLines={1}>
                {o.order_ref}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {labelFor(o, t('order_labels.takeaway'))} · {formatTime(o.pickup_time ?? o.created_at)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <StatusChip status={STATUS_MAP[o.status]} />
              <Text style={styles.price}>{formatEuros(o.total_cents)}</Text>
            </View>
          </PressableScale>
        ))}
      </View>
      <View style={styles.footer}>
        <Button
          label={t("today_labels.seeAllOrders")}
          variant="light"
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

const makeStyles = (_semantic: Semantic) => StyleSheet.create({
  header: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  count: { color: 'rgba(255,246,236,0.62)', fontFamily: fontFamily.monoMedium, fontSize: 12, lineHeight: 16 },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.base,
    borderRadius: radius.row,
    backgroundColor: '#1f1d1b',
  },
  ref: { color: '#fff6ec', fontFamily: fontFamily.display, fontSize: 22, lineHeight: 24, textTransform: 'uppercase' },
  meta: { color: 'rgba(255,246,236,0.66)', fontFamily: fontFamily.body, fontSize: 13, lineHeight: 18 },
  price: { color: '#fff6ec', fontFamily: fontFamily.monoMedium, fontSize: 15, lineHeight: 20 },
  footer: {
    paddingTop: spacing.md,
  },
});
