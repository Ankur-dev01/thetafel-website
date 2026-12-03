import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { TodayBooking, TodayBookingStatus } from '@/api';
import { Avatar, Card, EmptyState, ListRow } from '@/components/composite';
import { Button, StatusChip, Text, type Status } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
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
        <SectionHeader
          title={t('today_upcoming.title')}
          countLabel={null}
          onSeeAll={() => openDay()}
        />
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
    <Card padding="none">
      <View style={styles.header}>
        <SectionHeader
          title={t('today_upcoming.title')}
          countLabel={t('today_upcoming.total', { count: remaining.length })}
          onSeeAll={() => openDay()}
        />
      </View>
      {upcoming.map((b, i) => (
        <View key={b.id}>
          <ListRow
            leading={<Avatar name={b.guest_name || '·'} tone="amber" />}
            title={b.guest_name || t('today_upcoming.guest')}
            subtitle={`${formatTime(b.slot_time)} · ${t('today_upcoming.covers', { count: b.party_size })}${
              b.table_labels.length ? ` · ${t('today_upcoming.table', { tables: b.table_labels.join(', ') })}` : ''
            }`}
            meta={relativeMinutes(minutesUntil(b.slot_time, now), locale)}
            trailing={<StatusChip status={STATUS_MAP[b.status]} />}
            onPress={() => router.push(`/bookings/${b.id}`)}
          />
          {i < upcoming.length - 1 ? <View style={styles.divider} /> : null}
        </View>
      ))}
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

function SectionHeader({
  title,
  countLabel,
  onSeeAll,
}: {
  title: string;
  countLabel: string | null;
  onSeeAll: () => void;
}) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <View style={styles.sectionHeader}>
      <Text variant="h3">{title}</Text>
      {countLabel ? (
        <Text tone="muted" variant="caption" onPress={onSeeAll}>
          {countLabel}
        </Text>
      ) : null}
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginHorizontal: spacing.base,
  },
  footer: {
    padding: spacing.md,
  },
});
