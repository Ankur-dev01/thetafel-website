// Choice pills (redesign): an equal-width row of options, one selected.
// Selected = ink (cream in dark mode) with a drawn icon; others sit on the
// card surface. Used for theme and language pickers.

import { StyleSheet, View } from 'react-native';

import { fontFamily, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from '@/components/primitives/Text';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

type Option<T extends string> = { value: T; label: string; icon?: IconName };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (next: T) => void;
};

export function ChoicePills<T extends string>({ options, value, onChange }: Props<T>) {
  const { semantic } = useTheme();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((opt) => {
        const active = opt.value === value;
        const fg = active ? semantic.ink.fg : semantic.text.primary;
        return (
          <PressableScale
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active, checked: active }}
            accessibilityLabel={opt.label}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [
              styles.pill,
              {
                backgroundColor: active ? semantic.ink.bg : pressed ? semantic.bg.muted : semantic.bg.default,
                borderColor: active ? semantic.ink.bg : semantic.border.default,
              },
            ]}>
            {opt.icon ? <Icon name={opt.icon} size={17} color={fg} /> : null}
            <Text numberOfLines={1} style={[styles.label, { color: fg }]}>
              {opt.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
  },
  label: { fontFamily: fontFamily.bodySemibold, fontSize: 14 },
});
