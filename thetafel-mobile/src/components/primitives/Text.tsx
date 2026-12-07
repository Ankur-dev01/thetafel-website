import { Text as RNText, type TextProps } from 'react-native';

import { typography, type Semantic, type TypographyVariant } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

// Variants: displayXL/displayL/h1/h2 = Archivo Condensed caps (redesign);
// h3/body/bodyStrong/caption/overline/button = Jost; num/numS/numL = IBM
// Plex Mono for times, prices, counts and order codes.
type Tone = 'primary' | 'secondary' | 'muted' | 'inverse' | 'accent' | 'danger' | 'success' | 'onShell' | 'onShellMuted';

type Props = TextProps & {
  variant?: TypographyVariant;
  tone?: Tone;
};

function toneColorFor(semantic: Semantic, tone: Tone): string {
  switch (tone) {
    case 'secondary':
      return semantic.text.secondary;
    case 'muted':
      return semantic.text.muted;
    case 'inverse':
      return semantic.text.inverse;
    case 'accent':
      return semantic.text.accent;
    case 'danger':
      return semantic.status.danger;
    case 'success':
      return semantic.status.success;
    case 'onShell':
      return semantic.shell.fg;
    case 'onShellMuted':
      return semantic.shell.muted;
    default:
      return semantic.text.primary;
  }
}

export function Text({ variant = 'body', tone = 'primary', style, ...rest }: Props) {
  const { semantic } = useTheme();
  return <RNText style={[typography[variant], { color: toneColorFor(semantic, tone) }, style]} {...rest} />;
}
