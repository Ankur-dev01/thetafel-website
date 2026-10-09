import { StyleSheet } from 'react-native';

import { Card, EmptyState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';

import { RankedBars } from './MiniBars';
import type { TopDishes } from '@/types/analytics';
import { useT } from '@/i18n';

type Props = { dishes: TopDishes };

export function TopDishesCard({ dishes }: Props) {
  const { t } = useT();
  if (dishes.distinct === 0) {
    return (
      <Card>
        <Text variant="h3" style={styles.title}>
          Top dishes
        </Text>
        <EmptyState title={t("empty.noDishes")} description={t("empty.noDishesDesc")} />
      </Card>
    );
  }
  return (
    <Card>
      <Text variant="h3" style={styles.title}>
        Top dishes
      </Text>
      <Text style={styles.section}>{t("inline_text.bestSellers")}</Text>
      <RankedBars
        rows={dishes.top.map((d) => ({
          label: d.name,
          value: d.quantity,
          display: `${d.quantity}×`,
        }))}
      />
      {dishes.bottom.length > 0 ? (
        <>
          <Text style={[styles.section, { marginTop: spacing.lg }]}>
            Slow movers
          </Text>
          <RankedBars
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

const styles = StyleSheet.create({
  title: { marginBottom: spacing.md },
  section: {
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
  },
});
