import { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { radius, shadow, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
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

export function Dialog({
  visible,
  variant = 'info',
  title,
  message,
  confirmLabel = 'OK',
  cancelLabel,
  onConfirm,
  onDismiss,
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const confirmVariant: ButtonVariant =
    variant === 'destructive'
      ? 'destructive'
      : variant === 'confirm'
        ? 'primary'
        : 'primary';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
      statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <Pressable
          style={styles.card}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
          accessibilityRole="alert">
          <Text variant="h2">{title}</Text>
          {message ? (
            <Text tone="secondary" style={{ marginTop: spacing.sm }}>
              {message}
            </Text>
          ) : null}
          <View style={styles.actions}>
            {cancelLabel ? (
              <Button
                label={cancelLabel}
                variant="ghost"
                onPress={onDismiss}
                style={{ flex: 1 }}
              />
            ) : null}
            <Button
              label={confirmLabel}
              variant={confirmVariant}
              onPress={onConfirm}
              style={{ flex: 1 }}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,13,8,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: semantic.bg.elevated,
    borderRadius: radius.card,
    padding: spacing.xl,
    ...shadow.sheet,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
});
