import { useMemo } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from './Text';

type Tone = 'default' | 'accent' | 'danger' | 'success' | 'neutral';

type Props = ViewProps & {
  count?: number;
  label?: string;
  tone?: Tone;
  dot?: boolean;
  max?: number;
};

function toneBgFor(semantic: Semantic, tone: Tone): string {
  switch (tone) {
    case 'danger':
      return semantic.status.danger;
    case 'success':
      return semantic.status.success;
    case 'neutral':
      return palette.stone;
    case 'default':
    case 'accent':
    default:
      return palette.amber;
  }
}

export function Badge({
  count,
  label,
  tone = 'default',
  dot,
  max = 99,
  style,
  ...rest
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const bg = toneBgFor(semantic, tone);
  if (dot) {
    return (
      <View
        style={[styles.dot, { backgroundColor: bg }, style]}
        accessibilityElementsHidden
        {...rest}
      />
    );
  }
  const text =
    label ?? (typeof count === 'number' ? (count > max ? `${max}+` : `${count}`) : '');
  return (
    <View
      style={[styles.pill, { backgroundColor: bg }, style]}
      accessibilityLabel={text}
      {...rest}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  pill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: spacing.xs + 2,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: palette.cream,
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Jost_600SemiBold',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
