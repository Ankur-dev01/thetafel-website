import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { fontFamily, motion, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { PressableScale } from '@/components/kit/PressableScale';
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

// Segmented control (redesign): a recessed well with an ink thumb (cream in
// dark mode) that springs to the selected segment.
export function Tabs<T extends string>({ items, value, onChange, scrollable }: Props<T>) {
  const { semantic } = useTheme();
  const [layouts, setLayouts] = useState<Record<string, { x: number; w: number }>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);

  useEffect(() => {
    const l = layouts[value];
    if (!l) return;
    if (w.value === 0) {
      x.value = l.x;
      w.value = l.w;
    } else {
      x.value = withSpring(l.x, motion.spring.settle);
      w.value = withSpring(l.w, motion.spring.settle);
    }
  }, [layouts, value, x, w]);

  const thumb = useAnimatedStyle(() => ({ width: w.value, transform: [{ translateX: x.value }], opacity: w.value > 0 ? 1 : 0 }));

  const content = (
    <View style={[styles.track, { backgroundColor: semantic.bg.muted }]}>
      <Animated.View style={[styles.thumb, { backgroundColor: semantic.ink.bg }, thumb]} />
      {items.map((item) => {
        const active = item.value === value;
        return (
          <PressableScale
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onLayout={(e: LayoutChangeEvent) => {
              const { x: lx, width } = e.nativeEvent.layout;
              setLayouts((prev) => (prev[item.value]?.x === lx && prev[item.value]?.w === width ? prev : { ...prev, [item.value]: { x: lx, w: width } }));
            }}
            onPress={() => onChange(item.value)}
            style={styles.seg}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: active ? fontFamily.bodySemibold : fontFamily.bodyMedium,
                fontSize: 15,
                lineHeight: 20,
                color: active ? semantic.ink.fg : semantic.text.secondary,
              }}>
              {item.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );

  if (scrollable) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.xs }}>
        {content}
      </ScrollView>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  thumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 0,
    borderRadius: 999,
  },
  seg: {
    paddingHorizontal: 18,
    height: 40,
    justifyContent: 'center',
    borderRadius: 999,
  },
});
