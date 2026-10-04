import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Sheet } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';

const MAX = 500;

type Props = {
  visible: boolean;
  submitting?: boolean;
  onDismiss: () => void;
  onConfirm: (reason: string | undefined) => Promise<void> | void;
};

export function RefundOrderSheet({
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
      title="Refund order"
      subtitle="Owner-only. Marker action — no money moves from here."
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        <Card style={styles.notice}>
          <Text variant="overline" tone="muted">
            HOW REFUND WORKS
          </Text>
          <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
            Marks the order refunded; payment reconciliation happens
            separately. This does not contact Mollie or issue a refund on the
            payment provider — the accounting flow closes the loop.
          </Text>
        </Card>

        <Input
          label={`Reason (optional, max ${MAX})`}
          placeholder="e.g. Guest complaint, wrong item served"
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
            label={submitting ? 'Refunding…' : 'Refund'}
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
  notice: {
    backgroundColor: palette.amberLight,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
