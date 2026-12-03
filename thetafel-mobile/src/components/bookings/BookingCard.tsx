import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Card } from '@/components/composite';
import { Badge, StatusChip, Text, type Status } from '@/components/primitives';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { useT } from '@/i18n';
import { formatEuros, formatTime, relativeMinutes, minutesUntil } from '@/lib/format';
import { BOOKING_SOURCE_LABELS, type BookingStatus, type DayBooking } from '@/lib/bookings/types';

import { DepositChip } from './DepositChip';

const STATUS_MAP: Record<BookingStatus, Status> = {
  pending: 'pending',
  confirmed: 'confirmed',
  attended: 'seated',
  cancelled: 'cancelled',
  no_show: 'no-show',
};

type Props = {
  booking: DayBooking;
  now: Date;
  onPress: () => void;
};

export function BookingCard({ booking, now, onPress }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const { locale } = useRestaurantTime();
  const mins = minutesUntil(booking.slot_time, now);
  const guestLabel = booking.guest_anonymised
    ? 'Anonymous guest'
    : booking.guest_name || 'Guest';
  const source = BOOKING_SOURCE_LABELS[booking.source][locale];
  const tables = booking.table_labels.length
    ? `Table ${booking.table_labels.join(', ')}`
    : 'No table';
  const zone = booking.zone_name ?? '';
  const showRelative =
    booking.status === 'pending' || booking.status === 'confirmed';

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <Card padding="md" style={pressed ? styles.pressed : undefined}>
          <View style={styles.headerRow}>
            <View style={styles.timeCol}>
              <Text variant="h2">{formatTime(booking.slot_time)}</Text>
              {showRelative ? (
                <Text variant="caption" tone="muted">
                  {relativeMinutes(mins, locale)}
                </Text>
              ) : null}
            </View>
            <View style={styles.rightCol}>
              <StatusChip status={STATUS_MAP[booking.status]} />
              {booking.deposit_state === 'pending' ? (
                <View style={{ marginTop: spacing.xs }}>
                  <Badge label={t("misc_fields.depositPending")} tone="neutral" />
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.body}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {guestLabel}
            </Text>
            <Text tone="secondary" variant="caption" numberOfLines={1}>
              {booking.party_size} covers · {tables}
              {zone ? ` · ${zone}` : ''} · {source}
            </Text>
            {booking.guest_note ? (
              <View style={styles.noteWrap}>
                <View style={styles.noteBar} />
                <Text tone="secondary" variant="caption" numberOfLines={2} style={{ flex: 1 }}>
                  {booking.guest_note}
                </Text>
              </View>
            ) : null}
            {booking.deposit ? (
              <DepositChip deposit={booking.deposit} locale={locale} />
            ) : booking.deposit_amount_cents ? (
              <Text tone="muted" variant="caption">
                Deposit {formatEuros(booking.deposit_amount_cents)} ·{' '}
                {booking.deposit_state}
              </Text>
            ) : null}
          </View>
        </Card>
      )}
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  pressed: {
    backgroundColor: semantic.bg.muted,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  timeCol: {
    minWidth: 68,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  body: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  noteWrap: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
    alignItems: 'flex-start',
  },
  noteBar: {
    width: 3,
    borderRadius: 2,
    alignSelf: 'stretch',
    backgroundColor: palette.amber,
  },
});
