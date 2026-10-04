import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/primitives';
import { palette, radius, spacing } from '@/design-system';

import type { AnalyticsRange } from '@/hooks/useAnalytics';

const OPTIONS: { value: AnalyticsRange; label: string }[] = [
  { value: '7', label: '7d' },
  { value: '30', label: '30d' },
  { value: '90', label: '90d' },
];

type Props = {
  value: AnalyticsRange;
  disabled?: boolean;
  onChange: (next: AnalyticsRange) => void;
};

// Segmented 7 / 30 / 90 picker. Custom range intentionally omitted in v1 per
// the Analytics plan — the backend's parseRange still accepts `custom`.
export function RangePicker({ value, disabled, onChange }: Props) {
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.wrap, disabled && { opacity: 0.6 }]}>
      {OPTIONS.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled: !!disabled }}
            accessibilityLabel={`${opt.label} range`}
            disabled={disabled}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [
              styles.segment,
              selected && styles.segmentSelected,
              pressed && !selected && styles.segmentPressed,
            ]}>
            <Text
              style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.cream,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.stoneLight,
    alignSelf: 'flex-start',
  },
  segment: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  segmentSelected: {
    backgroundColor: palette.amber,
  },
  segmentPressed: {
    backgroundColor: palette.amberLight,
  },
  segmentLabel: {
    fontSize: 13,
    color: palette.earth,
  },
  segmentLabelSelected: {
    color: palette.cream,
    fontWeight: '600',
  },
});
