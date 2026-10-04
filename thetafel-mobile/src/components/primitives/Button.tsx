import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  minTapTarget,
  palette,
  radius,
  semantic,
  shadow,
  spacing,
  typography,
} from '@/design-system';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonShape = 'pill' | 'rect';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  loading?: boolean;
  fullWidth?: boolean;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

const sizeMap: Record<
  ButtonSize,
  { height: number; paddingH: number; fontSize: number }
> = {
  sm: { height: 36, paddingH: spacing.base, fontSize: 13 },
  md: { height: minTapTarget, paddingH: spacing.lg, fontSize: 15 },
  lg: { height: 52, paddingH: spacing.xl, fontSize: 16 },
};

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  shape = 'pill',
  loading,
  disabled,
  fullWidth,
  leadingIcon,
  trailingIcon,
  style,
  ...rest
}: Props) {
  const dims = sizeMap[size];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      android_ripple={
        variant === 'primary'
          ? { color: 'rgba(255,255,255,0.15)', borderless: false }
          : { color: 'rgba(30,21,8,0.08)', borderless: false }
      }
      style={({ pressed }) => [
        styles.base,
        {
          height: dims.height,
          paddingHorizontal: dims.paddingH,
          borderRadius: shape === 'pill' ? radius.pill : radius.button,
        },
        variantStyle(variant, pressed, !!isDisabled),
        fullWidth && styles.fullWidth,
        style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' || variant === 'destructive' ? palette.cream : palette.earth}
        />
      ) : (
        <View style={styles.row}>
          {leadingIcon}
          <Text
            style={[
              typography.button,
              { fontSize: dims.fontSize, color: labelColor(variant, !!isDisabled) },
            ]}>
            {label}
          </Text>
          {trailingIcon}
        </View>
      )}
    </Pressable>
  );
}

function variantStyle(
  variant: ButtonVariant,
  pressed: boolean,
  disabled: boolean,
): ViewStyle {
  if (disabled) {
    return {
      backgroundColor:
        variant === 'ghost' ? 'transparent' : semantic.bg.subtle,
      borderWidth: variant === 'ghost' ? 1 : 0,
      borderColor: semantic.border.default,
      opacity: 0.6,
    };
  }
  switch (variant) {
    case 'primary':
      return {
        backgroundColor: pressed ? palette.amberDark : palette.amber,
        ...(pressed ? shadow.none : shadow.amberGlow),
      };
    case 'secondary':
      return {
        backgroundColor: pressed ? semantic.bg.subtle : semantic.bg.elevated,
        borderWidth: 1,
        borderColor: semantic.border.strong,
      };
    case 'ghost':
      return {
        backgroundColor: pressed ? semantic.bg.muted : 'transparent',
      };
    case 'destructive':
      return {
        backgroundColor: pressed ? '#8f2d15' : semantic.status.danger,
      };
  }
}

function labelColor(variant: ButtonVariant, disabled: boolean): string {
  if (disabled) return semantic.text.muted;
  switch (variant) {
    case 'primary':
    case 'destructive':
      return palette.cream;
    case 'secondary':
    case 'ghost':
      return semantic.text.primary;
  }
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
});
