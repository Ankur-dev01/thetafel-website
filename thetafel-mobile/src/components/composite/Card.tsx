import { View, type PressableProps, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { PressableScale } from '@/components/kit/PressableScale';

// Redesign: flat blocks, no borders or drop shadows — surfaces separate by
// colour (white/charcoal card on the cream/dark sheet). Colour-block variants
// carry meaning, like the web's chunky cards:
//   attention (ochre) · progress (orange) · done (sage) · peach · ink
type Variant = 'default' | 'elevated' | 'dark' | 'flat' | 'ink' | 'attention' | 'progress' | 'done' | 'peach' | 'well';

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

export function cardSurface(semantic: Semantic, variant: Variant): ViewStyle {
  switch (variant) {
    case 'dark':
    case 'ink':
      return { backgroundColor: semantic.shell.bg === '#0a0a0a' ? '#0f0e0d' : semantic.shell.bg };
    case 'attention':
      return { backgroundColor: semantic.tone.attention.bg };
    case 'progress':
      return { backgroundColor: semantic.tone.progress.bg };
    case 'done':
      return { backgroundColor: semantic.tone.done.bg };
    case 'peach':
      return { backgroundColor: semantic.tone.peach.bg };
    case 'well':
      return { backgroundColor: semantic.bg.muted };
    case 'flat':
      return { backgroundColor: semantic.bg.elevated, borderWidth: 1, borderColor: semantic.border.default };
    default:
      return { backgroundColor: semantic.bg.elevated };
  }
}

export function Card({ variant = 'default', padding = 'md', style, ...rest }: ViewProps & BaseProps) {
  const { semantic } = useTheme();
  return (
    <View
      style={[{ borderRadius: radius.card, padding: paddingMap[padding] }, cardSurface(semantic, variant), style]}
      {...rest}
    />
  );
}

type PressableCardProps = Omit<PressableProps, 'style'> &
  BaseProps & {
    style?: StyleProp<ViewStyle>;
  };

export function PressableCard({ variant = 'default', padding = 'md', style, ...rest }: PressableCardProps) {
  const { semantic } = useTheme();
  const base = cardSurface(semantic, variant);
  return (
    <PressableScale
      scaleTo={0.985}
      style={({ pressed }) => [
        { borderRadius: radius.card, padding: paddingMap[padding] },
        base,
        pressed && (variant === 'default' || variant === 'elevated' || variant === 'flat') && { backgroundColor: semantic.bg.subtle },
        pressed && !(variant === 'default' || variant === 'elevated' || variant === 'flat') && { opacity: 0.92 },
        style,
      ]}
      {...rest}
    />
  );
}
