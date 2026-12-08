import { Card, EmptyState } from '@/components/composite';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

import { CardHead, SectionLabel } from './CardHead';
import { RankedBars } from './MiniBars';
import type { TopDishes } from '@/types/analytics';

type Props = { dishes: TopDishes };

export function TopDishesCard({ dishes }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  if (dishes.distinct === 0) {
    return (
      <Card>
        <CardHead icon="menu" title={t('analytics_cards.topDishes')} />
        <EmptyState title={t('empty.noDishes')} description={t('empty.noDishesDesc')} />
      </Card>
    );
  }
  return (
    <Card>
      <CardHead icon="menu" title={t('analytics_cards.topDishes')} />
      <SectionLabel>{t('inline_text.bestSellers')}</SectionLabel>
      <RankedBars
        rows={dishes.top.map((d) => ({
          label: d.name,
          value: d.quantity,
          display: `${d.quantity}×`,
        }))}
      />
      {dishes.bottom.length > 0 ? (
        <>
          <SectionLabel style={{ marginTop: 20 }}>{t('analytics_cards.slowMovers')}</SectionLabel>
          <RankedBars
            color={semantic.text.muted}
            rows={dishes.bottom.map((d) => ({
              label: d.name,
              value: d.quantity,
              display: `${d.quantity}×`,
            }))}
          />
        </>
      ) : null}
    </Card>
  );
}
