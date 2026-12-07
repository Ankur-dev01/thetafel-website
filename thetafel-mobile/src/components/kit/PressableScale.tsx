// The one tappable surface of the redesign: a Pressable that springs down to
// ~97% while pressed and back on release, with an optional pressed fill.
// Every button, card, row and chip in the app is built on it, so press
// feedback feels the same everywhere. Honours the OS "reduce motion" setting
// (no scale, the pressed fill still shows).

import { forwardRef, useState } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { motion } from '@/design-system';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

const APressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  /** Scale while pressed. Default 0.97; big cards use ~0.985. */
  scaleTo?: number;
};

export const PressableScale = forwardRef<View, PressableScaleProps>(function PressableScale(
  { scaleTo = motion.pressScale, onPressIn, onPressOut, style, disabled, ...rest },
  ref,
) {
  const reduced = useReducedMotion();
  // Pressed state is tracked here (not via Pressable's style callback), because
  // an animated Pressable only accepts a plain style array.
  const [pressed, setPressed] = useState(false);
  const s = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));

  return (
    <APressable
      ref={ref}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => {
        setPressed(true);
        if (!reduced) s.value = withSpring(scaleTo, motion.spring.press);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        setPressed(false);
        s.value = withSpring(1, motion.spring.press);
        onPressOut?.(e);
      }}
      style={[typeof style === 'function' ? style({ pressed }) : style, animated]}
      {...rest}
    />
  );
});
