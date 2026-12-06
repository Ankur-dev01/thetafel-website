import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, ErrorState, useToast } from '@/components/composite';
import { Text } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { formatTime, useT } from '@/i18n';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useKitchenMode } from '@/hooks/useKitchenMode';
import { useOrders } from '@/hooks/useOrders';
import { useOrderNotifier } from '@/hooks/useOrderNotifier';
import { isStaleOrderError, orderErrorKey } from '@/lib/orders/errors';
import { bucketFor, type OrderBucket } from '@/lib/orders/state';

import type { OrderFilterKey, OrderListRow } from '@/lib/orders/types';

import { EmptyOrders } from './EmptyOrders';
import { OrderCard } from './OrderCard';
import { OrderFilterChips } from './OrderFilterChips';
import { OrdersSkeleton } from './OrdersSkeleton';
import { errorMessage } from '@/lib/apiErrors';

// Which status bucket each filter chip shows. 'pending' ("New") covers
// pending AND confirmed — the chip's count always did, but the list only
// matched status === 'pending', so the count and the cards disagreed.
const FILTER_BUCKET: Record<Exclude<OrderFilterKey, 'all'>, OrderBucket> = {
  pending: 'new',
  preparing: 'inProgress',
  ready: 'ready',
  served: 'served',
};

// APP-4: section titles come from i18n (orders.sections.*); they were hard-coded English.
const SECTIONS: readonly OrderBucket[] = ['new', 'inProgress', 'ready', 'served'];

export function OrdersScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t, i18n } = useT();
  const locale: 'nl' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'nl';
  const orders = useOrders();
  const toast = useToast();
  useOrderNotifier(orders.data, { source: orders.source });
  // Side-effect hook: keeps the screen awake while kitchen staff watch
  // the queue (no-op otherwise). Visual "large cards + big advance"
  // tweak is a P0-3b polish item.
  const { isKitchen } = useKitchenMode();
  const bottomInset = useBottomContentInset();

  const [filter, setFilter] = useState<OrderFilterKey>('all');

  // Re-stamp `now` whenever a fresh fetch lands so relative-time labels
  // stay in sync. The dep is a sentinel, not a value the body reads.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [orders.fetchedAt]);

  const filteredActive = useMemo(() => {
    if (!orders.data) return [] as OrderListRow[];
    if (filter === 'all') return orders.data.active;
    return orders.data.active.filter((o) => bucketFor(o.status) === FILTER_BUCKET[filter]);
  }, [orders.data, filter]);

  const bucketed = useMemo(() => {
    const map: Record<OrderBucket, OrderListRow[]> = {
      new: [],
      inProgress: [],
      ready: [],
      served: [],
      terminal: [],
    };
    for (const o of filteredActive) map[bucketFor(o.status)].push(o);
    return map;
  }, [filteredActive]);

  const counts = useMemo(() => {
    const data = orders.data;
    if (!data)
      return { all: 0, pending: 0, preparing: 0, ready: 0, served: 0 } as Record<OrderFilterKey, number>;
    let pending = 0;
    let preparing = 0;
    let ready = 0;
    let served = 0;
    for (const o of data.active) {
      if (o.status === 'pending' || o.status === 'confirmed') pending += 1;
      else if (o.status === 'preparing') preparing += 1;
      else if (o.status === 'ready') ready += 1;
      else if (o.status === 'served') served += 1;
    }
    // "All" shows every order of the day — active and finished — so its
    // count includes the finished-today list too.
    return {
      all: data.active.length + data.completedToday.length,
      pending,
      preparing,
      ready,
      served,
    } as Record<OrderFilterKey, number>;
  }, [orders.data]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          eyebrow={t('shell.eyebrow')}
          title={t('orders.title')}
          subtitle={
            orders.fetchedAt
              ? `${t('today.subtitle.updated', { time: formatTime(orders.fetchedAt) })}${
                  orders.source === 'fixture' ? t('today.subtitle.devFixture') : ''
                }`
              : t('orders.subtitle')
          }
          trailing={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('orders.history.title')}
              hitSlop={8}
              onPress={() => router.push('/orders/history')}
              style={({ pressed }) => [styles.historyBtn, pressed && { opacity: 0.7 }]}>
              <Text variant="bodyStrong" tone="accent">
                {t('orders.history.link')}
              </Text>
            </Pressable>
          }
        />
        {orders.data ? (
          <OrderFilterChips value={filter} onChange={setFilter} counts={counts} locale={locale} />
        ) : null}
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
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
              title={t('orders.errorTitle')}
              message={errorMessage(orders.error, t)}
              onRetry={orders.refresh}
            />
          </Card>
        ) : orders.data ? (
          <>
            {filteredActive.length === 0 ? (
              <EmptyOrders
                title={filter === 'all' ? t('empty.noActiveOrders') : t('empty.noOrders')}
                description={t('orders.emptyDescription')}
              />
            ) : (
              SECTIONS.map((section) => {
                const rows = bucketed[section];
                if (rows.length === 0) return null;
                return (
                  <View key={section} style={{ gap: spacing.md }}>
                    <Text variant="overline" tone="muted" style={styles.groupTitle}>
                      {t(`orders.sections.${section}`)} · {rows.length}
                    </Text>
                    {(isKitchen
                      ? [...rows].sort((a, b) =>
                          b.created_at.localeCompare(a.created_at),
                        )
                      : rows
                    ).map((o) => (
                      <OrderCard
                        key={o.id}
                        order={o}
                        now={now}
                        onPress={() => router.push(`/orders/${o.id}`)}
                        large={isKitchen}
                        onAdvance={
                          isKitchen
                            ? async (id, to) => {
                                const r = await orders.advance(id, to);
                                if (r.ok) return { ok: true };
                                // Friendly NL/EN text, never the raw code
                                // (APP-9). If the card was out of date
                                // (someone else moved it on), pull a fresh
                                // list so it re-renders with the right step.
                                toast.show(t(orderErrorKey(r.error)), 'error');
                                if (isStaleOrderError(r.error)) void orders.refresh();
                                return { ok: false, code: r.error.code };
                              }
                            : undefined
                        }
                      />
                    ))}
                  </View>
                );
              })
            )}

            {/* "All" means every order: finished-today orders are listed
                right under the active ones, never hidden behind a toggle.
                The status chips (New / Preparing / ...) only cover active
                orders, so finished ones stay out of those views. */}
            {filter === 'all' && orders.data.completedToday.length > 0 ? (
              <View style={{ gap: spacing.md }}>
                <Text variant="overline" tone="muted" style={styles.groupTitle}>
                  {t('orders.sections.finishedToday')} · {orders.data.completedToday.length}
                </Text>
                {orders.data.completedToday.map((o) => (
                  <OrderCard
                    key={o.id}
                    order={o}
                    now={now}
                    onPress={() => router.push(`/orders/${o.id}`)}
                    large={isKitchen}
                  />
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.xl,
  },
  groupTitle: {
    paddingHorizontal: spacing.xs,
  },
  historyBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    backgroundColor: semantic.bg.muted,
  },
});
