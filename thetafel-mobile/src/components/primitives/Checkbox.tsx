import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from './Text';

type Props = {
  value: boolean | 'indeterminate';
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
  accessibilityLabel?: string;
};

export function Checkbox({
  value,
  onValueChange,
  disabled,
  label,
  accessibilityLabel,
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const checked = value === true;
  const indeterminate = value === 'indeterminate';
  const filled = checked || indeterminate;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{
        checked: indeterminate ? 'mixed' : checked,
        disabled: !!disabled,
      }}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={() => onValueChange(!checked)}
      hitSlop={8}
      style={styles.row}>
      <View
        style={[
          styles.box,
          {
            backgroundColor: filled ? palette.amber : 'transparent',
            borderColor: filled ? palette.amber : semantic.border.strong,
            opacity: disabled ? 0.5 : 1,
          },
        ]}>
        {checked ? (
          <View style={styles.tick}>
            <Text variant="bodyStrong" tone="inverse" style={styles.tickChar}>
              ✓
            </Text>
          </View>
        ) : indeterminate ? (
          <View style={styles.dash} />
        ) : null}
      </View>
      {label ? (
        <Text style={{ flex: 1 }} tone={disabled ? 'muted' : 'primary'}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 44,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: radius.sm / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickChar: {
    fontSize: 14,
    lineHeight: 16,
  },
  dash: {
    width: 12,
    height: 2,
    backgroundColor: palette.cream,
    borderRadius: 1,
  },
});
