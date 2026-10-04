import { StyleSheet, View } from 'react-native';

import { Card, EmptyState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, semantic, spacing } from '@/design-system';
import { formatEuros } from '@/lib/format';

import { MetricCard } from './MetricCard';
import { VerticalBars } from './MiniBars';
import type { NoShowCost, Revenue, RevenueBreakdown } from '@/types/analytics';

type Props = {
  isPremium: boolean;
  revenue?: Revenue;
  breakdown?: RevenueBreakdown;
  noShowCost?: NoShowCost;
};

export function RevenueCard({ isPremium, revenue, breakdown, noShowCost }: Props) {
  if (!isPremium || !revenue) return <RevenueLocked />;

  if (revenue.totalInclCents === 0) {
    return (
      <Card>
        <Text variant="h3" style={styles.title}>
          Revenue
        </Text>
        <EmptyState title="No revenue" description="No paid orders or deposits in this range yet." />
      </Card>
    );
  }

  const stepGross = Math.max(1, Math.ceil(revenue.days.length / 10));

  return (
    <Card>
      <Text variant="h3" style={styles.title}>
        Revenue
      </Text>
      <MetricCard
        columns={2}
        style={styles.metrics}
        metrics={[
          { label: 'Orders gross', value: formatEuros(revenue.ordersGrossCents) },
          { label: 'Orders net', value: formatEuros(revenue.ordersNetCents) },
          { label: 'VAT', value: formatEuros(revenue.ordersVatCents) },
          { label: 'Deposits', value: formatEuros(revenue.depositsCents) },
          { label: 'Total incl.', value: formatEuros(revenue.totalInclCents) },
        ]}
      />

      <Text style={styles.section}>Daily gross revenue</Text>
      <VerticalBars
        values={revenue.days.map((d) => d.ordersGrossCents)}
        labels={revenue.days.map((d) => d.date.slice(5))}
        axisLabelInterval={stepGross}
      />

      {breakdown ? (
        <>
          {breakdown.perZone.length > 0 ? (
            <>
              <Text style={[styles.section, styles.sectionGap]}>Revenue by zone</Text>
              {breakdown.perZone.map((row) => (
                <SplitRow key={row.key} label={row.label} cents={row.cents} />
              ))}
            </>
          ) : null}
          {breakdown.perCategory.length > 0 ? (
            <>
              <Text style={[styles.section, styles.sectionGap]}>Revenue by category</Text>
              {breakdown.perCategory.map((row) => (
                <SplitRow key={row.key} label={row.label} cents={row.cents} />
              ))}
            </>
          ) : null}
        </>
      ) : null}

      {noShowCost ? (
        <View style={styles.noShowBox}>
          <Text style={styles.section}>Estimated no-show cost</Text>
          {noShowCost.estimateCents === null ? (
            <Text tone="muted" style={{ fontSize: 12 }}>
              Not enough data to estimate.
            </Text>
          ) : (
            <>
              <Text variant="h2">{formatEuros(noShowCost.estimateCents)}</Text>
              <Text tone="muted" style={{ fontSize: 12 }}>
                {noShowCost.noShows} no-shows · {noShowCost.noShowCovers} covers
                {noShowCost.avgSpendPerCoverCents !== null
                  ? ` · avg ${formatEuros(noShowCost.avgSpendPerCoverCents)}/cover`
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
  return (
    <View style={styles.splitRow}>
      <Text numberOfLines={1} style={styles.splitLabel}>
        {label}
      </Text>
      <Text style={styles.splitValue}>{formatEuros(cents)}</Text>
    </View>
  );
}

function RevenueLocked() {
  return (
    <Card>
      <Text variant="h3" style={styles.title}>
        Revenue
      </Text>
      <View style={styles.lockedBox}>
        <Text tone="muted" style={{ marginBottom: spacing.xs }}>
          Premium feature
        </Text>
        <Text>
          Revenue, breakdowns by zone and category, and no-show cost
          estimates are included with the Premium plan.
        </Text>
        <Text tone="muted" style={{ marginTop: spacing.sm, fontSize: 12 }}>
          Upgrade from the web dashboard to unlock.
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.md },
  metrics: { marginBottom: spacing.md },
  section: {
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
  },
  sectionGap: { marginTop: spacing.lg },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.stoneLight,
  },
  splitLabel: { flex: 1 },
  splitValue: { fontVariant: ['tabular-nums'] },
  noShowBox: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: semantic.bg.muted,
    borderRadius: 12,
    gap: 2,
  },
  lockedBox: {
    padding: spacing.md,
    backgroundColor: semantic.bg.muted,
    borderRadius: 12,
  },
});
