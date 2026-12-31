import { useMemo } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { TafelApiError } from '@/api';
import { Card, ErrorState, LoadingView } from '@/components/composite';
import { ScreenHeader } from '@/components/shell';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatCivilDate } from '@/lib/time/restaurantTime';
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
  const { t, i18n } = useT();
  const language = i18n.language === 'en' ? 'en' : 'nl';
  const a = useAnalytics('30');
  const bottomInset = useBottomContentInset();

  const subtitle =
    a.loading && !a.data
      ? t('analytics_cards.loading')
      : a.error && !a.data
        ? a.error.status === 402
          ? ''
          : t('analytics_cards.couldNotLoad')
        : a.data
          ? t('analytics_cards.rangeLine', {
              from: formatCivilDate(a.data.range.from, language, 'short'),
              to: formatCivilDate(a.data.range.to, language, 'short'),
              days: a.data.range.days,
            })
          : '';

  return (
    <View style={styles.root}>
      <View style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          showBack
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
            <ActivityIndicator color={semantic.accent.primary} style={styles.rangeSpinner} />
          ) : null}
        </View>
      </View>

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
              tintColor={semantic.accent.primary}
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
        message={t('analytics_cards.errPlus')}
      />
    );
  }
  if (error.kind === 'UNAUTHENTICATED') {
    return (
      <ErrorState
        title={t("analytics_errors.pleaseSignIn")}
        message={t('analytics_cards.errSession')}
      />
    );
  }
  if (error.kind === 'FORBIDDEN') {
    return (
      <ErrorState
        title={t("analytics_errors.cannotView")}
        message={t('analytics_cards.errForbidden')}
      />
    );
  }
  if (error.kind === 'NOT_FOUND') {
    return (
      <ErrorState
        title={t("analytics_errors.restaurantNotSetUp")}
        message={t('analytics_cards.errNoRestaurant')}
      />
    );
  }
  return (
    <ErrorState
      title={t('analytics.errorTitle')}
      message={t('analytics_cards.errRetry')}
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
