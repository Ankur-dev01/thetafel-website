import { StyleSheet } from 'react-native';

import { Card, EmptyState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';
import { formatEuros } from '@/lib/format';

import { MetricCard } from './MetricCard';
import { VerticalBars } from './MiniBars';
import type { OrdersSummary } from '@/types/analytics';

type Props = { orders: OrdersSummary };

export function OrdersSummaryCard({ orders }: Props) {
  const { t } = useT();
  if (orders.total === 0) {
    return (
      <Card>
        <Text variant="h3" style={styles.title}>
          Orders
        </Text>
        <EmptyState title={t("empty.noOrders")} description={t("empty.noBookingsDesc")} />
      </Card>
    );
  }
  return (
    <Card>
      <Text variant="h3" style={styles.title}>
        Orders
      </Text>
      <MetricCard
        columns={3}
        style={styles.metrics}
        metrics={[
          { label: 'QR', value: orders.qr.toLocaleString('nl-NL') },
          { label: 'Takeaway', value: orders.takeaway.toLocaleString('nl-NL') },
          {
            label: 'Avg. order',
            value:
              orders.averageOrderValueCents === null
                ? '—'
                : formatEuros(orders.averageOrderValueCents),
            note: `${orders.paidOrders} paid`,
          },
        ]}
      />
      <Text style={styles.section}>Hours (orders per hour of day)</Text>
      <VerticalBars
        values={orders.hours}
        labels={orders.hours.map((_, h) => (h % 3 === 0 ? String(h) : ''))}
        axisLabelInterval={1}
      />
      {orders.busiestHour !== null ? (
        <Text style={styles.footerLine}>
          Busiest hour: {String(orders.busiestHour).padStart(2, '0')}:00
        </Text>
      ) : null}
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
  footerLine: { marginTop: spacing.sm, fontSize: 13 },
});
