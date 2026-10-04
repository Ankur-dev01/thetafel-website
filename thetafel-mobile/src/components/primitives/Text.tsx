import { Text as RNText, type TextProps } from 'react-native';

import { semantic, typography, type TypographyVariant } from '@/design-system';

type Tone = 'primary' | 'secondary' | 'muted' | 'inverse' | 'accent' | 'danger';

type Props = TextProps & {
  variant?: TypographyVariant;
  tone?: Tone;
};

const toneColor: Record<Tone, string> = {
  primary: semantic.text.primary,
  secondary: semantic.text.secondary,
  muted: semantic.text.muted,
  inverse: semantic.text.inverse,
  accent: semantic.text.accent,
  danger: semantic.status.danger,
};

export function Text({
  variant = 'body',
  tone = 'primary',
  style,
  ...rest
}: Props) {
  return (
    <RNText
      style={[typography[variant], { color: toneColor[tone] }, style]}
      {...rest}
    />
  );
}
