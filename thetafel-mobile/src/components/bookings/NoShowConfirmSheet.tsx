// Confirm sheet for `POST /api/dashboard/bookings/{id}/no-show`.
//
// When the booking has a paid deposit (contract §5), the subtitle is
// replaced by the verbatim "the deposit stays with the restaurant" copy
// so staff see exactly what will happen to the guest's money before they
// confirm — matches the website's dialog wording.

import { StyleSheet, View } from 'react-native';

import { Card, Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { formatMoneyCents, useT } from '@/i18n';
import type { DepositObject } from '@/lib/bookings/types';

type Props = {
  visible: boolean;
  deposit?: DepositObject;
  submitting?: boolean;
  onDismiss: () => void;
  onConfirm: () => Promise<void> | void;
};

export function NoShowConfirmSheet({
  visible,
  deposit,
  submitting,
  onDismiss,
  onConfirm,
}: Props) {
  const { t } = useT();
  const hasPaidDeposit = deposit?.status === 'paid' && deposit.amount_cents > 0;

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t('bookings_dialog.noShowTitle')}
      subtitle={t('bookings_dialog.noShowSubtitle')}
      dismissible={!submitting}>
      <View style={{ gap: spacing.base }}>
        {hasPaidDeposit ? (
          <Card style={styles.notice}>
            <Text>
              {t('bookings_dialog.noShowPaidDeposit', {
                amount: formatMoneyCents(deposit!.amount_cents),
              })}
            </Text>
          </Card>
        ) : null}
        <View style={styles.actions}>
          <Button
            label={t('bookings_dialog.noShowKeep')}
            variant="ghost"
            onPress={onDismiss}
            disabled={submitting}
            style={{ flex: 1 }}
          />
          <Button
            label={submitting ? t('bookings_dialog.noShowSubmitting') : t('bookings_dialog.noShowConfirm')}
            variant="destructive"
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
  },
});
