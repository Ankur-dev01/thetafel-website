import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

type Metric = {
  label: string;
  value: string;
  note?: string;
  /** Highlight one tile as the headline number (ink block). */
  emphasis?: boolean;
  /** Span the full row. */
  wide?: boolean;
};

type Props = {
  metrics: Metric[];
  columns?: 2 | 3;
  style?: ViewStyle;
};

// Grid of KPI tiles (redesign): muted overline label, big mono value, note
// underneath. An `emphasis` tile becomes an ink block like the Today tiles.
export function MetricCard({ metrics, columns = 2, style }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  // One long value shrinks every regular tile, so the grid stays even.
  const anyLong = metrics.some((m) => !m.wide && m.value.length > 8);
  return (
    <View style={[styles.wrap, style]}>
      {metrics.map((m) => {
        const ink = !!m.emphasis;
        const fg = ink ? semantic.ink.fg : semantic.text.primary;
        const long = anyLong && !m.wide;
        return (
          <View
            key={m.label}
            style={[
              styles.tile,
              { flexBasis: m.wide ? '100%' : columns === 3 ? '30%' : '46%', flexGrow: 1 },
              ink && { backgroundColor: semantic.ink.bg },
            ]}>
            <Text variant="overline" numberOfLines={2} style={{ color: fg, opacity: 0.66 }}>
              {m.label}
            </Text>
            <Text
              variant={long ? 'num' : 'numL'}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={[styles.value, { color: fg }]}>
              {m.value}
            </Text>
            {m.note ? (
              <Text variant="numS" numberOfLines={2} style={{ color: fg, opacity: 0.6 }}>
                {m.note}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    tile: {
      backgroundColor: semantic.bg.muted,
      borderRadius: radius.card,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      minWidth: 96,
      gap: 4,
    },
    value: { marginTop: 'auto', paddingTop: 2 },
  });
