import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/primitives';
import { fontFamily, palette, radius, semantic, spacing } from '@/design-system';
import { TAB_FILTER_LABELS, type TabFilterKey } from '@/lib/tabs/types';

const KEYS: readonly TabFilterKey[] = ['all', 'stale'];

type Props = {
  value: TabFilterKey;
  onChange: (next: TabFilterKey) => void;
  counts: Record<TabFilterKey, number>;
  locale?: 'nl' | 'en';
};

export function TabFilterChips({ value, onChange, counts, locale = 'en' }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist">
      {KEYS.map((key) => {
        const active = value === key;
        const label = TAB_FILTER_LABELS[key][locale];
        const count = counts[key];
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
                { color: active ? palette.cream : palette.earth },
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

const styles = StyleSheet.create({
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
