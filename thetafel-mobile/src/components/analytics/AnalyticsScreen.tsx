import { useMemo } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TafelApiError } from '@/api';
import { Card, ErrorState, LoadingView } from '@/components/composite';
import { ScreenHeader } from '@/components/shell';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';

import { OccupancyCard } from './OccupancyCard';
import { OrdersSummaryCard } from './OrdersSummaryCard';
import { PatternsCard } from './PatternsCard';
import { RangePicker } from './RangePicker';
import { RevenueCard } from './RevenueCard';
import { TopDishesCard } from './TopDishesCard';

export function AnalyticsScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const a = useAnalytics('30');
  const bottomInset = useBottomContentInset();

  const subtitle = useMemo(() => {
    if (a.loading && !a.data) return 'Loading…';
    if (a.error && !a.data) return 'Could not load analytics.';
    if (!a.data) return '';
    return `${a.data.range.from} → ${a.data.range.to} · ${a.data.range.days} days`;
  }, [a.loading, a.error, a.data]);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          showBack
          eyebrow={t('shell.eyebrow')}
          title={t('analytics.title')}
          subtitle={subtitle}
        />
        <View style={styles.rangeWrap}>
          <RangePicker
            value={a.range}
            disabled={a.changingRange || (a.loading && !a.data)}
            onChange={a.setRange}
          />
          {a.changingRange ? (
            <ActivityIndicator color={palette.amber} style={styles.rangeSpinner} />
          ) : null}
        </View>
      </SafeAreaView>

      {a.loading && !a.data ? (
        <LoadingView label={t("labels.loading")} />
      ) : a.error && !a.data ? (
        <View style={styles.body}>
          <Card>
            <TopLevelError error={a.error} onRetry={a.refresh} />
          </Card>
        </View>
      ) : a.data ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
          refreshControl={
            <RefreshControl
              refreshing={a.refreshing}
              onRefresh={a.refresh}
              tintColor={palette.amber}
            />
          }>
          <OccupancyCard occupancy={a.data.occupancy} />
          <PatternsCard patterns={a.data.patterns} />
          <OrdersSummaryCard orders={a.data.orders} />
          <TopDishesCard dishes={a.data.dishes} />
          <RevenueCard
            isPremium={a.data.isPremium}
            revenue={a.data.revenue}
            breakdown={a.data.revenueBreakdown}
            noShowCost={a.data.noShowCost}
          />
        </ScrollView>
      ) : null}
    </View>
  );
}

function TopLevelError({
  error,
  onRetry,
}: {
  error: TafelApiError;
  onRetry: () => void;
}) {
  const { t } = useT();
  // 402 at the top level means the restaurant isn't on Plus — the whole page
  // becomes an upgrade state (website equivalent: InsightsTeaser). Revenue
  // (Premium) is handled separately inside RevenueCard.
  if (error.status === 402) {
    return (
      <ErrorState
        title={t("analytics_errors.plusFeature")}
        message="Upgrade to the Plus plan on the web dashboard to see occupancy, booking patterns, orders and top dishes."
      />
    );
  }
  if (error.kind === 'UNAUTHENTICATED') {
    return (
      <ErrorState
        title={t("analytics_errors.pleaseSignIn")}
        message="Your session may have expired. Sign in and try again."
      />
    );
  }
  if (error.kind === 'FORBIDDEN') {
    return (
      <ErrorState
        title={t("analytics_errors.cannotView")}
        message="This account doesn’t have permission to see analytics."
      />
    );
  }
  if (error.kind === 'NOT_FOUND') {
    return (
      <ErrorState
        title={t("analytics_errors.restaurantNotSetUp")}
        message="This user isn’t linked to a restaurant yet."
      />
    );
  }
  return (
    <ErrorState
      title={t('analytics.errorTitle')}
      message="Pull to refresh or try again."
      onRetry={onRetry}
    />
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: { flex: 1, backgroundColor: semantic.bg.default },
  rangeWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rangeSpinner: {
    marginLeft: spacing.xs,
  },
  body: { padding: spacing.lg },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
});

export default AnalyticsScreen;
