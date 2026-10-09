import { useMemo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion, palette, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type Props = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

const TRACK_W = 48;
const TRACK_H = 28;
const KNOB = 22;
const PAD = (TRACK_H - KNOB) / 2;

export function Toggle({ value, onValueChange, disabled, accessibilityLabel }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const t = useSharedValue(value ? 1 : 0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    t.value = withTiming(value ? 1 : 0, { duration: reducedMotion ? 0 : motion.base });
  }, [value, t, reducedMotion]);

  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: t.value * (TRACK_W - KNOB - PAD * 2) }],
  }));

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: t.value > 0.5 ? palette.amber : palette.stoneLight,
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      hitSlop={12}>
      <Animated.View
        style={[styles.track, { opacity: disabled ? 0.5 : 1 }, trackStyle]}>
        <Animated.View style={[styles.knob, knobStyle]}>
          <View />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  track: {
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
    padding: PAD,
    justifyContent: 'center',
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: semantic.bg.elevated,
    shadowColor: palette.earth,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
});
