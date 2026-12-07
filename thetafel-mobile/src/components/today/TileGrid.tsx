import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text } from '@/components/primitives';
import { fontFamily, radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { formatEurosCompact } from '@/lib/format';

import type { TodayPayload } from '@/api';
import { useT } from '@/i18n';

type Props = {
  tiles: TodayPayload['tiles'];
};

type TileTone = 'orange' | 'ink' | 'card' | 'peach';

// Four chunky colour tiles, like the web Today: bookings = orange, orders =
// ink (cream in dark mode), open tabs = card, expected guests = peach. Big
// condensed number bottom-left, the detail in a mono pill bottom-right.
export function TileGrid({ tiles }: Props) {
  const { t } = useT();
  return (
    <View style={styles.grid}>
      <Tile
        index={0}
        tone="orange"
        label={t('today_labels.bookingsToday')}
        primary={String(tiles.bookings.count)}
        secondary={t('today_upcoming.covers', { count: tiles.bookings.covers })}
      />
      <Tile
        index={1}
        tone="ink"
        label={t('today_labels.ordersToday')}
        primary={String(tiles.orders.count)}
        secondary={formatEurosCompact(tiles.orders.revenue_cents)}
      />
      <Tile
        index={2}
        tone="card"
        label={t('today_labels.openTabsLabel')}
        primary={String(tiles.open_tabs.count)}
        secondary={formatEurosCompact(tiles.open_tabs.total_cents)}
      />
      <Tile
        index={3}
        tone="peach"
        label={t('today_labels.expectedGuests')}
        primary={String(tiles.expected_guests.covers)}
        secondary={t('today_labels.stillToArrive')}
      />
    </View>
  );
}

function Tile({
  index,
  tone,
  label,
  primary,
  secondary,
}: {
  index: number;
  tone: TileTone;
  label: string;
  primary: string;
  secondary: string;
}) {
  const { semantic } = useTheme();
  const c = {
    orange: { bg: semantic.tone.progress.bg, fg: '#101010', pill: '#101010', pillFg: '#fff6ec' },
    ink: { bg: semantic.ink.bg, fg: semantic.ink.fg, pill: semantic.ink.fg === '#101010' ? 'rgba(16,16,16,0.08)' : 'rgba(255,246,236,0.14)', pillFg: semantic.ink.fg },
    card: { bg: semantic.bg.elevated, fg: semantic.text.primary, pill: semantic.bg.muted, pillFg: semantic.text.primary },
    peach: { bg: semantic.tone.peach.bg, fg: '#101010', pill: 'rgba(16,16,16,0.08)', pillFg: '#101010' },
  }[tone];
  return (
    <Animated.View entering={FadeInDown.delay(60 * index).duration(360)} style={[styles.tile, { backgroundColor: c.bg }]}>
      <Text numberOfLines={2} style={[styles.label, { color: c.fg }]}>
        {label}
      </Text>
      <Text variant="displayXL" style={{ color: c.fg, marginTop: spacing.lg }} numberOfLines={1} adjustsFontSizeToFit>
        {primary}
      </Text>
      <View style={[styles.pill, { backgroundColor: c.pill }]}>
        <Text numberOfLines={1} style={[styles.pillText, { color: c.pillFg }]}>
          {secondary}
        </Text>
      </View>
    </Animated.View>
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
    borderRadius: radius.card,
    padding: spacing.base,
    paddingTop: spacing.base,
  },
  label: { fontFamily: fontFamily.bodyMedium, fontSize: 14, lineHeight: 18, minHeight: 36 },
  pill: { alignSelf: 'flex-start', marginTop: spacing.sm, paddingHorizontal: 10, height: 26, justifyContent: 'center', borderRadius: 999 },
  pillText: { fontFamily: fontFamily.monoMedium, fontSize: 12, lineHeight: 15 },
});
