import { StyleSheet, View, type ViewProps } from 'react-native';

import { palette, radius, semantic, spacing } from '@/design-system';
import { Text } from './Text';

type Tone = 'default' | 'accent' | 'danger' | 'success' | 'neutral';

type Props = ViewProps & {
  count?: number;
  label?: string;
  tone?: Tone;
  dot?: boolean;
  max?: number;
};

const toneBg: Record<Tone, string> = {
  default: palette.amber,
  accent: palette.amber,
  danger: semantic.status.danger,
  success: semantic.status.success,
  neutral: palette.stone,
};

export function Badge({
  count,
  label,
  tone = 'default',
  dot,
  max = 99,
  style,
  ...rest
}: Props) {
  if (dot) {
    return (
      <View
        style={[styles.dot, { backgroundColor: toneBg[tone] }, style]}
        accessibilityElementsHidden
        {...rest}
      />
    );
  }
  const text =
    label ?? (typeof count === 'number' ? (count > max ? `${max}+` : `${count}`) : '');
  return (
    <View
      style={[styles.pill, { backgroundColor: toneBg[tone] }, style]}
      accessibilityLabel={text}
      {...rest}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
