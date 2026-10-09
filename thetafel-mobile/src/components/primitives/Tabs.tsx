import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { palette, radius, spacing, typography, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from './Text';

export type TabItem<T extends string = string> = {
  value: T;
  label: string;
};

type Props<T extends string> = {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  scrollable?: boolean;
};

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  scrollable,
}: Props<T>) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const content = (
    <View style={styles.track}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <Pressable
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(item.value)}
            style={[styles.pill, active && styles.pillActive]}>
            <Text
              style={[
                typography.button,
                { color: active ? palette.earth : semantic.text.secondary },
              ]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.xs }}>
        {content}
      </ScrollView>
    );
  }
  return content;
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: spacing.xs,
    backgroundColor: semantic.bg.muted,
    borderRadius: radius.pill,
    gap: spacing.xs,
    alignSelf: 'flex-start',
  },
  pill: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  pillActive: {
    backgroundColor: semantic.bg.elevated,
    shadowColor: palette.earth,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
});
