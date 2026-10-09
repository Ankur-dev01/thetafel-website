import { StyleSheet } from 'react-native';

import { Card, EmptyState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';

import { MetricCard } from './MetricCard';
import { VerticalBars } from './MiniBars';
import type { Occupancy } from '@/types/analytics';

type Props = {
  occupancy: Occupancy;
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function OccupancyCard({ occupancy }: Props) {
  const { t } = useT();
  const covers = occupancy.days.map((d) => d.covers);
  const step = Math.max(1, Math.ceil(occupancy.days.length / 10));
  const labels = occupancy.days.map((d) => d.date.slice(5)); // MM-DD
  return (
    <Card>
      <Text variant="h3" style={styles.title}>
        Occupancy
      </Text>
      <Text tone="muted" style={styles.hint}>
        Bookings and covers across the range (cancellations excluded).
      </Text>
      {occupancy.totalBookings === 0 ? (
        <EmptyState title={t("empty.noBookings")} description={t("empty.noBookingsDesc")} />
      ) : (
        <>
          <MetricCard
            metrics={[
              { label: 'Bookings', value: formatInt(occupancy.totalBookings) },
              { label: 'Covers', value: formatInt(occupancy.totalCovers) },
            ]}
            style={styles.metrics}
          />
          <VerticalBars values={covers} labels={labels} axisLabelInterval={step} />
          {occupancy.busiestWeekday !== null ? (
            <Text style={styles.footerLine}>
              Busiest weekday: {WEEKDAYS[occupancy.busiestWeekday]}
            </Text>
          ) : null}
        </>
      )}
    </Card>
  );
}

function formatInt(n: number): string {
  return n.toLocaleString('nl-NL');
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.xs },
  hint: { fontSize: 12, marginBottom: spacing.md },
  metrics: { marginBottom: spacing.md },
  footerLine: { marginTop: spacing.sm, fontSize: 13 },
});
