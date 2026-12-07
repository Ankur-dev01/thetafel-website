import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type Props = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

const TRACK_W = 52;
const TRACK_H = 32;
const KNOB = 24;
const PAD = (TRACK_H - KNOB) / 2;

// Redesign: off = neutral well, on = sage ink (done/on, matching the web
// switches); the knob springs across and stretches slightly while pressed.
export function Toggle({ value, onValueChange, disabled, accessibilityLabel }: Props) {
  const { semantic, isDark } = useTheme();
  const t = useSharedValue(value ? 1 : 0);
  const press = useSharedValue(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    t.value = reduced ? withTiming(value ? 1 : 0, { duration: 0 }) : withSpring(value ? 1 : 0, motion.spring.settle);
  }, [value, t, reduced]);

  const off = isDark ? '#3a3530' : '#e2d4c1';
  const on = isDark ? '#7fb35a' : '#2e5a1e';

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(t.value, [0, 1], [off, on]),
  }));
  const knobStyle = useAnimatedStyle(() => {
    const w = KNOB + press.value * 6;
    return {
      width: w,
      transform: [{ translateX: t.value * (TRACK_W - PAD * 2 - w) }],
    };
  });

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPressIn={() => (press.value = withTiming(1, { duration: motion.fast }))}
      onPressOut={() => (press.value = withTiming(0, { duration: motion.base }))}
      onPress={() => onValueChange(!value)}
      hitSlop={12}>
      <Animated.View style={[styles.track, { opacity: disabled ? 0.45 : 1 }, trackStyle]}>
        <Animated.View style={[styles.knob, { backgroundColor: isDark ? '#fff6ec' : '#ffffff' }, knobStyle]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
    padding: PAD,
    justifyContent: 'center',
  },
  knob: {
    height: KNOB,
    borderRadius: KNOB / 2,
    shadowColor: '#101010',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 3,
    elevation: 2,
  },
});
