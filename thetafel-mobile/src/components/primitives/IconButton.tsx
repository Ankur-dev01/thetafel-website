import { useMemo } from 'react';
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { minTapTarget, radius, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  children: React.ReactNode;
  variant?: 'plain' | 'filled' | 'ghost';
  size?: number;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({
  children,
  variant = 'plain',
  size = minTapTarget,
  disabled,
  style,
  ...rest
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const dim = Math.max(size, minTapTarget);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      android_ripple={{
        color: 'rgba(30,21,8,0.10)',
        borderless: variant === 'plain',
        radius: dim / 2,
      }}
      style={({ pressed }) => [
        styles.base,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor:
            variant === 'filled'
              ? pressed
                ? semantic.bg.subtle
                : semantic.bg.muted
              : variant === 'ghost' && pressed
                ? semantic.bg.subtle
                : 'transparent',
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
      {...rest}>
      {children}
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
});
