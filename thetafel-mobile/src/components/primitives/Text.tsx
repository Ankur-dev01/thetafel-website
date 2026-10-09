import { Text as RNText, type TextProps } from 'react-native';

import { typography, type Semantic, type TypographyVariant } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

type Tone = 'primary' | 'secondary' | 'muted' | 'inverse' | 'accent' | 'danger';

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
    default:
      return semantic.text.primary;
  }
}

export function Text({
  variant = 'body',
  tone = 'primary',
  style,
  ...rest
}: Props) {
  const { semantic } = useTheme();
  return (
    <RNText
      style={[typography[variant], { color: toneColorFor(semantic, tone) }, style]}
      {...rest}
    />
  );
}
