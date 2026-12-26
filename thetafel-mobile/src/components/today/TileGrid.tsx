import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/kit';
import { Text } from '@/components/primitives';
import { fontFamily, radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { formatEuros } from '@/lib/format';

import type { TodayPayload } from '@/api';
import { getLocale, useT } from '@/i18n';

type Props = {
  tiles: TodayPayload['tiles'];
};

type TileTone = 'orange' | 'ink' | 'card' | 'peach';

// Four colour tiles, like the web Today: bookings = orange, orders = ink
// (cream in dark mode), open tabs = card, expected guests = peach. Kept
// minimal: a small drawn icon top-left, then number, label and a quiet mono
// detail stacked at the bottom, so every tile lines up the same way.
export function TileGrid({ tiles }: Props) {
  const { t } = useT();
  return (
    <View style={styles.grid}>
      <Tile
        index={0}
        tone="orange"
        icon="bookings"
        label={t('today_labels.bookingsToday')}
        primary={String(tiles.bookings.count)}
        secondary={t('today_upcoming.covers', { count: tiles.bookings.covers })}
      />
      <Tile
        index={1}
        tone="ink"
        icon="orders"
        label={t('today_labels.ordersToday')}
        primary={String(tiles.orders.count)}
        // Revenue counts paid orders only; orders on a still-open tab are
        // in the count but paid when the tab closes (see the Open tabs tile).
        // Exact cents: whole euros hid small amounts.
        secondary={t('today_labels.paidAmount', { amount: formatEuros(tiles.orders.revenue_cents, getLocale()) })}
      />
      <Tile
        index={2}
        tone="card"
        icon="tabs"
        label={t('today_labels.openTabsLabel')}
        primary={String(tiles.open_tabs.count)}
        secondary={t('today_labels.openAmount', { amount: formatEuros(tiles.open_tabs.total_cents, getLocale()) })}
      />
      <Tile
        index={3}
        tone="peach"
        icon="guests"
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
  icon,
  label,
  primary,
  secondary,
}: {
  index: number;
  tone: TileTone;
  icon: IconName;
  label: string;
  primary: string;
  secondary: string;
}) {
  const { semantic } = useTheme();
  const inkIsDark = semantic.ink.fg !== '#101010';
  const c = {
    orange: { bg: semantic.tone.progress.bg, fg: '#101010', disc: 'rgba(16,16,16,0.12)' },
    ink: { bg: semantic.ink.bg, fg: semantic.ink.fg, disc: inkIsDark ? 'rgba(255,246,236,0.12)' : 'rgba(16,16,16,0.08)' },
    card: { bg: semantic.bg.elevated, fg: semantic.text.primary, disc: semantic.bg.muted },
    peach: { bg: semantic.tone.peach.bg, fg: '#101010', disc: 'rgba(16,16,16,0.08)' },
  }[tone];
  return (
    <Animated.View
      entering={FadeInDown.delay(60 * index).duration(360)}
      accessible
      accessibilityLabel={`${label}: ${primary}, ${secondary}`}
      style={[styles.tile, { backgroundColor: c.bg }, tone === 'card' && { borderWidth: 1, borderColor: semantic.border.default }]}>
      <View style={[styles.disc, { backgroundColor: c.disc }]}>
        <Icon name={icon} size={18} color={c.fg} />
      </View>
      <View>
        <Text variant="displayL" style={[styles.number, { color: c.fg }]} numberOfLines={1} adjustsFontSizeToFit>
          {primary}
        </Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.label, { color: c.fg }]}>
          {label}
        </Text>
        <Text numberOfLines={1} style={[styles.secondary, { color: c.fg }]}>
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
    minHeight: 168,
    borderRadius: radius.card,
    padding: spacing.base,
    justifyContent: 'space-between',
  },
  disc: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 44, lineHeight: 46 },
  label: { fontFamily: fontFamily.bodyMedium, fontSize: 14, lineHeight: 18, marginTop: 6 },
  secondary: { fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16, marginTop: 2, opacity: 0.66 },
});
