import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { spacing } from '@/design-system';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  onConfirm: (reason: string | undefined) => Promise<void> | void;
  submitting?: boolean;
};

const MAX_REASON = 500;

// Bottom sheet for capturing an optional cancellation reason before hitting
// POST /api/dashboard/bookings/[id]/cancel. Server accepts a missing body
// too; we let the operator submit without a reason.
export function CancelReasonSheet({
  visible,
  onDismiss,
  onConfirm,
  submitting,
}: Props) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (visible) setReason('');
  }, [visible]);

  async function handleConfirm() {
    const trimmed = reason.trim();
    await onConfirm(trimmed.length > 0 ? trimmed : undefined);
  }

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title="Cancel booking"
      subtitle="This can't be undone. The guest will be notified."
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        <Input
          label={`Reason (optional, max ${MAX_REASON})`}
          placeholder="e.g. Guest called to cancel"
          value={reason}
          onChangeText={(t) => setReason(t.slice(0, MAX_REASON))}
          multiline
          numberOfLines={4}
          editable={!submitting}
        />
        <Text tone="muted" variant="caption">
          {reason.trim().length} / {MAX_REASON}
        </Text>
        <View style={styles.actions}>
          <Button
            label="Keep booking"
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            style={{ flex: 1 }}
          />
          <Button
            label={submitting ? 'Cancelling…' : 'Cancel booking'}
            variant="destructive"
            onPress={handleConfirm}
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
