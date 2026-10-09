import { useMemo } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { radius, shadow, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

type Variant = 'default' | 'elevated' | 'dark' | 'flat';

type BaseProps = {
  variant?: Variant;
  padding?: keyof typeof paddingMap;
};

const paddingMap = {
  none: 0,
  sm: spacing.md,
  md: spacing.lg,
  lg: spacing.xl,
} as const;

function variantStyle(semantic: Semantic, variant: Variant): ViewStyle {
  switch (variant) {
    case 'elevated':
      return { backgroundColor: semantic.bg.elevated, ...shadow.card };
    case 'dark':
      return {
        backgroundColor: semantic.bg.darkElevated,
        borderWidth: 1,
        borderColor: semantic.border.dark,
      };
    case 'flat':
      return {
        backgroundColor: semantic.bg.elevated,
        borderWidth: 1,
        borderColor: semantic.border.default,
      };
    case 'default':
    default:
      return { backgroundColor: semantic.bg.elevated, ...shadow.card };
  }
}

export function Card({
  variant = 'default',
  padding = 'md',
  style,
  ...rest
}: ViewProps & BaseProps) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <View
      style={[
        styles.base,
        { padding: paddingMap[padding] },
        variantStyle(semantic, variant),
        style,
      ]}
      {...rest}
    />
  );
}

type PressableCardProps = Omit<PressableProps, 'style'> &
  BaseProps & {
    style?: StyleProp<ViewStyle>;
  };

export function PressableCard({
  variant = 'default',
  padding = 'md',
  style,
  ...rest
}: PressableCardProps) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <Pressable
      android_ripple={{ color: 'rgba(30,21,8,0.05)' }}
      style={({ pressed }) => [
        styles.base,
        { padding: paddingMap[padding] },
        variantStyle(semantic, variant),
        pressed && shadow.cardPressed,
        style,
      ]}
      {...rest}
    />
  );
}

const makeStyles = (_semantic: Semantic) =>
  StyleSheet.create({
    base: {
      borderRadius: radius.card,
    },
  });
