import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Badge, Text } from '@/components/primitives';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useCanAcceptOrders, useCanOpenAppTab } from '@/hooks/useMe';
import { useT } from '@/i18n';
import { formatEuros, formatTime } from '@/lib/format';
import {
  advanceButtonLabelKey,
  awaitsTabClose,
  elapsedLabel,
  legalAdvanceTarget,
} from '@/lib/orders/state';
import {
  ORDER_TYPE_LABELS,
  type OrderListRow,
  type OrderStatus,
} from '@/lib/orders/types';

import { OrderItemsList } from './OrderItemsList';
import { OrderStatusChip } from './OrderStatusChip';

export type AdvanceResult = { ok: true } | { ok: false; code: string | null };

type Props = {
  order: OrderListRow;
  now: Date;
  onPress: () => void;
  /** Larger text + taller touch targets for kitchen staff. P0-3b. */
  large?: boolean;
  /** When provided + `large`, renders a full-width advance CTA directly on
   *  the card (kitchen flow). Caller is responsible for the actual API
   *  call via `orders.advance(id, to)`. The CTA stays in a "spinner"
   *  state until the returned promise resolves. On an
   *  `already_advanced` 409 the parent should refresh its order list; the
   *  button doesn't optimistically update. */
  onAdvance?: (orderId: string, to: OrderStatus) => Promise<AdvanceResult>;
};

export function OrderCard({ order, now, onPress, large, onAdvance }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t, i18n } = useT();
  const lang: 'nl' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'nl';
  const [advancing, setAdvancing] = useState(false);
  const refVariant = large ? 'displayL' : 'h3';
  const metaVariant = large ? 'h2' : 'bodyStrong';
  const type = ORDER_TYPE_LABELS[order.order_type][lang];
  const tableOrTab = order.table_label
    ? t('order_labels.table', { label: order.table_label })
    : order.tab_id
      ? t('order_labels.onTab')
      : order.order_type === 'takeaway'
        ? t('order_labels.takeaway')
        : t('order_labels.noTable');
  const guest = order.guest_name ?? '—';

  // Buttons follow the server's own map (APP-9): no "Complete" on a served
  // pay-at-table order; it finishes when its tab is closed.
  // APP-12: kitchen can't accept an unpaid pending order (order.accept).
  const mayAccept = useCanAcceptOrders();
  const target = legalAdvanceTarget(order);
  const next = target === 'confirmed' && !mayAccept ? null : target;
  const advanceKey = next ? advanceButtonLabelKey(order) : null;
  const waitsForTab = awaitsTabClose(order) && order.tab_id != null;
  // APP-11: kitchen staff don't handle bills and have no Tables tab, so the
  // link would go nowhere. Same check as the route guard (AppTabs).
  const canOpenTab = useCanOpenAppTab('tables');
  const showInlineAdvance = large && !!onAdvance && next != null && advanceKey != null;
  const advanceLabel = advanceKey ? t(advanceKey) : '';

  async function handleAdvance() {
    if (!onAdvance || !next || advancing) return;
    setAdvancing(true);
    try {
      // Non-optimistic: wait for the server. The caller refreshes its
      // list on success / on `already_advanced` so this card re-renders
      // against the new status.
      await onAdvance(order.id, next);
    } finally {
      setAdvancing(false);
    }
  }

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <Card
          padding={large ? 'lg' : 'md'}
          style={pressed ? styles.pressed : undefined}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.refRow}>
                <Text variant={refVariant}>{order.order_ref}</Text>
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

          {order.items && order.items.length > 0 ? (
            <View style={styles.itemsBlock}>
              <OrderItemsList items={order.items} guestNote={order.guest_note} large={large} />
            </View>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaCell}>
              <Text variant="overline" tone="muted">
                {t('order_labels.elapsed')}
              </Text>
              <Text variant={metaVariant}>{elapsedLabel(order.created_at, now, lang)}</Text>
            </View>
            <View style={styles.metaCell}>
              <Text variant="overline" tone="muted">
                {order.pickup_time ? t('order_labels.pickup') : t('order_labels.placed')}
              </Text>
              <Text variant={metaVariant}>
                {formatTime(order.pickup_time ?? order.created_at, lang)}
              </Text>
            </View>
            <View style={[styles.metaCell, styles.metaRight]}>
              <Text variant="overline" tone="muted">
                {t('order_labels.total')}
              </Text>
              <Text variant={metaVariant}>{formatEuros(order.total_cents)}</Text>
              <Text tone="muted" variant="caption">
                {t(order.item_count === 1 ? 'order_labels.itemOne' : 'order_labels.itemsMany', { count: order.item_count })}
              </Text>
            </View>
          </View>

          {showInlineAdvance ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={advanceLabel}
              accessibilityState={{ disabled: advancing }}
              disabled={advancing}
              onPress={handleAdvance}
              style={({ pressed: p }) => [
                styles.advance,
                {
                  backgroundColor: p ? semantic.accent.primaryPressed : semantic.accent.primary,
                  opacity: advancing ? 0.6 : 1,
                },
              ]}>
              <Text variant="h2" style={{ color: palette.cream }}>
                {advancing ? `${advanceLabel}…` : advanceLabel}
              </Text>
            </Pressable>
          ) : null}

          {waitsForTab && !canOpenTab ? (
            <View style={styles.tabHint}>
              <Text tone="secondary" variant="caption" style={{ flex: 1 }}>
                {t('orders_tab.awaitsClose')}
              </Text>
            </View>
          ) : null}

          {waitsForTab && canOpenTab ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t('orders_tab.viewTab')}
              onPress={() => router.push(`/tables/${order.tab_id}`)}
              hitSlop={8}
              style={styles.tabHint}>
              <Text tone="secondary" variant="caption" style={{ flex: 1 }}>
                {t('orders_tab.awaitsClose')}
              </Text>
              <Text tone="accent" variant="bodyStrong">
                {t('orders_tab.viewTab')} ›
              </Text>
            </Pressable>
          ) : null}
        </Card>
      )}
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    pressed: {
      backgroundColor: semantic.bg.muted,
    },
    tabHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: semantic.border.default,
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
    itemsBlock: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: semantic.border.default,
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
    advance: {
      marginTop: spacing.lg,
      minHeight: 64,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
  });
