import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Pill, PressableScale, TimeTile } from '@/components/kit';
import { StatusChip, Text, type Status } from '@/components/primitives';
import { radius, spacing, type Semantic } from '@/design-system';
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

// Redesign: a booking is a white row card — mono time tile on the left,
// guest + meta in the middle, status pill on the right. Cancelled and
// no-show rows dim their time so the live service stands out.
export function BookingCard({ booking, now, onPress }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const { locale } = useRestaurantTime();
  const mins = minutesUntil(booking.slot_time, now);
  const guestLabel = booking.guest_anonymised
    ? t('bookings.card.anonymous')
    : booking.guest_name || t('today_upcoming.guest');
  const source = BOOKING_SOURCE_LABELS[booking.source][locale];
  const tables = booking.table_labels.length
    ? t('today_upcoming.table', { tables: booking.table_labels.join(', ') })
    : t('bookings.card.noTable');
  const zone = booking.zone_name ?? '';
  const live = booking.status === 'pending' || booking.status === 'confirmed';
  const dim = booking.status === 'cancelled' || booking.status === 'no_show';

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${formatTime(booking.slot_time)} ${guestLabel}`}
      scaleTo={0.985}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: pressed ? semantic.bg.muted : semantic.bg.elevated },
      ]}>
      <View style={styles.headerRow}>
        <TimeTile time={formatTime(booking.slot_time)} dim={dim} />
        <View style={styles.main}>
          <Text variant="bodyStrong" numberOfLines={1} style={dim ? { color: semantic.text.muted } : null}>
            {guestLabel}
          </Text>
          {/* Two lines: with large text the table number was cut off. */}
          <Text tone="muted" variant="caption" numberOfLines={2}>
            {t('today_upcoming.covers', { count: booking.party_size })} · {tables}
            {zone ? ` · ${zone}` : ''}
          </Text>
          <Text tone="muted" variant="caption" numberOfLines={1}>
            {source}
            {live ? ` · ${relativeMinutes(mins, locale)}` : ''}
          </Text>
        </View>
        <View style={styles.rightCol}>
          <StatusChip status={STATUS_MAP[booking.status]} />
          {booking.deposit_state === 'pending' ? (
            <Pill tone="attention" size="sm" icon="euro">
              {t('misc_fields.depositPending')}
            </Pill>
          ) : null}
        </View>
      </View>

      {booking.guest_note || booking.deposit || booking.deposit_amount_cents ? (
        <View style={styles.extra}>
          {booking.guest_note ? (
            <View style={styles.note}>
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
              {t('bookings.card.deposit', {
                amount: formatEuros(booking.deposit_amount_cents),
                state: t(`orders.deposit.${booking.deposit_state}`, { defaultValue: String(booking.deposit_state) }),
              })}
            </Text>
          ) : null}
        </View>
      ) : null}
    </PressableScale>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  card: {
    borderRadius: radius.row,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderWidth: 1,
    borderColor: semantic.border.default,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  main: {
    flex: 1,
    gap: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  extra: {
    marginTop: spacing.sm,
    marginLeft: 64 + spacing.md,
    gap: spacing.sm,
  },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: semantic.accent.secondaryTint,
  },
  noteBar: {
    width: 3,
    borderRadius: 2,
    alignSelf: 'stretch',
    backgroundColor: semantic.accent.primary,
  },
});
