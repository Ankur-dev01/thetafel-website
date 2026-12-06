import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Text } from '@/components/primitives';
import { fontFamily, palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import {
  ORDER_FILTER_LABELS,
  type OrderFilterKey,
} from '@/lib/orders/types';

type Props = {
  value: OrderFilterKey;
  onChange: (next: OrderFilterKey) => void;
  counts: Partial<Record<OrderFilterKey, number>>;
  locale?: 'nl' | 'en';
};

const ORDER: readonly OrderFilterKey[] = [
  'all',
  'pending',
  'preparing',
  'ready',
  'served',
];

export function OrderFilterChips({ value, onChange, counts, locale = 'en' }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist">
      {ORDER.map((key) => {
        const active = value === key;
        const label = ORDER_FILTER_LABELS[key][locale];
        const count = counts[key] ?? 0;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(key)}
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
              <View style={styles.count}>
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
  countText: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 11,
  },
});
