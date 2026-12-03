import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  fontFamily,
  minTapTarget,
  palette,
  radius,
  shadow,
  spacing,
  typography,
} from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from './Text';

type Semantic = ReturnType<typeof useTheme>['semantic'];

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
  // sm: tighter padding so a row of three sm toggles (e.g. Brunch / Lunch / Diner) still fits on a
  // 360dp phone now that sm labels are 19px bold (APP-4).
  sm: { height: 36, paddingH: spacing.sm, fontSize: 13 },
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
  // APP-4: colours come from the active theme (they used the static dark set, so ghost/secondary labels
  // were near-white on cream in light mode).
  const { semantic } = useTheme();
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
        variantStyle(semantic, variant, pressed, !!isDisabled),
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
            // A button label is one line. Without this, Android could wrap the last word of a
            // 19px bold label onto a second line that the fixed-height pill clips
            // ("View tomorrow" rendered as "View", APP-8).
            numberOfLines={1}
            style={[
              typography.button,
              { fontSize: dims.fontSize, color: labelColor(semantic, variant, !!isDisabled) },
              // Primary labels are large text everywhere; sm buttons use the same label in every variant
              // so a toggle (primary ⇄ ghost) never changes size when tapped.
              (variant === 'primary' || size === 'sm') && styles.primaryLabel,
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
  semantic: Semantic,
  variant: ButtonVariant,
  pressed: boolean,
  disabled: boolean,
): ViewStyle {
  if (disabled) {
    // APP-4: a solid neutral grey with a dark label instead of a 60%-faded near-black pill with a grey
    // label (≈1:1 contrast on the cream login card). Label #292929 on #a5a5a5 = 5.9:1 (WCAG AA), and the
    // pill stays visible on cream (2.3:1) and on dark screens (8:1). No opacity: it washed the label out.
    if (variant === 'ghost') {
      return { backgroundColor: 'transparent', borderWidth: 1, borderColor: semantic.border.default };
    }
    return { backgroundColor: palette.neutralGrey300, borderWidth: 0 };
  }
  switch (variant) {
    case 'primary':
      return {
        backgroundColor: pressed ? palette.amberDark : palette.amber,
        // APP-4: no glow on Android — its elevation shadow drew a pale rectangle behind the rounded pill.
        // iOS keeps the soft amber glow (shadow* props follow the rounded shape there).
        ...(pressed || Platform.OS === 'android' ? shadow.none : shadow.amberGlow),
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

function labelColor(semantic: Semantic, variant: ButtonVariant, disabled: boolean): string {
  if (disabled) return variant === 'ghost' ? semantic.text.muted : palette.neutralGrey800;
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
  // APP-4: brand orange stays (cream on #e84f03 = 3.54:1), so the primary label must be WCAG "large
  // text", where 3:1 passes: bold at ≥ 14pt = 18.66px. 19px bold, every size.
  primaryLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 19,
    lineHeight: 24,
  },
});
