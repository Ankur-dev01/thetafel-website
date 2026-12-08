// Floating action button (redesign): orange disc with an ink drawn icon,
// ringed in the sheet colour so it reads as cut out of the page. Springs in
// on mount and squeezes on press.

import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

type Props = {
  icon?: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export function Fab({ icon = 'plus', accessibilityLabel, onPress, style }: Props) {
  const { semantic } = useTheme();
  return (
    <Animated.View entering={ZoomIn.springify().damping(16)} style={[styles.wrap, style]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        scaleTo={0.9}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: pressed ? semantic.accent.primaryPressed : semantic.accent.primary,
            borderColor: semantic.bg.default,
          },
        ]}>
        <Icon name={icon} size={28} strokeWidth={2.2} color={semantic.accent.onAccent} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: spacing.lg, bottom: spacing.xl },
  fab: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
