import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { Icon, PressableScale } from '@/components/kit';
import { spacing, type Semantic } from '@/design-system';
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
  const refVariant = large ? 'displayL' : 'h2';
  const metaVariant = large ? 'numL' : 'num';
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

  const statusTone =
    order.status === 'pending' || order.status === 'confirmed'
      ? semantic.tone.attention
      : order.status === 'preparing'
        ? semantic.tone.progress
        : order.status === 'ready' || order.status === 'served'
          ? semantic.tone.done
          : semantic.tone.neutral;

  // Redesign (web phone mock): status-coloured icon disc, condensed ref, the
  // table/guest line, items, then mono meta and a big orange advance pill.
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" scaleTo={0.985}>
      {({ pressed }) => (
        <Card padding={large ? 'lg' : 'md'} style={pressed ? styles.pressed : undefined}>
          <View style={styles.headerRow}>
            <View style={[styles.disc, { backgroundColor: statusTone.bg }]}>
              <Icon name={order.order_type === 'takeaway' ? 'bag' : 'orders'} size={20} color={statusTone.fg} strokeWidth={1.9} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant={refVariant}>{order.order_ref}</Text>
              <Text tone="muted" variant="caption">
                {type}
              </Text>
            </View>
            <OrderStatusChip status={order.status} />
          </View>

          <Text
            variant="h3"
            style={[{ marginTop: spacing.md }, large ? { fontSize: 20, lineHeight: 26 } : null]}
            numberOfLines={2}
          >
            {tableOrTab}
            <Text tone="muted" variant={large ? 'h3' : 'body'} style={large ? { fontSize: 20 } : null}>{`  ·  ${guest}`}</Text>
          </Text>

          {order.items && order.items.length > 0 ? (
            <View style={styles.itemsBlock}>
              <OrderItemsList items={order.items} guestNote={order.guest_note} large={large} />
            </View>
          ) : null}

          <View style={styles.metaRow}>
            <View style={styles.metaCell}>
              <Text variant="overline" tone="muted" numberOfLines={1} adjustsFontSizeToFit>
                {t('order_labels.elapsed')}
              </Text>
              <View style={styles.iconLine}>
                <Icon name="clock" size={large ? 18 : 15} color={semantic.text.muted} />
                <Text variant={metaVariant} style={[{ flexShrink: 1 }, large ? { fontSize: 18 } : null]} numberOfLines={1} adjustsFontSizeToFit>{elapsedLabel(order.created_at, now, lang)}</Text>
              </View>
            </View>
            <View style={styles.metaCell}>
              <Text variant="overline" tone="muted">
                {order.pickup_time ? t('order_labels.pickup') : t('order_labels.placed')}
              </Text>
              <Text variant={metaVariant}>{formatTime(order.pickup_time ?? order.created_at, lang)}</Text>
            </View>
            <View style={[styles.metaCell, styles.metaRight]}>
              <Text variant="overline" tone="muted">
                {t('order_labels.total')}
              </Text>
              <Text variant="numL">{formatEuros(order.total_cents)}</Text>
              <Text tone="muted" variant="caption">
                {t(order.item_count === 1 ? 'order_labels.itemOne' : 'order_labels.itemsMany', { count: order.item_count })}
              </Text>
            </View>
          </View>

          {showInlineAdvance ? (
            <Button
              label={advancing ? `${advanceLabel}…` : advanceLabel}
              accessibilityLabel={advanceLabel}
              variant="primary"
              size="lg"
              fullWidth
              loading={advancing}
              onPress={handleAdvance}
              style={styles.advance}
            />
          ) : null}

          {waitsForTab && !canOpenTab ? (
            <View style={styles.tabHint}>
              <Icon name="tabs" size={18} color={semantic.text.muted} />
              <Text tone="secondary" variant="caption" style={{ flex: 1 }}>
                {t('orders_tab.awaitsClose')}
              </Text>
            </View>
          ) : null}

          {waitsForTab && canOpenTab ? (
            <PressableScale
              accessibilityRole="link"
              accessibilityLabel={t('orders_tab.viewTab')}
              onPress={() => router.push(`/tables/${order.tab_id}`, { withAnchor: true })}
              hitSlop={8}
              style={styles.tabHint}>
              <Icon name="tabs" size={18} color={semantic.text.muted} />
              <Text tone="secondary" variant="caption" style={{ flex: 1 }}>
                {t('orders_tab.awaitsClose')}
              </Text>
              <Text variant="bodyStrong">{t('orders_tab.viewTab')}</Text>
              <Icon name="arrow" size={16} color={semantic.text.primary} strokeWidth={2} />
            </PressableScale>
          ) : null}
        </Card>
      )}
    </PressableScale>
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
      alignItems: 'center',
      gap: spacing.md,
    },
    disc: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    iconLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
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
      borderTopWidth: 1,
      borderTopColor: semantic.border.default,
      gap: spacing.md,
    },
    metaCell: {
      flex: 1,
      gap: 4,
    },
    metaRight: {
      alignItems: 'flex-end',
    },
    advance: {
      marginTop: spacing.lg,
      height: 64,
    },
  });
