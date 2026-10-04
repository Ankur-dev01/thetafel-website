import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { semantic, spacing } from '@/design-system';

type Props = {
  visible: boolean;
  disabled?: boolean;
  onDismiss: () => void;
  onSettle: () => void;
  onWriteOff: () => void;
};

// Two-choice bottom sheet — Settle vs Write off. Permissions are enforced
// server-side; we surface both and let a FORBIDDEN turn into a toast.
export function TabActionsSheet({
  visible,
  disabled,
  onDismiss,
  onSettle,
  onWriteOff,
}: Props) {
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title="Close tab">
      <View style={{ gap: spacing.md }}>
        <Button
          label="Settle · paid at table"
          onPress={onSettle}
          disabled={disabled}
          fullWidth
        />
        <Button
          label="Write off"
          variant="destructive"
          onPress={onWriteOff}
          disabled={disabled}
          fullWidth
        />
        <View style={styles.hint}>
          <Text tone="muted" variant="caption" style={{ textAlign: 'center' }}>
            No Mollie call is made here. Payment reconciliation runs
            separately in the accounting flow.
          </Text>
        </View>
        <Button label="Cancel" variant="ghost" onPress={onDismiss} fullWidth />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hint: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    paddingTop: spacing.md,
  },
});
