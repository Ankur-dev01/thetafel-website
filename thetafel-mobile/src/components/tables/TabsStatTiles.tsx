import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text } from '@/components/primitives';
import { fontFamily, radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { formatEurosCompact } from '@/lib/format';
import type { TabsTotals } from '@/lib/tabs/types';
import { useT } from '@/i18n';

type Props = {
  totals: TabsTotals;
};

// Redesign: three colour-block tiles like the Today grid — ink for open
// tabs, white for the outstanding amount (mono), ochre when tabs are stale.
export function TabsStatTiles({ totals }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const stale = totals.stale_count > 0;
  return (
    <View style={styles.row}>
      <Tile
        index={0}
        label={t('today_labels.openTabsLabel')}
        value={String(totals.open_count)}
        bg={semantic.ink.bg}
        fg={semantic.ink.fg}
      />
      <Tile
        index={1}
        label={t('today_labels.outstanding')}
        value={formatEurosCompact(totals.outstanding_cents)}
        mono
        bg={semantic.bg.elevated}
        fg={semantic.text.primary}
      />
      <Tile
        index={2}
        label={t('today_labels.staleOver4h')}
        value={String(totals.stale_count)}
        bg={stale ? semantic.tone.attention.bg : semantic.bg.muted}
        fg={stale ? semantic.tone.attention.fg : semantic.text.primary}
      />
    </View>
  );
}

function Tile({
  label,
  value,
  bg,
  fg,
  mono,
  index,
}: {
  label: string;
  value: string;
  bg: string;
  fg: string;
  mono?: boolean;
  index: number;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(index * 60).duration(320)} style={[styles.tile, { backgroundColor: bg }]}>
      <Text numberOfLines={2} style={[styles.label, { color: fg }]}>
        {label}
      </Text>
      <Text
        variant={mono ? 'numL' : 'displayL'}
        style={[{ color: fg, marginTop: spacing.md }, mono && { fontSize: 24, lineHeight: 30 }]}
        numberOfLines={1}
        adjustsFontSizeToFit>
        {value}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  tile: {
    flex: 1,
    minWidth: 96,
    padding: spacing.base,
    borderRadius: radius.card - 4,
    justifyContent: 'space-between',
  },
  label: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 13,
    lineHeight: 17,
    minHeight: 34,
  },
});
