import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Icon, type IconName } from '@/components/kit/Icon';
import { Button } from '../primitives/Button';
import { Text } from '../primitives/Text';

type Props = {
  icon?: React.ReactNode;
  /** Kit icon for the disc (default: a cloche). */
  iconName?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

// Empty state (redesign): a peach disc with a drawn icon, condensed caps
// title, calm copy. Rises in gently.
export function EmptyState({ icon, iconName = 'orders', title, description, actionLabel, onAction }: Props) {
  const { semantic } = useTheme();
  return (
    <Animated.View entering={FadeInDown.duration(320)} style={styles.wrap}>
      <View style={[styles.disc, { backgroundColor: semantic.tone.peach.bg }]}>
        {icon ?? <Icon name={iconName} size={30} color="#101010" strokeWidth={1.8} />}
      </View>
      <Text variant="h2" style={styles.center}>
        {title}
      </Text>
      {description ? (
        <Text tone="muted" style={[styles.center, { maxWidth: 320 }]}>
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={{ marginTop: spacing.base }} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm },
  disc: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  center: { textAlign: 'center' },
});
