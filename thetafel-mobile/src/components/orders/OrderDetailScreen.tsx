import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { TafelApiError } from '@/api';
import { getOrder } from '@/api/orders';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, spacing, type Semantic } from '@/design-system';
import { useCan, useCanAcceptOrders, useCanOpenAppTab } from '@/hooks/useMe';
import { useTheme } from '@/hooks/use-theme';
import { useOrders } from '@/hooks/useOrders';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { civilDateIn, formatCivilDate } from '@/lib/time/restaurantTime';
import { useT } from '@/i18n';
import { formatEuros, formatTime } from '@/lib/format';
import { orderAlert } from '@/lib/orderAlert';
import { isStaleOrderError, orderErrorKey } from '@/lib/orders/errors';
import {
  advanceButtonLabelKey,
  awaitsTabClose,
  elapsedLabel,
  legalAdvanceTarget,
} from '@/lib/orders/state';
import {
  ORDER_TYPE_LABELS,
  type OrderListRow,
} from '@/lib/orders/types';

import { CancelOrderSheet } from './CancelOrderSheet';
import { OrderActionsSheet } from './OrderActionsSheet';
import { OrderItemsList } from './OrderItemsList';
import { OrderStatusChip } from './OrderStatusChip';
import { OrdersSkeleton } from './OrdersSkeleton';
import { RefundOrderSheet } from './RefundOrderSheet';
import { errorMessage } from '@/lib/apiErrors';

export function OrderDetailScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { id } = useLocalSearchParams<{ id: string }>();
  // APP-11: opening an order acknowledges it — its new-order chime stops.
  useEffect(() => {
    if (id) orderAlert.acknowledge(id);
  }, [id]);
  const navigation = useNavigation();
  const orders = useOrders();
  const toast = useToast();
  const canRefund = useCan('order_refund');
  const { t } = useT();
  const mayAccept = useCanAcceptOrders();

  const listed: OrderListRow | null = useMemo(() => {
    if (!orders.data) return null;
    const found =
      orders.data.active.find((o) => o.id === id) ??
      orders.data.completedToday.find((o) => o.id === id) ??
      null;
    return found;
  }, [orders.data, id]);

  // An order from an earlier day (opened from Past orders) is not in today's
  // list: load it on its own. Also covers a list row from an older server
  // that has no item lines yet.
  const [fetched, setFetched] = useState<OrderListRow | null>(null);
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'missing' | 'error'>('idle');
  const needsFetch = !!orders.data && !!id && (!listed || !listed.items);
  const loadSingle = useCallback(async () => {
    if (!id) return;
    setFetchState('loading');
    try {
      const payload = await getOrder(id);
      setFetched({ ...payload.order, items: payload.items });
      setFetchState('idle');
    } catch (err) {
      setFetchState(err instanceof TafelApiError && err.status === 404 ? 'missing' : 'error');
    }
  }, [id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (needsFetch) void loadSingle();
  }, [needsFetch, loadSingle]);

  const order: OrderListRow | null =
    listed && listed.items ? listed : fetched && fetched.id === id ? fetched : listed;
  const singleLoading = !order && needsFetch && fetchState !== 'missing' && fetchState !== 'error';

  const [actionsOpen, setActionsOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [busy, setBusy] = useState<'advance' | 'cancel' | 'refund' | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Order' });
  }, [navigation]);

  // Friendly NL/EN text, never the raw server code (APP-9). When the order on
  // screen was out of date, refresh it so the right buttons show.
  // A past order isn't in the live list, so the list refresh after an action
  // doesn't update it: reload it on its own.
  function afterAction() {
    if (!listed) void loadSingle();
  }

  function surfaceError(err: TafelApiError) {
    toast.show(t(orderErrorKey(err)), 'error');
    if (isStaleOrderError(err)) void orders.refresh();
  }

  async function handleAdvance() {
    if (!order) return;
    const to = legalAdvanceTarget(order);
    if (!to || (to === 'confirmed' && !mayAccept)) return;
    setBusy('advance');
    const result = await orders.advance(order.id, to);
    setBusy(null);
    setActionsOpen(false);
    if (result.ok) {
      afterAction();
      toast.show(t('orders_tab.advanced'), 'success');
    } else surfaceError(result.error);
  }

  async function handleCancel(reason: string | undefined) {
    if (!order) return;
    setBusy('cancel');
    const result = await orders.cancel(order.id, reason);
    setBusy(null);
    setCancelOpen(false);
    setActionsOpen(false);
    if (result.ok) {
      afterAction();
      toast.show(t('orders_toasts.orderCancelled'), 'success');
    } else surfaceError(result.error);
  }

  async function handleRefund(reason: string | undefined) {
    if (!order) return;
    // Non-optimistic: close sheets AFTER the server answers so the parent
    // keeps showing "Refunding…" until it's really done.
    setBusy('refund');
    const result = await orders.refund(order.id, reason);
    setBusy(null);
    setRefundOpen(false);
    setActionsOpen(false);
    if (result.ok) {
      afterAction();
      toast.show(t('orders.refund.title'), 'success');
      return;
    }
    const code = result.error.code;
    if (code === 'already_refunded') {
      toast.show(t('orders.refund.alreadyRefunded'), 'info');
      return;
    }
    if (code === 'refund_failed' || result.error.status === 502) {
      toast.show(t('orders.refund.failed'), 'error');
      return;
    }
    surfaceError(result.error);
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={orders.refreshing}
            onRefresh={() => {
              if (!listed) void loadSingle();
              void orders.refresh();
            }}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {orders.source === 'fixture' ? <DevFixtureBanner /> : null}

        {(orders.loading && !orders.data) || singleLoading ? (
          <OrdersSkeleton />
        ) : orders.error && !order ? (
          <Card>
            <ErrorState
              title={t("empty.orderLoadError")}
              message={errorMessage(orders.error, t)}
              onRetry={orders.refresh}
            />
          </Card>
        ) : !order ? (
          <Card>
            <ErrorState
              title={t("empty.orderNotFound")}
              message={fetchState === 'error' ? t('empty.orderLoadError') : t('order_labels.notFoundHint')}
              onRetry={() => {
                void loadSingle();
                void orders.refresh();
              }}
            />
            <View style={{ height: spacing.md }} />
            <Button
              label={t("labels.backToOrders")}
              variant="ghost"
              onPress={() => router.replace('/orders')}
            />
          </Card>
        ) : (
          <OrderDetailBody order={order} />
        )}
      </ScrollView>

      {order ? (
        <View style={styles.actionBar}>
          <Button
            label={t("labels.actions")}
            onPress={() => setActionsOpen(true)}
            fullWidth
            size="lg"
          />
        </View>
      ) : null}

      <OrderActionsSheet
        visible={actionsOpen}
        order={order}
        isOwner={canRefund}
        submitting={busy === 'advance' ? 'advance' : null}
        onDismiss={() => setActionsOpen(false)}
        onAdvance={handleAdvance}
        onCancel={() => {
          setActionsOpen(false);
          setCancelOpen(true);
        }}
        onRefund={() => {
          setActionsOpen(false);
          setRefundOpen(true);
        }}
      />

      <CancelOrderSheet
        visible={cancelOpen}
        submitting={busy === 'cancel'}
        onDismiss={() => (busy === 'cancel' ? undefined : setCancelOpen(false))}
        onConfirm={handleCancel}
      />

      <RefundOrderSheet
        amountCents={order?.total_cents ?? null}
        visible={refundOpen}
        submitting={busy === 'refund'}
        onDismiss={() => (busy === 'refund' ? undefined : setRefundOpen(false))}
        onConfirm={handleRefund}
      />
    </View>
  );
}

function OrderDetailBody({ order }: { order: OrderListRow }) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t, i18n } = useT();
  const lang: 'nl' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'nl';
  const type = ORDER_TYPE_LABELS[order.order_type][lang];
  // APP-12: kitchen can't accept an unpaid pending order (order.accept).
  const mayAccept = useCanAcceptOrders();
  const blockedAccept = legalAdvanceTarget(order) === 'confirmed' && !mayAccept;
  const nextKey = blockedAccept ? null : advanceButtonLabelKey(order);
  const nextLabel = nextKey ? t(nextKey) : null;
  const waitsForTab = awaitsTabClose(order) && order.tab_id != null;
  // APP-11: only roles the route guard lets into Tables get tab links (kitchen
  // doesn't handle bills; a push there would silently do nothing).
  const canOpenTab = useCanOpenAppTab('tables');
  // A past order shows its date instead of "26 h ago".
  const { timeZone, today } = useRestaurantTime();
  const placedDay = civilDateIn(order.created_at, timeZone);
  const placedToday = placedDay === today;
  const tableOrTab = order.table_label
    ? t('order_labels.table', { label: order.table_label })
    : order.tab_id
      ? t('order_labels.onTab')
      : order.order_type === 'takeaway'
        ? t('order_labels.takeaway')
        : t('order_labels.noTable');

  return (
    <>
      <Card>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text variant="overline" tone="accent">
              {type.toUpperCase()}
            </Text>
            <Text variant="h1" style={{ marginTop: spacing.xs }}>
              {order.order_ref}
            </Text>
            <Text tone="secondary" style={{ marginTop: spacing.xs }}>
              {t(order.item_count === 1 ? 'order_labels.itemOne' : 'order_labels.itemsMany', { count: order.item_count })} · {formatEuros(order.total_cents)}
            </Text>
          </View>
          <OrderStatusChip status={order.status} />
        </View>
        {nextLabel ? (
          <View style={styles.hintRow}>
            <Text tone="muted" variant="caption">
              {t('order_labels.nextStep', { step: nextLabel })}
            </Text>
          </View>
        ) : null}
        {waitsForTab ? (
          <View style={styles.hintRow}>
            <Text tone="secondary">{t('orders_tab.awaitsClose')}</Text>
            {canOpenTab ? (
              <Button
                label={t('orders_tab.viewTab')}
                variant="secondary"
                size="sm"
                onPress={() => router.push(`/tables/${order.tab_id}`)}
                style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
              />
            ) : null}
          </View>
        ) : null}
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          {t('order_labels.lineItems')}
        </Text>
        <View style={{ marginTop: spacing.sm }}>
          {order.items && order.items.length > 0 ? (
            <OrderItemsList items={order.items} guestNote={order.guest_note} showPrices />
          ) : (
            <Text tone="secondary" variant="caption">
              {order.items ? t('order_labels.noItems') : t('order_labels.itemsLoading')}
            </Text>
          )}
        </View>
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          {t('order_labels.when')}
        </Text>
        <Text variant="h3" style={{ marginTop: spacing.xs }}>
          {t('order_labels.placedAt', { time: formatTime(order.created_at, lang) })}
        </Text>
        <Text tone="secondary" variant="caption">
          {placedToday
            ? elapsedLabel(order.created_at, undefined, lang)
            : formatCivilDate(placedDay, lang, 'long')}
        </Text>
        {order.pickup_time ? (
          <>
            <View style={{ height: spacing.sm }} />
            <Text variant="h3">{t('order_labels.pickupAt', { time: formatTime(order.pickup_time, lang) })}</Text>
            <Text tone="secondary" variant="caption">
              {t('order_labels.requestedByGuest')}
            </Text>
          </>
        ) : null}
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          {t('order_labels.where')}
        </Text>
        <Text variant="h3" style={{ marginTop: spacing.xs }}>
          {tableOrTab}
        </Text>
        <Text tone="secondary" variant="caption">
          {t('order_labels.guest', { name: order.guest_name ?? '—' })}
        </Text>
        {order.tab_id && canOpenTab ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t("a11y_labels.viewTab")}
            onPress={() => router.push(`/tables/${order.tab_id}`)}
            hitSlop={8}
            style={styles.viewTabLink}>
            <Text tone="accent" variant="bodyStrong">
              {t('orders_tab.viewTab')} ›
            </Text>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          {t('order_labels.totals')}
        </Text>
        <View style={styles.totalsRow}>
          <Text tone="secondary">{t('order_labels.subtotal')}</Text>
          <Text>{formatEuros(order.subtotal_cents)}</Text>
        </View>
        <View style={styles.totalsRow}>
          <Text tone="secondary">{t('order_labels.vat')}</Text>
          <Text>{formatEuros(order.vat_cents)}</Text>
        </View>
        <View
          style={[styles.totalsRow, styles.totalsRowStrong]}>
          <Text variant="bodyStrong">{t('order_labels.totalLabel')}</Text>
          <Text variant="bodyStrong">{formatEuros(order.total_cents)}</Text>
        </View>
        <Text tone="muted" variant="caption" style={{ marginTop: spacing.xs }}>
          {t('order_labels.paymentStatus', { status: t(`order_labels.payment.${order.payment_status}`, { defaultValue: order.payment_status }) })}
        </Text>
      </Card>

    </>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: 120,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  hintRow: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
  },
  viewTabLink: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  totalsRowStrong: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
  },
  actionBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl,
    shadowColor: palette.earth,
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
