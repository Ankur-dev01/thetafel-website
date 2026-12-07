// Filter pill (redesign): the rounded filter chips above every list.
// Inactive = card surface with a mono count bubble; active = ink (cream in
// dark mode) with an orange count bubble. Same look as the web FilterPill.

import { StyleSheet, View } from 'react-native';

import { fontFamily } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from '@/components/primitives/Text';

import { PressableScale } from './PressableScale';

type Props = {
  label: string;
  active: boolean;
  count?: number | null;
  onPress: () => void;
  accessibilityLabel?: string;
};

export function FilterPill({ label, active, count, onPress, accessibilityLabel }: Props) {
  const { semantic } = useTheme();
  const bg = active ? semantic.ink.bg : semantic.bg.elevated;
  const fg = active ? semantic.ink.fg : semantic.text.primary;
  const showCount = typeof count === 'number';
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: pressed && !active ? semantic.bg.muted : bg,
          borderColor: active ? bg : semantic.border.default,
          paddingRight: showCount ? 6 : 16,
        },
      ]}>
      <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
      {showCount ? (
        <View
          style={[
            styles.count,
            {
              backgroundColor: active ? semantic.accent.primary : semantic.bg.muted,
            },
          ]}>
          <Text
            style={[
              styles.countText,
              { color: active ? semantic.accent.onAccent : semantic.text.secondary },
            ]}>
            {count}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingLeft: 16,
    borderRadius: 999,
    borderWidth: 1,
  },
  label: { fontFamily: fontFamily.bodyMedium, fontSize: 15, lineHeight: 20 },
  count: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 8,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: fontFamily.monoMedium, fontSize: 13, lineHeight: 16 },
});
