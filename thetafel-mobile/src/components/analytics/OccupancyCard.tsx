import { Card, EmptyState } from '@/components/composite';
import { useT } from '@/i18n';

import { CardHead, FactRow, SectionLabel } from './CardHead';
import { MetricCard } from './MetricCard';
import { VerticalBars } from './MiniBars';
import type { Occupancy } from '@/types/analytics';

type Props = {
  occupancy: Occupancy;
};

export function OccupancyCard({ occupancy }: Props) {
  const { t } = useT();
  const covers = occupancy.days.map((d) => d.covers);
  const step = Math.max(1, Math.ceil(occupancy.days.length / 8));
  const labels = occupancy.days.map((d) => `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}`);
  return (
    <Card>
      <CardHead icon="bookings" title={t('analytics_cards.occupancy')} hint={t('analytics_cards.occupancyHint')} />
      {occupancy.totalBookings === 0 ? (
        <EmptyState title={t('empty.noBookings')} description={t('empty.noBookingsDesc')} />
      ) : (
        <>
          <MetricCard
            metrics={[
              { label: t('analytics_cards.bookings'), value: formatInt(occupancy.totalBookings), emphasis: true },
              { label: t('analytics_cards.covers'), value: formatInt(occupancy.totalCovers) },
            ]}
            style={{ marginBottom: 20 }}
          />
          <SectionLabel>{t('analytics_cards.coversPerDay')}</SectionLabel>
          <VerticalBars values={covers} labels={labels} axisLabelInterval={step} />
          {occupancy.busiestWeekday !== null ? (
            <FactRow
              label={t('analytics_cards.busiestWeekday')}
              value={t(`analytics_cards.weekdays.${occupancy.busiestWeekday}`)}
            />
          ) : null}
        </>
      )}
    </Card>
  );
}

function formatInt(n: number): string {
  return n.toLocaleString('nl-NL');
}
