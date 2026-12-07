import { type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { minTapTarget, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Icon, type IconName } from '@/components/kit/Icon';
import { PressableScale } from '@/components/kit/PressableScale';

// Round icon button (redesign). Pass a kit `icon` (preferred) or children.
//   plain  — no fill, tinted circle while pressed
//   filled — card-coloured circle (the web's round arrow buttons)
//   ghost  — alias of plain, kept for older call sites
//   ink    — ink circle (cream in dark mode)
//   accent — orange circle
//   shell  — for the ink header (raised dark circle, cream icon)
//   light  — cream circle for ink / colour blocks
type Variant = 'plain' | 'filled' | 'ghost' | 'ink' | 'accent' | 'shell' | 'light';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  icon?: IconName;
  children?: React.ReactNode;
  variant?: Variant;
  size?: number;
  /** Icon colour override (defaults follow the variant). */
  color?: string;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
};

function colors(semantic: Semantic, v: Variant) {
  switch (v) {
    case 'filled':
      return { bg: semantic.bg.elevated, pressed: semantic.bg.muted, fg: semantic.text.primary, border: semantic.border.default };
    case 'ink':
      return { bg: semantic.ink.bg, pressed: semantic.ink.pressed, fg: semantic.ink.fg };
    case 'accent':
      return { bg: semantic.accent.primary, pressed: semantic.accent.primaryPressed, fg: semantic.accent.onAccent };
    case 'light':
      return { bg: '#fff6ec', pressed: '#ffffff', fg: '#101010' };
    case 'shell':
      return { bg: semantic.shell.raised, pressed: '#34312e', fg: semantic.shell.fg };
    default:
      return { bg: 'transparent', pressed: semantic.bg.muted, fg: semantic.text.primary };
  }
}

export function IconButton({
  icon,
  children,
  variant = 'plain',
  size = minTapTarget,
  color,
  disabled,
  style,
  ...rest
}: Props) {
  const { semantic } = useTheme();
  const dim = Math.max(size, minTapTarget);
  const c = colors(semantic, variant);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      scaleTo={0.9}
      style={({ pressed }) => [
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: pressed ? c.pressed : c.bg,
          borderWidth: c.border ? 1 : 0,
          borderColor: c.border,
          opacity: disabled ? 0.35 : 1,
        },
        style,
      ]}
      {...rest}>
      {icon ? <Icon name={icon} size={Math.round(dim * 0.45)} color={color ?? c.fg} strokeWidth={1.9} /> : children}
    </PressableScale>
  );
}
