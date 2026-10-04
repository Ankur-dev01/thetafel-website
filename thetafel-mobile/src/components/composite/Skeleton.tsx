import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { palette, radius, spacing } from '@/design-system';

type Props = {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: ViewStyle;
};

export function Skeleton({
  width = '100%',
  height = 14,
  radius: r = 6,
  style,
}: Props) {
  const t = useSharedValue(0.6);

  useEffect(() => {
    t.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [t]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: t.value }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: width as ViewStyle['width'],
          height,
          borderRadius: r,
          backgroundColor: palette.warm2,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

// Convenience preset for a list row.
export function SkeletonListRow() {
  return (
    <View style={styles.row}>
      <Skeleton width={44} height={44} radius={22} />
      <View style={styles.col}>
        <Skeleton width="65%" height={14} />
        <Skeleton width="40%" height={12} style={{ marginTop: spacing.xs }} />
      </View>
      <Skeleton width={56} height={20} radius={radius.pill} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
  },
  col: {
    flex: 1,
  },
});
