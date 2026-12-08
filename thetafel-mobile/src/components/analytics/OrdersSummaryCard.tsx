import { Card, EmptyState } from '@/components/composite';
import { useT } from '@/i18n';
import { formatEuros } from '@/lib/format';

import { CardHead, FactRow, SectionLabel } from './CardHead';
import { MetricCard } from './MetricCard';
import { VerticalBars } from './MiniBars';
import type { OrdersSummary } from '@/types/analytics';

type Props = { orders: OrdersSummary };

export function OrdersSummaryCard({ orders }: Props) {
  const { t } = useT();
  if (orders.total === 0) {
    return (
      <Card>
        <CardHead icon="orders" title={t('analytics_cards.orders')} />
        <EmptyState title={t('empty.noOrders')} description={t('empty.noBookingsDesc')} />
      </Card>
    );
  }
  return (
    <Card>
      <CardHead icon="orders" title={t('analytics_cards.orders')} />
      <MetricCard
        style={{ marginBottom: 20 }}
        metrics={[
          {
            label: t('analytics_cards.avgOrder'),
            value:
              orders.averageOrderValueCents === null
                ? '—'
                : formatEuros(orders.averageOrderValueCents),
            note: t('analytics_cards.paid', { count: orders.paidOrders }),
            emphasis: true,
            wide: true,
          },
          { label: t('analytics_cards.qr'), value: orders.qr.toLocaleString('nl-NL') },
          { label: t('analytics_cards.takeaway'), value: orders.takeaway.toLocaleString('nl-NL') },
        ]}
      />
      <SectionLabel>{t('analytics_cards.hours')}</SectionLabel>
      <VerticalBars
        values={orders.hours}
        labels={orders.hours.map((_, h) => (h % 3 === 0 ? String(h).padStart(2, '0') : ''))}
        axisLabelInterval={1}
      />
      {orders.busiestHour !== null ? (
        <FactRow
          label={t('analytics_cards.busiestHour')}
          value={`${String(orders.busiestHour).padStart(2, '0')}:00`}
        />
      ) : null}
    </Card>
  );
}
