import { StyleSheet, View } from 'react-native';

import { Card, Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { formatEuros } from '@/lib/format';

type Props = {
  visible: boolean;
  totalCents: number;
  submitting?: boolean;
  onDismiss: () => void;
  onConfirm: () => Promise<void> | void;
};

// Paid-at-table settlement. No reason field — server accepts none.
// Copy mirrors the website warning: no Mollie call, non-terminal orders
// on this tab are cascaded to `completed` server-side.
export function SettleTabSheet({
  visible,
  totalCents,
  submitting,
  onDismiss,
  onConfirm,
}: Props) {
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title="Settle · paid at table"
      subtitle="Confirms the guest paid at the table. All non-terminal orders on this tab are marked completed."
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        <Card style={styles.notice}>
          <Text variant="overline" tone="muted">
            AMOUNT TO SETTLE
          </Text>
          <Text variant="displayL" style={{ marginTop: spacing.xs }}>
            {formatEuros(totalCents)}
          </Text>
          <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
            No Mollie call is made here — payment reconciliation runs
            separately.
          </Text>
        </Card>

        <View style={styles.actions}>
          <Button
            label="Keep tab open"
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            style={{ flex: 1 }}
          />
          <Button
            label={submitting ? 'Settling…' : 'Settle'}
            onPress={() => void onConfirm()}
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
