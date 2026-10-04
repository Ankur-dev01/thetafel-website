import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { semantic, spacing } from '@/design-system';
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
  if (!booking) return null;
  const canSeat = canMarkSeated(booking);
  const canNoShow = canMarkNoShow(booking, now);
  const canCancelIt = canCancel(booking);
  const noShowHint = noShowGraceReason(booking, now);

  return (
    <Sheet visible={visible} onDismiss={onDismiss} title="Actions">
      <View style={{ gap: spacing.md }}>
        {canSeat ? (
          <Button
            label={submitting === 'attend' ? 'Seating…' : 'Mark seated'}
            onPress={onAttend}
            loading={submitting === 'attend'}
            fullWidth
          />
        ) : null}

        {booking.status === 'confirmed' ? (
          <View>
            <Button
              label={submitting === 'noShow' ? 'Marking…' : 'Mark no-show'}
              variant="secondary"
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
                {noShowHint}
              </Text>
            ) : null}
          </View>
        ) : null}

        {canCancelIt ? (
          <Button
            label="Cancel booking"
            variant="destructive"
            onPress={onCancel}
            disabled={submitting !== null}
            fullWidth
          />
        ) : null}

        <View style={styles.deferred}>
          <Text tone="muted" variant="caption" style={{ textAlign: 'center' }}>
            Assign table and Edit arrive in Phase 6.1.
          </Text>
        </View>

        <Button label="Close" variant="ghost" onPress={onDismiss} fullWidth />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  deferred: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    paddingTop: spacing.md,
  },
});
