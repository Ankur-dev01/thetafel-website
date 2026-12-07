import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Icon } from '@/components/kit/Icon';
import { Text } from './Text';

type Props = {
  value: boolean | 'indeterminate';
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
  accessibilityLabel?: string;
};

// Redesign: drawn check like the web — ink box (cream in dark) when on, the
// tick pops in; hairline box when off.
export function Checkbox({ value, onValueChange, disabled, label, accessibilityLabel }: Props) {
  const { semantic } = useTheme();
  const checked = value === true;
  const indeterminate = value === 'indeterminate';
  const filled = checked || indeterminate;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: indeterminate ? 'mixed' : checked, disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={() => onValueChange(!checked)}
      hitSlop={8}
      style={styles.row}>
      {({ pressed }) => (
        <>
          <View
            style={[
              styles.box,
              {
                backgroundColor: filled ? semantic.ink.bg : pressed ? semantic.bg.muted : semantic.bg.elevated,
                borderColor: filled ? semantic.ink.bg : semantic.border.strong,
                opacity: disabled ? 0.45 : 1,
                transform: [{ scale: pressed ? 0.92 : 1 }],
              },
            ]}>
            {checked ? (
              <Animated.View entering={ZoomIn.duration(160)}>
                <Icon name="check" size={16} color={semantic.ink.fg} strokeWidth={2.6} />
              </Animated.View>
            ) : indeterminate ? (
              <View style={[styles.dash, { backgroundColor: semantic.ink.fg }]} />
            ) : null}
          </View>
          {label ? (
            <Text style={{ flex: 1 }} tone={disabled ? 'muted' : 'primary'}>
              {label}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dash: { width: 12, height: 2, borderRadius: 1 },
});
