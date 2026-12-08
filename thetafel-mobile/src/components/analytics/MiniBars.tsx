// Tiny inline SVG bar visualisations — just enough to echo the website's
// shapes (vertical daily strip, horizontal ranked bars, 24-slot hour strip)
// without pulling in a chart library. `react-native-svg` is already a direct
// dependency (used by src/components/brand/Logo.tsx).

import Svg, { Rect, Line, Text as SvgText } from 'react-native-svg';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { fontFamily, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

type VerticalBarsProps = {
  values: number[];
  labels?: string[]; // optional x labels (sparse, every N th)
  height?: number;
  color?: string;
  axisLabelInterval?: number; // how often to draw an x label
  style?: ViewStyle;
};

export function VerticalBars({
  values,
  labels,
  height = 120,
  color,
  axisLabelInterval = 1,
  style,
}: VerticalBarsProps) {
  const { semantic } = useTheme();
  const fill = color ?? semantic.accent.primary;
  const peak = Math.max(0, ...values);
  if (values.length === 0) return null;
  const WIDTH = Math.max(240, values.length * 10);
  const AXIS_H = labels ? 16 : 0;
  const PLOT_H = height - AXIS_H;
  const max = Math.max(1, ...values);
  const slot = WIDTH / values.length;
  const barW = Math.max(2, slot * 0.6);

  return (
    <View style={style}>
      <Svg width="100%" height={height} viewBox={`0 0 ${WIDTH} ${height}`}>
        <Line
          x1={0}
          y1={PLOT_H}
          x2={WIDTH}
          y2={PLOT_H}
          stroke={semantic.border.strong}
          strokeWidth={1}
        />
        {values.map((v, i) => {
          const h = (v / max) * (PLOT_H - 2);
          const x = i * slot + (slot - barW) / 2;
          const y = PLOT_H - h;
          return (
            <Rect
              key={i}
              x={x}
              y={y}
              width={barW}
              height={h}
              fill={fill}
              opacity={v === peak && v > 0 ? 1 : 0.55}
              rx={Math.min(3, barW / 2)}
            />
          );
        })}
        {labels && axisLabelInterval > 0
          ? labels.map((l, i) =>
              i % axisLabelInterval === 0 ? (
                <SvgText
                  key={`l-${i}`}
                  x={i === 0 ? 0 : i * slot + slot / 2}
                  y={height - 3}
                  fontSize={9}
                  fontFamily={fontFamily.mono}
                  fill={semantic.text.muted}
                  textAnchor={i === 0 ? 'start' : 'middle'}>
                  {l}
                </SvgText>
              ) : null,
            )
          : null}
      </Svg>
    </View>
  );
}

type RankedRow = { label: string; value: number; display?: string };

type RankedBarsProps = {
  rows: RankedRow[];
  color?: string;
};

export function RankedBars({ rows, color }: RankedBarsProps) {
  const { semantic } = useTheme();
  const fill = color ?? semantic.accent.primary;
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  if (rows.length === 0) return null;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <View style={styles.rankedWrap}>
      {rows.map((r) => {
        const pct = Math.max(0.02, r.value / max);
        return (
          <View key={r.label} style={styles.rankedRow}>
            <View style={styles.rankedLabel}>
              <Text variant="caption" numberOfLines={1}>
                {r.label}
              </Text>
            </View>
            <View style={styles.rankedTrack}>
              <View
                style={[
                  styles.rankedFill,
                  { width: `${pct * 100}%`, backgroundColor: fill },
                ]}
              />
            </View>
            <View style={styles.rankedValue}>
              <Text variant="numS">
                {r.display ?? String(r.value)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  rankedWrap: {
    gap: spacing.sm,
  },
  rankedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rankedLabel: {
    width: 110,
  },
  rankedTrack: {
    flex: 1,
    height: 12,
    backgroundColor: semantic.bg.muted,
    borderRadius: 6,
    overflow: 'hidden',
  },
  rankedFill: {
    height: '100%',
    borderRadius: 6,
  },
  rankedValue: {
    minWidth: 44,
    alignItems: 'flex-end',
  },
});
