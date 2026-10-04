import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { spacing } from '@/design-system';

const MAX = 500;

type Props = {
  visible: boolean;
  submitting?: boolean;
  onDismiss: () => void;
  onConfirm: (reason: string | undefined) => Promise<void> | void;
};

export function CancelOrderSheet({
  visible,
  submitting,
  onDismiss,
  onConfirm,
}: Props) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (visible) setReason('');
  }, [visible]);

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title="Cancel order"
      subtitle="This can't be undone. No Mollie call is made here — money movement is reconciled separately."
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        <Input
          label={`Reason (optional, max ${MAX})`}
          placeholder="e.g. Kitchen closed, item out of stock"
          value={reason}
          onChangeText={(t) => setReason(t.slice(0, MAX))}
          multiline
          numberOfLines={4}
          editable={!submitting}
        />
        <Text tone="muted" variant="caption">
          {reason.trim().length} / {MAX}
        </Text>
        <View style={styles.actions}>
          <Button
            label="Keep order"
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            style={{ flex: 1 }}
          />
          <Button
            label={submitting ? 'Cancelling…' : 'Cancel order'}
            variant="destructive"
            onPress={() => {
              const trimmed = reason.trim();
              void onConfirm(trimmed.length > 0 ? trimmed : undefined);
            }}
            loading={submitting}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
