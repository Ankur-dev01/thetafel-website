import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { formatEurosCompact } from '@/lib/format';

import type { TodayPayload } from '@/api';

type Props = {
  tiles: TodayPayload['tiles'];
};

export function TileGrid({ tiles }: Props) {
  return (
    <View style={styles.grid}>
      <Tile
        label="Bookings today"
        primary={String(tiles.bookings.count)}
        secondary={`${tiles.bookings.covers} covers`}
      />
      <Tile
        label="Orders today"
        primary={String(tiles.orders.count)}
        secondary={formatEurosCompact(tiles.orders.revenue_cents)}
      />
      <Tile
        label="Open tabs"
        primary={String(tiles.open_tabs.count)}
        secondary={formatEurosCompact(tiles.open_tabs.total_cents)}
      />
      <Tile
        label="Expected guests"
        primary={String(tiles.expected_guests.covers)}
        secondary="still to arrive"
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
