import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';

import { radius, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Icon } from '@/components/kit/Icon';
import { Button, type ButtonVariant } from '../primitives/Button';
import { Text } from '../primitives/Text';

type Props = {
  visible: boolean;
  variant?: 'info' | 'confirm' | 'destructive';
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onDismiss: () => void;
};

// Centred dialog (redesign): cream card that springs in, condensed caps
// title, stacked full-width pill buttons. Destructive dialogs lead with a
// red alert mark.
export function Dialog({ visible, variant = 'info', title, message, confirmLabel = 'OK', cancelLabel, onConfirm, onDismiss }: Props) {
  const { semantic } = useTheme();
  const confirmVariant: ButtonVariant = variant === 'destructive' ? 'destructive' : 'primary';

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={[styles.backdrop, { backgroundColor: semantic.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} />
        <Animated.View
          entering={ZoomIn.springify().damping(18).stiffness(240)}
          style={[styles.card, { backgroundColor: semantic.bg.default }]}
          accessibilityViewIsModal
          accessibilityRole="alert">
          {variant === 'destructive' ? (
            <View style={[styles.mark, { backgroundColor: semantic.tone.danger.bg }]}>
              <Icon name="alert" size={22} color={semantic.status.danger} strokeWidth={2} />
            </View>
          ) : null}
          <Text variant="h1">{title}</Text>
          {message ? (
            <Text tone="secondary" style={{ marginTop: spacing.sm }}>
              {message}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button label={confirmLabel} variant={confirmVariant} onPress={onConfirm} fullWidth />
            {cancelLabel ? <Button label={cancelLabel} variant="ghost" onPress={onDismiss} fullWidth /> : null}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 420, borderRadius: radius.block, padding: spacing.xl },
  mark: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.base },
  actions: { gap: spacing.sm, marginTop: spacing.xl },
});
