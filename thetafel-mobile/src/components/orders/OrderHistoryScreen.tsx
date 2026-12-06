import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Card, ErrorState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { DayNavigator } from '@/components/bookings/DayNavigator';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useOrderHistory } from '@/hooks/useOrderHistory';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { useT } from '@/i18n';
import { errorMessage } from '@/lib/apiErrors';
import { formatEuros } from '@/lib/format';

import { EmptyOrders } from './EmptyOrders';
import { OrderCard } from './OrderCard';
import { OrdersSkeleton } from './OrdersSkeleton';

// Past orders (Orders › Past orders): every order of one restaurant day, with
// what was ordered, newest first. Starts on yesterday — today's orders are
// on the live Orders screen. Tap an order for its full details.
export function OrderHistoryScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const { today } = useRestaurantTime();
  const bottomInset = useBottomContentInset();
  const [date, setDate] = useState(() => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  });
  const history = useOrderHistory(date);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [history.data]);

  return (
    <View style={styles.root}>
      {/* No days after today: there are no orders there yet. */}
      <DayNavigator civilDate={date} onChange={(next) => setDate(next > today ? today : next)} />

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={history.refreshing}
            onRefresh={history.refresh}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {history.loading && !history.refreshing ? (
          <OrdersSkeleton />
        ) : history.error ? (
          <Card>
            <ErrorState
              title={t('orders.errorTitle')}
              message={errorMessage(history.error, t)}
              onRetry={history.refresh}
            />
          </Card>
        ) : history.data && history.data.orders.length > 0 ? (
          <>
            <Text tone="secondary" style={styles.summary}>
              {t(history.data.orders.length === 1 ? 'orders.history.summaryOne' : 'orders.history.summaryMany', {
                count: history.data.orders.length,
                revenue: formatEuros(history.data.revenue_cents),
              })}
            </Text>
            {history.data.orders.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                now={now}
                onPress={() => router.push(`/orders/${o.id}`)}
              />
            ))}
            {history.data.truncated ? (
              <Text tone="muted" variant="caption" style={styles.summary}>
                {t('orders.history.truncated', { count: history.data.orders.length })}
              </Text>
            ) : null}
          </>
        ) : (
          <EmptyOrders title={t('orders.history.empty')} description={t('orders.history.emptyDescription')} />
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: semantic.bg.default,
    },
    body: {
      padding: spacing.lg,
      gap: spacing.md,
    },
    summary: {
      paddingHorizontal: spacing.xs,
    },
  });
