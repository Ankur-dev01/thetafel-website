import { useMemo } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { fontFamily, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from '../primitives/Text';

type Size = 'sm' | 'md' | 'lg';

type Props = ViewProps & {
  name?: string;
  size?: Size;
  tone?: 'amber' | 'earth' | 'stone';
};

const sizeMap: Record<Size, { dim: number; font: number }> = {
  sm: { dim: 30, font: 13 },
  md: { dim: 44, font: 18 },
  lg: { dim: 64, font: 26 },
};

function toneMapFor(semantic: Semantic) {
  return {
    amber: semantic.tone.peach,
    earth: { bg: semantic.ink.bg, fg: semantic.ink.fg },
    stone: semantic.tone.neutral,
  } as const;
}

export function Avatar({
  name,
  size = 'md',
  tone = 'amber',
  style,
  ...rest
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { dim, font } = sizeMap[size];
  const { bg, fg } = toneMapFor(semantic)[tone];
  const initials = initialsOf(name);
  return (
    <View
      accessibilityLabel={name}
      style={[
        styles.wrap,
        { width: dim, height: dim, borderRadius: dim / 2, backgroundColor: bg },
        style,
      ]}
      {...rest}>
      <Text
        style={{
          fontFamily: fontFamily.display,
          letterSpacing: 0.3,
          fontSize: font,
          color: fg,
          lineHeight: font + 2,
        }}>
        {initials}
      </Text>
    </View>
  );
}

function initialsOf(name: string | undefined): string {
  if (!name) return '·';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || '·';
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
