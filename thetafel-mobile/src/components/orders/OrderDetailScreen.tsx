import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { getHealth, TafelApiError } from '@/api';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, semantic, spacing } from '@/design-system';
import { useOrders } from '@/hooks/useOrders';
import { formatEuros, formatTime } from '@/lib/format';
import {
  advanceButtonLabel,
  elapsedLabel,
  legalAdvanceTarget,
} from '@/lib/orders/state';
import {
  ORDER_TYPE_LABELS,
  type OrderListRow,
} from '@/lib/orders/types';

import { CancelOrderSheet } from './CancelOrderSheet';
import { OrderActionsSheet } from './OrderActionsSheet';
import { OrderStatusChip } from './OrderStatusChip';
import { OrdersSkeleton } from './OrdersSkeleton';
import { RefundOrderSheet } from './RefundOrderSheet';

type Role = 'owner' | 'staff' | null;

function useStaffRole(): Role {
  const [role, setRole] = useState<Role>(null);
  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((res) => {
        if (cancelled) return;
        const r = res?.staff_role;
        if (r === 'owner' || r === 'staff') setRole(r);
      })
      .catch(() => {
        // Silent — the actions sheet defaults to hiding owner-only actions
        // if we couldn't resolve the role. Server enforcement is the source
        // of truth regardless.
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return role;
}

export function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const orders = useOrders();
  const toast = useToast();
  const role = useStaffRole();

  const order: OrderListRow | null = useMemo(() => {
    if (!orders.data) return null;
    const found =
      orders.data.active.find((o) => o.id === id) ??
      orders.data.completedToday.find((o) => o.id === id) ??
      null;
    return found;
  }, [orders.data, id]);

  const [actionsOpen, setActionsOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [busy, setBusy] = useState<'advance' | 'cancel' | 'refund' | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Order' });
  }, [navigation]);

  function surfaceError(err: TafelApiError, verb: string) {
    const msg =
      err.kind === 'UNAUTHENTICATED'
        ? 'Not connected to production yet.'
        : err.message || `Failed to ${verb}.`;
    toast.show(msg, 'error');
  }

  async function handleAdvance() {
    if (!order) return;
    const to = legalAdvanceTarget(order.status, order.order_type);
    if (!to) return;
    setBusy('advance');
    const result = await orders.advance(order.id, to);
    setBusy(null);
    setActionsOpen(false);
    if (result.ok) toast.show(`Moved to ${to}.`, 'success');
    else surfaceError(result.error, 'advance');
  }

  async function handleCancel(reason: string | undefined) {
    if (!order) return;
    setBusy('cancel');
    const result = await orders.cancel(order.id, reason);
    setBusy(null);
    setCancelOpen(false);
    setActionsOpen(false);
    if (result.ok) toast.show('Order cancelled.', 'success');
    else surfaceError(result.error, 'cancel');
  }

  async function handleRefund(reason: string | undefined) {
    if (!order) return;
    setBusy('refund');
    const result = await orders.refund(order.id, reason);
    setBusy(null);
    setRefundOpen(false);
    setActionsOpen(false);
    if (result.ok) toast.show('Order marked refunded.', 'success');
    else surfaceError(result.error, 'refund');
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={orders.refreshing}
            onRefresh={orders.refresh}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {orders.source === 'fixture' ? <DevFixtureBanner /> : null}

        {orders.loading && !orders.data ? (
          <OrdersSkeleton />
        ) : orders.error ? (
          <Card>
            <ErrorState
              title="Could not load order"
              message={orders.error.message}
              onRetry={orders.refresh}
            />
          </Card>
        ) : !order ? (
          <Card>
            <ErrorState
              title="Order not found"
              message="It may have been cancelled or the link is stale."
              onRetry={orders.refresh}
            />
            <View style={{ height: spacing.md }} />
            <Button
              label="Back to orders"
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
            label="Actions"
            onPress={() => setActionsOpen(true)}
            fullWidth
            size="lg"
          />
        </View>
      ) : null}

      <OrderActionsSheet
        visible={actionsOpen}
        order={order}
        isOwner={role === 'owner'}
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
        visible={refundOpen}
        submitting={busy === 'refund'}
        onDismiss={() => (busy === 'refund' ? undefined : setRefundOpen(false))}
        onConfirm={handleRefund}
      />
    </View>
  );
}

function OrderDetailBody({ order }: { order: OrderListRow }) {
  const type = ORDER_TYPE_LABELS[order.order_type].en;
  const nextLabel = advanceButtonLabel(order.status, order.order_type);
  const tableOrTab = order.table_label
    ? `Table ${order.table_label}`
    : order.tab_id
      ? 'On tab'
      : order.order_type === 'takeaway'
        ? 'Takeaway'
        : 'No table';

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
              {order.item_count} items · {formatEuros(order.total_cents)}
            </Text>
          </View>
          <OrderStatusChip status={order.status} />
        </View>
        {nextLabel ? (
          <View style={styles.hintRow}>
            <Text tone="muted" variant="caption">
              Next step: {nextLabel}
            </Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          WHEN
        </Text>
        <Text variant="h3" style={{ marginTop: spacing.xs }}>
          {formatTime(order.created_at)} · placed
        </Text>
        <Text tone="secondary" variant="caption">
          {elapsedLabel(order.created_at)}
        </Text>
        {order.pickup_time ? (
          <>
            <View style={{ height: spacing.sm }} />
            <Text variant="h3">Pickup {formatTime(order.pickup_time)}</Text>
            <Text tone="secondary" variant="caption">
              Requested by the guest
            </Text>
          </>
        ) : null}
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          WHERE
        </Text>
        <Text variant="h3" style={{ marginTop: spacing.xs }}>
          {tableOrTab}
        </Text>
        <Text tone="secondary" variant="caption">
          Guest: {order.guest_name ?? '—'}
        </Text>
        {order.tab_id ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="View tab"
            onPress={() => router.push(`/tables/${order.tab_id}`)}
            hitSlop={8}
            style={styles.viewTabLink}>
            <Text tone="accent" variant="bodyStrong">
              View tab ›
            </Text>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          TOTALS
        </Text>
        <View style={styles.totalsRow}>
          <Text tone="secondary">Subtotal</Text>
          <Text>{formatEuros(order.subtotal_cents)}</Text>
        </View>
        <View style={styles.totalsRow}>
          <Text tone="secondary">VAT</Text>
          <Text>{formatEuros(order.vat_cents)}</Text>
        </View>
        <View
          style={[styles.totalsRow, styles.totalsRowStrong]}>
          <Text variant="bodyStrong">Total</Text>
          <Text variant="bodyStrong">{formatEuros(order.total_cents)}</Text>
        </View>
        <Text tone="muted" variant="caption" style={{ marginTop: spacing.xs }}>
          Payment status: {order.payment_status}
        </Text>
      </Card>

      <Card style={styles.deferredCard}>
        <Text variant="overline" tone="muted">
          LINE ITEMS
        </Text>
        <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
          Line items, modifiers and allergens are not yet available on
          mobile. The server does not currently expose an order-detail
          endpoint for this app — we only show the real totals above.
        </Text>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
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
  deferredCard: {
    borderStyle: 'dashed' as const,
    borderWidth: 1,
    borderColor: semantic.border.default,
    backgroundColor: semantic.bg.muted,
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
