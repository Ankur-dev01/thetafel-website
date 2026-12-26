import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Input, Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { formatEuros } from '@/lib/format';
import { useT } from '@/i18n';

const MAX = 500;

type Props = {
  visible: boolean;
  totalCents: number;
  submitting?: boolean;
  serverReasonError?: boolean;
  onDismiss: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
};

// Write-off with server-required reason. Client-side trim + non-empty +
// ≤ 500 guard mirrors the server rules (`reason_required` at 400 otherwise).
export function WriteOffTabSheet({
  visible,
  totalCents,
  submitting,
  serverReasonError,
  onDismiss,
  onConfirm,
}: Props) {
  const { t } = useT();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  // Reset draft fields on the open edge.
  useEffect(() => {
    if (visible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReason('');
      setTouched(false);
    }
  }, [visible]);

  const trimmed = reason.trim();
  const invalid = trimmed.length === 0;
  const showError =
    (touched && invalid) || (serverReasonError && !submitting);

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t("sheets.writeOffTitle")}
      subtitle={t("sheets.writeOffSubtitle")}
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        <View style={styles.total}>
          <Text tone="secondary">{t("inline_text.amountToWriteOff")}</Text>
          <Text variant="numL">{formatEuros(totalCents)}</Text>
        </View>

        <Input
          label={t('sheet_text.writeOffReason', { max: MAX })}
          placeholder={t('sheet_text.writeOffPlaceholder')}
          value={reason}
          onChangeText={(t) => setReason(t.slice(0, MAX))}
          onBlur={() => setTouched(true)}
          multiline
          numberOfLines={4}
          editable={!submitting}
          error={showError ? t('sheet_text.writeOffRequired') : undefined}
        />
        <Text tone="muted" variant="caption">
          {trimmed.length} / {MAX}
        </Text>

        <View style={styles.actions}>
          <Button
            label={t("common.cancel")}
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            style={{ flex: 1 }}
          />
          <Button
            label={submitting ? t('tabs_ui.writingOff') : t('tabs_fields.writeOff')}
            variant="destructive"
            onPress={() => {
              setTouched(true);
              if (invalid) return;
              void onConfirm(trimmed);
            }}
            loading={submitting}
            disabled={invalid || submitting}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  total: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
