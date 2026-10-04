import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { TodayBooking, TodayBookingStatus } from '@/api';
import { Avatar, Card, EmptyState, ListRow } from '@/components/composite';
import { Button, StatusChip, Text, type Status } from '@/components/primitives';
import { semantic, spacing } from '@/design-system';
import { formatTime, minutesUntil, relativeMinutes } from '@/lib/format';

type Props = {
  bookings: TodayBooking[];
  nowIso: string;
};

const STATUS_MAP: Record<TodayBookingStatus, Status> = {
  pending: 'pending',
  confirmed: 'confirmed',
  attended: 'seated',
};

export function BookingsPreview({ bookings, nowIso }: Props) {
  const now = new Date(nowIso);
  const upcoming = bookings
    .filter((b) => {
      const t = new Date(b.slot_time).getTime();
      return t >= now.getTime() - 15 * 60_000; // include just-missed
    })
    .slice(0, 4);

  if (upcoming.length === 0) {
    return (
      <Card>
        <SectionHeader
          title="Upcoming bookings"
          count={0}
          onSeeAll={() => router.push('/bookings')}
        />
        <EmptyState
          title="No bookings ahead"
          description="Nothing on the timeline until the next service."
          actionLabel="View bookings"
          onAction={() => router.push('/bookings')}
        />
      </Card>
    );
  }

  return (
    <Card padding="none">
      <View style={styles.header}>
        <SectionHeader
          title="Upcoming bookings"
          count={bookings.length}
          onSeeAll={() => router.push('/bookings')}
        />
      </View>
      {upcoming.map((b, i) => (
        <View key={b.id}>
          <ListRow
            leading={<Avatar name={b.guest_name || '·'} tone="amber" />}
            title={b.guest_name || 'Guest'}
            subtitle={`${formatTime(b.slot_time)} · ${b.party_size} covers${
              b.table_labels.length ? ` · table ${b.table_labels.join(', ')}` : ''
            }`}
            meta={relativeMinutes(minutesUntil(b.slot_time, now))}
            trailing={<StatusChip status={STATUS_MAP[b.status]} />}
            onPress={() => router.push(`/bookings/${b.id}`)}
          />
          {i < upcoming.length - 1 ? <View style={styles.divider} /> : null}
        </View>
      ))}
      <View style={styles.footer}>
        <Button
          label="See all bookings"
          variant="ghost"
          onPress={() => router.push('/bookings')}
          fullWidth
        />
      </View>
    </Card>
  );
}

function SectionHeader({
  title,
  count,
  onSeeAll,
}: {
  title: string;
  count: number;
  onSeeAll: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text variant="h3">{title}</Text>
      {count > 0 ? (
        <Text tone="muted" variant="caption" onPress={onSeeAll}>
          {count} total
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
