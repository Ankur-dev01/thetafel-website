import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Card, EmptyState } from '@/components/composite';
import { Icon } from '@/components/kit';
import { Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { formatEuros } from '@/lib/format';

import { CardHead, SectionLabel } from './CardHead';
import { MetricCard } from './MetricCard';
import { VerticalBars } from './MiniBars';
import type { NoShowCost, Revenue, RevenueBreakdown } from '@/types/analytics';
import { useT } from '@/i18n';

type Props = {
  isPremium: boolean;
  revenue?: Revenue;
  breakdown?: RevenueBreakdown;
  noShowCost?: NoShowCost;
};

export function RevenueCard({ isPremium, revenue, breakdown, noShowCost }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  if (!isPremium || !revenue) return <RevenueLocked />;

  if (revenue.totalInclCents === 0) {
    return (
      <Card>
        <CardHead icon="euro" title={t('analytics_cards.revenue')} />
        <EmptyState title={t("empty.noRevenue")} description={t("empty.noRevenueDesc")} />
      </Card>
    );
  }

  const stepGross = Math.max(1, Math.ceil(revenue.days.length / 8));

  return (
    <Card>
      <CardHead icon="euro" title={t('analytics_cards.revenue')} />
      <MetricCard
        columns={2}
        style={styles.metrics}
        metrics={[
          { label: t('analytics_cards.totalIncl'), value: formatEuros(revenue.totalInclCents), emphasis: true, wide: true },
          { label: t('analytics_cards.ordersGross'), value: formatEuros(revenue.ordersGrossCents) },
          { label: t('analytics_cards.ordersNet'), value: formatEuros(revenue.ordersNetCents) },
          { label: t('analytics_cards.vat'), value: formatEuros(revenue.ordersVatCents) },
          { label: t('analytics_cards.deposits'), value: formatEuros(revenue.depositsCents) },
        ]}
      />

      <SectionLabel>{t('inline_text.dailyGrossRevenue')}</SectionLabel>
      <VerticalBars
        values={revenue.days.map((d) => d.ordersGrossCents)}
        labels={revenue.days.map((d) => `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}`)}
        axisLabelInterval={stepGross}
      />

      {breakdown ? (
        <>
          {breakdown.perZone.length > 0 ? (
            <>
              <SectionLabel style={styles.sectionGap}>{t('inline_text.revenueByZone')}</SectionLabel>
              {breakdown.perZone.map((row) => (
                <SplitRow key={row.key} label={row.label} cents={row.cents} />
              ))}
            </>
          ) : null}
          {breakdown.perCategory.length > 0 ? (
            <>
              <SectionLabel style={styles.sectionGap}>{t('inline_text.revenueByCategory')}</SectionLabel>
              {breakdown.perCategory.map((row) => (
                // Items without a menu category come back under the key
                // 'other' with that raw word as the label; show it translated
                // (same as the website's insights page).
                <SplitRow
                  key={row.key}
                  label={row.key === 'other' ? t('inline_text.otherCategory') : row.label}
                  cents={row.cents}
                />
              ))}
            </>
          ) : null}
        </>
      ) : null}

      {noShowCost ? (
        <View style={styles.noShowBox}>
          <Text variant="overline" style={{ color: semantic.tone.attention.fg, opacity: 0.75 }}>
            {t('analytics_cards.noShowCost')}
          </Text>
          {noShowCost.estimateCents === null ? (
            <Text variant="caption" style={{ color: semantic.tone.attention.fg }}>
              {t('analytics_cards.notEnough')}
            </Text>
          ) : (
            <>
              <Text variant="numL" style={{ color: semantic.tone.attention.fg }}>
                {formatEuros(noShowCost.estimateCents)}
              </Text>
              <Text variant="numS" style={{ color: semantic.tone.attention.fg, opacity: 0.75 }}>
                {t('analytics_cards.noShowLine', {
                  noShows: noShowCost.noShows,
                  covers: noShowCost.noShowCovers,
                })}
                {noShowCost.avgSpendPerCoverCents !== null
                  ? ` · ${t('analytics_cards.avgPerCover', { amount: formatEuros(noShowCost.avgSpendPerCoverCents) })}`
                  : ''}
              </Text>
            </>
          )}
        </View>
      ) : null}
    </Card>
  );
}

function SplitRow({ label, cents }: { label: string; cents: number }) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <View style={styles.splitRow}>
      <Text numberOfLines={1} style={styles.splitLabel}>
        {label}
      </Text>
      <Text variant="num">{formatEuros(cents)}</Text>
    </View>
  );
}

function RevenueLocked() {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Card>
      <CardHead icon="euro" title={t('analytics_cards.revenue')} />
      <View style={styles.lockedBox}>
        <View style={styles.lockedHead}>
          <Icon name="star" size={18} color={semantic.tone.attention.fg} />
          <Text variant="overline" style={{ color: semantic.tone.attention.fg }}>
            {t('analytics_cards.premium')}
          </Text>
        </View>
        <Text style={{ color: semantic.tone.attention.fg }}>{t('analytics_cards.premiumBody')}</Text>
        <Text variant="caption" style={{ marginTop: spacing.sm, color: semantic.tone.attention.fg, opacity: 0.75 }}>
          {t('analytics_cards.premiumUpgrade')}
        </Text>
      </View>
    </Card>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  metrics: { marginBottom: 20 },
  sectionGap: { marginTop: spacing.lg },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
  },
  splitLabel: { flex: 1 },
  noShowBox: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: semantic.tone.attention.bg,
    borderRadius: 18,
    gap: 4,
  },
  lockedBox: {
    padding: spacing.lg,
    backgroundColor: semantic.tone.attention.bg,
    borderRadius: 18,
  },
  lockedHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
});
