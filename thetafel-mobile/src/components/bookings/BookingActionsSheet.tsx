import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import {
  canCancel,
  canMarkNoShow,
  canMarkSeated,
  noShowGraceReason,
} from '@/lib/bookings/eligibility';
import type { DayBooking } from '@/lib/bookings/types';

type Props = {
  visible: boolean;
  booking: DayBooking | null;
  now?: Date;
  submitting: 'attend' | 'noShow' | null;
  onDismiss: () => void;
  onAttend: () => void;
  onNoShow: () => void;
  onCancel: () => void;
};

export function BookingActionsSheet({
  visible,
  booking,
  now = new Date(),
  submitting,
  onDismiss,
  onAttend,
  onNoShow,
  onCancel,
}: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  if (!booking) return null;
  const canSeat = canMarkSeated(booking);
  const canNoShow = canMarkNoShow(booking, now);
  const canCancelIt = canCancel(booking);
  const noShowHint = noShowGraceReason(booking, now);

  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={t("sheets.actionsTitle")}>
      <View style={{ gap: spacing.md }}>
        {canSeat ? (
          <Button
            label={submitting === 'attend' ? t('sheets.seating') : t('sheets.markSeated')}
            icon="check"
            size="lg"
            onPress={onAttend}
            loading={submitting === 'attend'}
            fullWidth
          />
        ) : null}

        {booking.status === 'confirmed' ? (
          <View>
            <Button
              label={submitting === 'noShow' ? t('sheets.marking') : t('sheets.markNoShow')}
              variant="secondary"
              icon="eyeOff"
              size="lg"
              onPress={onNoShow}
              disabled={!canNoShow || submitting !== null}
              loading={submitting === 'noShow'}
              fullWidth
            />
            {noShowHint ? (
              <Text
                tone="muted"
                variant="caption"
                style={{ marginTop: spacing.xs, textAlign: 'center' }}>
                {t(noShowHint.key, noShowHint.values)}
              </Text>
            ) : null}
          </View>
        ) : null}

        {canCancelIt ? (
          <Button
            label={t("bookings_fields.cancelBooking")}
            variant="destructive"
            icon="close"
            size="lg"
            onPress={onCancel}
            disabled={submitting !== null}
            fullWidth
          />
        ) : null}

        <View style={styles.deferred}>
          <Text tone="muted" variant="caption" style={{ textAlign: 'center' }}>
            {t('sheets.assignTableNotYet')}
          </Text>
        </View>

        <Button label={t("common.close")} variant="ghost" onPress={onDismiss} fullWidth />
      </View>
    </Sheet>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  deferred: {
    padding: spacing.md,
    borderRadius: 18,
    backgroundColor: semantic.bg.muted,
  },
});
