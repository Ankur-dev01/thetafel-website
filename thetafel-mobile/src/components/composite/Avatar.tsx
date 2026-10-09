import { useMemo } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { palette, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from '../primitives/Text';

type Size = 'sm' | 'md' | 'lg';

type Props = ViewProps & {
  name?: string;
  size?: Size;
  tone?: 'amber' | 'earth' | 'stone';
};

const sizeMap: Record<Size, { dim: number; font: number }> = {
  sm: { dim: 28, font: 12 },
  md: { dim: 40, font: 15 },
  lg: { dim: 56, font: 20 },
};

function toneMapFor(semantic: Semantic) {
  return {
    amber: { bg: palette.amberLight, fg: palette.amberDark },
    earth: { bg: palette.earth, fg: palette.cream },
    stone: { bg: palette.warm2, fg: semantic.text.primary },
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
          fontFamily: 'Jost_600SemiBold',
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
