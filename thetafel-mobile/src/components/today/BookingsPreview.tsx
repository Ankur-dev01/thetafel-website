import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { TodayBooking, TodayBookingStatus } from '@/api';
import { Card, EmptyState } from '@/components/composite';
import { PressableScale, SectionTitle, TimeTile } from '@/components/kit';
import { Button, StatusChip, Text, type Status } from '@/components/primitives';
import { radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { formatTime, minutesUntil, relativeMinutes } from '@/lib/format';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { addDays } from '@/lib/time/restaurantTime';
import { useT } from '@/i18n';

type Props = {
  bookings: TodayBooking[];
  nowIso: string;
  /** Expected bookings on the restaurant's tomorrow; null = unknown. */
  tomorrowCount: number | null;
};

const STATUS_MAP: Record<TodayBookingStatus, Status> = {
  pending: 'pending',
  confirmed: 'confirmed',
  attended: 'seated',
};

/** Still to come today: expected (not yet seated) and not more than 15 min late. */
function remainingToday(bookings: TodayBooking[], now: Date): TodayBooking[] {
  return bookings
    .filter((b) => b.status === 'pending' || b.status === 'confirmed')
    .filter((b) => new Date(b.slot_time).getTime() >= now.getTime() - 15 * 60_000)
    .sort((a, b) => new Date(a.slot_time).getTime() - new Date(b.slot_time).getTime());
}

export function BookingsPreview({ bookings, nowIso, tomorrowCount }: Props) {
  const { t } = useT();
  const { locale, today } = useRestaurantTime();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const now = new Date(nowIso);
  const remaining = remainingToday(bookings, now);
  const upcoming = remaining.slice(0, 4);
  const openDay = (date?: string) =>
    router.push(date ? { pathname: '/bookings', params: { date } } : '/bookings');

  if (upcoming.length === 0) {
    const tomorrowText =
      tomorrowCount === null
        ? null
        : tomorrowCount === 0
          ? t('today_upcoming.tomorrowNone')
          : tomorrowCount === 1
            ? t('today_upcoming.tomorrowOne')
            : t('today_upcoming.tomorrowOther', { count: tomorrowCount });
    const hasTomorrow = (tomorrowCount ?? 0) > 0;
    return (
      <Card>
        <SectionTitle title={t('today_upcoming.title')} onSeeAll={() => openDay()} seeAllLabel={t('today_labels.seeAllBookings')} />
        <EmptyState
          title={t('today_upcoming.nothingMoreToday')}
          description={tomorrowText ?? undefined}
          actionLabel={hasTomorrow ? t('today_upcoming.viewTomorrow') : t('today_upcoming.viewBookings')}
          onAction={() => openDay(hasTomorrow ? addDays(today, 1) : undefined)}
        />
      </Card>
    );
  }

  return (
    <Card padding="sm">
      <View style={styles.header}>
        <SectionTitle
          title={t('today_upcoming.title')}
          countLabel={t('today_upcoming.total', { count: remaining.length })}
          onSeeAll={() => openDay()}
          seeAllLabel={t('today_labels.seeAllBookings')}
        />
      </View>
      <View style={{ gap: spacing.sm }}>
        {upcoming.map((b) => (
          // Redesign: web "Now and next" rows — mono time tile, name, meta, status pill.
          <PressableScale
            key={b.id}
            accessibilityRole="button"
            accessibilityLabel={b.guest_name || t('today_upcoming.guest')}
            scaleTo={0.985}
            onPress={() => router.push(`/bookings/${b.id}`, { withAnchor: true })}
            style={({ pressed }) => [styles.row, { backgroundColor: pressed ? semantic.bg.muted : semantic.bg.subtle }]}>
            <TimeTile time={formatTime(b.slot_time)} style={{ backgroundColor: semantic.bg.elevated }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {b.guest_name || t('today_upcoming.guest')}
              </Text>
              <Text tone="muted" variant="caption" numberOfLines={1}>
                {t('today_upcoming.covers', { count: b.party_size })}
                {b.table_labels.length ? ` · ${t('today_upcoming.table', { tables: b.table_labels.join(', ') })}` : ''}
              </Text>
              <View style={styles.statusLine}>
                <StatusChip status={STATUS_MAP[b.status]} />
                <Text tone="muted" variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {relativeMinutes(minutesUntil(b.slot_time, now), locale)}
                </Text>
              </View>
            </View>
          </PressableScale>
        ))}
      </View>
      <View style={styles.footer}>
        <Button
          label={t("today_labels.seeAllBookings")}
          variant="ghost"
          onPress={() => openDay()}
          fullWidth
        />
      </View>
    </Card>
  );
}

const makeStyles = (_semantic: Semantic) => StyleSheet.create({
  header: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.row,
  },
  footer: {
    paddingTop: spacing.sm,
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
});
