import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/primitives';
import { radius, semantic, spacing } from '@/design-system';

type Metric = {
  label: string;
  value: string;
  note?: string;
};

type Props = {
  metrics: Metric[];
  columns?: 2 | 3;
  style?: ViewStyle;
};

// Grid of small KPI tiles. Mirrors the website's <Stat/> card.
export function MetricCard({ metrics, columns = 2, style }: Props) {
  return (
    <View style={[styles.wrap, style]}>
      {metrics.map((m) => (
        <View
          key={m.label}
          style={[
            styles.tile,
            { flexBasis: columns === 3 ? '31%' : '48%', flexGrow: 1 },
          ]}>
          <Text tone="muted" style={styles.label}>
            {m.label}
          </Text>
          <Text variant="h2" style={styles.value}>
            {m.value}
          </Text>
          {m.note ? (
            <Text tone="muted" style={styles.note}>
              {m.note}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tile: {
    backgroundColor: semantic.bg.muted,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 100,
  },
  label: {
    fontSize: 12,
  },
  value: {
    marginTop: 2,
  },
  note: {
    fontSize: 11,
    marginTop: 2,
  },
});
