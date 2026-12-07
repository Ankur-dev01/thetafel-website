import { StyleSheet, View } from 'react-native';

import { Card, Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { formatEuros } from '@/lib/format';
import { useT } from '@/i18n';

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
  const { t } = useT();
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t("sheets.settleTitle")}
      subtitle={t("sheets.settleSubtitle")}
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        <Card variant="well">
          <Text variant="overline" tone="muted">
            {t('sheet_text.amountToSettle')}
          </Text>
          <Text variant="numL" style={{ marginTop: spacing.sm, fontSize: 34, lineHeight: 40 }}>
            {formatEuros(totalCents)}
          </Text>
          <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
            {t('sheet_text.settleNote')}
          </Text>
        </Card>

        <View style={styles.actions}>
          <Button
            label={t("tabs_fields.keepTabOpen")}
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            style={{ flex: 1 }}
          />
          <Button
            label={submitting ? t('sheet_text.settling') : t('sheet_text.settle')}
            icon="check"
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
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
