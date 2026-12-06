import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { fontFamily, palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import {
  BOOKING_FILTER_KEYS,
  BOOKING_FILTER_LABELS,
  type BookingFilterKey,
} from '@/lib/bookings/types';

type Props = {
  value: BookingFilterKey | null;
  onChange: (next: BookingFilterKey | null) => void;
  counts: Record<BookingFilterKey | 'all', number>;
  locale?: 'nl' | 'en';
};

const CHIP_ORDER: readonly (BookingFilterKey | 'all')[] = [
  'all',
  ...BOOKING_FILTER_KEYS,
];

export function BookingFilterChips({
  value,
  onChange,
  counts,
  locale = 'en',
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist">
      {CHIP_ORDER.map((key) => {
        const active = key === 'all' ? value === null : value === key;
        const label = BOOKING_FILTER_LABELS[key][locale];
        const count = counts[key];
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(key === 'all' ? null : (key as BookingFilterKey))}
            style={({ pressed }) => [
              styles.chip,
              active && styles.chipActive,
              pressed && !active && { backgroundColor: semantic.bg.subtle },
            ]}>
            <Text
              style={[
                styles.chipText,
                { color: active ? palette.cream : semantic.text.primary },
              ]}>
              {label}
            </Text>
            {count > 0 ? (
              <View style={[styles.count, active && styles.countActive]}>
                <Text
                  style={[
                    styles.countText,
                    { color: active ? palette.amber : palette.earthMid },
                  ]}>
                  {count}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: semantic.bg.muted,
    borderWidth: 1,
    borderColor: semantic.border.default,
  },
  chipActive: {
    backgroundColor: palette.amber,
    borderColor: palette.amber,
  },
  chipText: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 13,
  },
  count: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    backgroundColor: palette.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countActive: {
    backgroundColor: palette.cream,
  },
  countText: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 11,
  },
});
