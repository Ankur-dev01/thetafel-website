import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { formatEurosCompact } from '@/lib/format';
import type { TabsTotals } from '@/lib/tabs/types';
import { useT } from '@/i18n';

type Props = {
  totals: TabsTotals;
};

export function TabsStatTiles({ totals }: Props) {
  const { t } = useT();
  return (
    <View style={styles.row}>
      <Tile label={t("today_labels.openTabsLabel")} value={String(totals.open_count)} />
      <Tile
        label={t("today_labels.outstanding")}
        value={formatEurosCompact(totals.outstanding_cents)}
      />
      <Tile
        label={t("today_labels.staleOver4h")}
        value={String(totals.stale_count)}
        emphasise={totals.stale_count > 0}
      />
    </View>
  );
}

function Tile({
  label,
  value,
  emphasise,
}: {
  label: string;
  value: string;
  emphasise?: boolean;
}) {
  return (
    <Card style={styles.tile} padding="md">
      <Text variant="overline" tone={emphasise ? 'accent' : 'muted'}>
        {label}
      </Text>
      <Text
        variant="displayL"
        style={{ marginTop: spacing.xs }}
        numberOfLines={1}
        adjustsFontSizeToFit>
        {value}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  tile: {
    flex: 1,
    minWidth: 96,
  },
});
