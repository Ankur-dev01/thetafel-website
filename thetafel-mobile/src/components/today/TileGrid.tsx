import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { formatEurosCompact } from '@/lib/format';

import type { TodayPayload } from '@/api';
import { useT } from '@/i18n';

type Props = {
  tiles: TodayPayload['tiles'];
};

export function TileGrid({ tiles }: Props) {
  const { t } = useT();
  return (
    <View style={styles.grid}>
      <Tile
        label={t("today_labels.bookingsToday")}
        primary={String(tiles.bookings.count)}
        secondary={t('today_upcoming.covers', { count: tiles.bookings.covers })}
      />
      <Tile
        label={t("today_labels.ordersToday")}
        primary={String(tiles.orders.count)}
        secondary={formatEurosCompact(tiles.orders.revenue_cents)}
      />
      <Tile
        label={t("today_labels.openTabsLabel")}
        primary={String(tiles.open_tabs.count)}
        secondary={formatEurosCompact(tiles.open_tabs.total_cents)}
      />
      <Tile
        label={t("today_labels.expectedGuests")}
        primary={String(tiles.expected_guests.covers)}
        secondary={t('today_labels.stillToArrive')}
      />
    </View>
  );
}

function Tile({
  label,
  primary,
  secondary,
}: {
  label: string;
  primary: string;
  secondary: string;
}) {
  return (
    <Card style={styles.tile} padding="md">
      <Text variant="overline" tone="muted" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="displayL" style={{ marginTop: spacing.xs }} numberOfLines={1} adjustsFontSizeToFit>
        {primary}
      </Text>
      <Text tone="secondary" variant="caption" numberOfLines={1}>
        {secondary}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 140,
  },
});
