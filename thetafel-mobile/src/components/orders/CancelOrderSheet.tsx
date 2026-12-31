import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';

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
  const { t } = useT();
  const [reason, setReason] = useState('');

  // Reset the draft reason on the open edge.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) setReason('');
  }, [visible]);

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t("sheets_more.cancelOrderTitle")}
      subtitle={t("sheets_more.cancelOrderSubtitle")}
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        <Input
          label={t('sheet_text.cancelReason', { max: MAX })}
          placeholder={t('sheet_text.cancelPlaceholder')}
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
            label={t("orders_fields.keepOrder")}
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            fullWidth
          />
          <Button
            label={submitting ? t('sheet_text.cancelling') : t('sheet_text.cancelOrder')}
            variant="destructive"
            onPress={() => {
              const trimmed = reason.trim();
              void onConfirm(trimmed.length > 0 ? trimmed : undefined);
            }}
            loading={submitting}
            fullWidth
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Stacked: these labels are too long to sit side by side. The action comes
  // first, "keep" sits at the bottom.
  actions: {
    flexDirection: 'column-reverse',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
