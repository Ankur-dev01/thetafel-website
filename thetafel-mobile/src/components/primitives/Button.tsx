import { ActivityIndicator, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { fontFamily, minTapTarget, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Icon, type IconName } from '@/components/kit/Icon';
import { PressableScale } from '@/components/kit/PressableScale';
import { Text } from './Text';

// Redesign (Dec 2026), matching the web dashboard kit. Fully rounded pills
// that spring down on press.
//   primary     — Tafel orange, ink label: the main action on a screen/card
//   ink         — ink (cream in dark mode): strong secondary / confirm
//   secondary   — quiet outline
//   ghost       — text only, tinted fill while pressed
//   destructive — outlined red (cancel, delete, write off)
//   light       — cream button for use on ink / colour blocks
export type ButtonVariant = 'primary' | 'ink' | 'secondary' | 'ghost' | 'destructive' | 'light';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonShape = 'pill' | 'rect';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  loading?: boolean;
  fullWidth?: boolean;
  /** Kit icon drawn before the label. */
  icon?: IconName;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

const sizeMap: Record<ButtonSize, { height: number; paddingH: number; fontSize: number; icon: number }> = {
  sm: { height: 38, paddingH: 14, fontSize: 14, icon: 16 },
  md: { height: Math.max(minTapTarget, 48), paddingH: 22, fontSize: 15, icon: 18 },
  lg: { height: 56, paddingH: 26, fontSize: 16, icon: 20 },
};

type Colors = { bg: string; pressed: string; fg: string; border?: string };

function colorsFor(semantic: Semantic, variant: ButtonVariant, disabled: boolean): Colors {
  if (disabled) {
    // Disabled keeps a readable label (APP-4 lesson: never fade text into
    // the surface). Neutral well + muted label, no opacity.
    if (variant === 'ghost') return { bg: 'transparent', pressed: 'transparent', fg: semantic.text.disabled };
    return { bg: semantic.tone.neutral.bg, pressed: semantic.tone.neutral.bg, fg: semantic.text.muted };
  }
  switch (variant) {
    case 'primary':
      return { bg: semantic.accent.primary, pressed: semantic.accent.primaryPressed, fg: semantic.accent.onAccent };
    case 'ink':
      return { bg: semantic.ink.bg, pressed: semantic.ink.pressed, fg: semantic.ink.fg };
    case 'secondary':
      return { bg: 'transparent', pressed: semantic.bg.muted, fg: semantic.text.primary, border: semantic.border.strong };
    case 'ghost':
      return { bg: 'transparent', pressed: semantic.bg.muted, fg: semantic.text.primary };
    case 'destructive':
      return { bg: 'transparent', pressed: semantic.tone.danger.bg, fg: semantic.status.danger, border: semantic.status.danger };
    case 'light':
      return { bg: '#fff6ec', pressed: '#ffffff', fg: '#101010' };
  }
}

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  shape = 'pill',
  loading,
  disabled,
  fullWidth,
  icon,
  leadingIcon,
  trailingIcon,
  style,
  ...rest
}: Props) {
  const { semantic } = useTheme();
  const dims = sizeMap[size];
  const isDisabled = !!(disabled || loading);
  const c = colorsFor(semantic, variant, !!disabled);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: !!loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          height: dims.height,
          paddingHorizontal: dims.paddingH,
          borderRadius: shape === 'pill' ? 999 : 16,
          backgroundColor: pressed ? c.pressed : c.bg,
          borderWidth: c.border ? 1.5 : 0,
          borderColor: c.border,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={dims.icon} color={c.fg} strokeWidth={2} /> : null}
          {leadingIcon}
          {/* One line: a wrapped last word would be clipped by the fixed height
              (APP-8). A label that doesn't fit gets a little smaller first. */}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={{ flexShrink: 1, fontFamily: fontFamily.bodySemibold, fontSize: dims.fontSize, lineHeight: dims.fontSize + 5, color: c.fg }}>
            {label}
          </Text>
          {trailingIcon}
        </View>
      )}
    </PressableScale>
  );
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
