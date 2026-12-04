// "Alle" view of the Bookings tab (APP-9): every booking across days, grouped
// under date headers in the RESTAURANT's timezone (never the phone's), with
// Komend / Eerder, a status filter, a server-side search and infinite scroll.

import { router } from 'expo-router';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  View,
} from 'react-native';

import { Card, EmptyState, ErrorState } from '@/components/composite';
import { Input, Text } from '@/components/primitives';
import { fontFamily, palette, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import type { AllBookingsState } from '@/hooks/useAllBookings';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { useT } from '@/i18n';
import type { DayBooking } from '@/lib/bookings/types';
import { civilDateIn, formatCivilDate, relativeDay } from '@/lib/time/restaurantTime';

import { BookingCard } from './BookingCard';

/** Real booking_status values, in the order a host thinks about them. */
const STATUS_FILTERS = ['pending', 'confirmed', 'attended', 'cancelled', 'no_show'] as const;

type Section = { key: string; title: string; data: DayBooking[] };

type Props = { list: AllBookingsState };

export function AllBookingsView({ list }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const { timeZone, locale, today } = useRestaurantTime();
  const bottomInset = useBottomContentInset();
  // Re-stamp `now` whenever a fetch lands (relative labels on the cards).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [list.fetchedAt]);

  const sections = useMemo<Section[]>(() => {
    const out: Section[] = [];
    for (const b of list.bookings) {
      const civil = civilDateIn(b.slot_time, timeZone);
      let section = out[out.length - 1];
      if (!section || section.key !== civil) {
        const rel = relativeDay(civil, today);
        const title = rel ? t(`bookings.day.${rel}`) : formatCivilDate(civil, locale, 'short');
        section = { key: civil, title, data: [] };
        out.push(section);
      }
      section.data.push(b);
    }
    return out;
  }, [list.bookings, timeZone, today, locale, t]);

  const { scope, status, search } = list.filters;
  const filtered = status != null || search.trim().length > 0;

  const header = (
    <View style={styles.controls}>
      <Input
        value={search}
        onChangeText={list.setSearch}
        placeholder={t('bookings.all.searchPlaceholder')}
        accessibilityLabel={t('bookings.all.searchPlaceholder')}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Chip label={t('bookings.all.upcoming')} active={scope === 'upcoming'} onPress={() => list.setScope('upcoming')} styles={styles} />
        <Chip label={t('bookings.all.past')} active={scope === 'past'} onPress={() => list.setScope('past')} styles={styles} />
        <View style={styles.chipDivider} />
        <Chip label={t('bookings.all.status.all')} active={status == null} onPress={() => list.setStatus(null)} styles={styles} />
        {STATUS_FILTERS.map((s) => (
          <Chip
            key={s}
            label={t(`bookings.all.status.${s}`)}
            active={status === s}
            onPress={() => list.setStatus(status === s ? null : s)}
            styles={styles}
          />
        ))}
      </ScrollView>
    </View>
  );

  let empty: React.ReactNode = null;
  if (list.loading) {
    empty = <ActivityIndicator color={palette.amber} style={styles.spinner} />;
  } else if (list.error) {
    empty = (
      <Card>
        <ErrorState title={t('bookings.errorTitle')} message={t('bookings.all.errorBody')} onRetry={list.refresh} />
      </Card>
    );
  } else {
    const titleKey = filtered
      ? 'bookings.all.emptyFilteredTitle'
      : scope === 'upcoming'
        ? 'bookings.all.emptyUpcomingTitle'
        : 'bookings.all.emptyPastTitle';
    const descKey = filtered ? 'bookings.all.emptyFilteredBody' : 'bookings.all.emptyBody';
    empty = (
      <Card>
        <EmptyState title={t(titleKey)} description={t(descKey)} />
      </Card>
    );
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={(b) => b.id}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ListEmptyComponent={<View style={styles.emptyWrap}>{empty}</View>}
      renderSectionHeader={({ section }) => (
        <Text variant="overline" tone="muted" style={styles.sectionTitle}>
          {section.title} · {section.data.length}
        </Text>
      )}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <BookingCard booking={item} now={now} onPress={() => router.push(`/bookings/${item.id}`)} />
        </View>
      )}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        list.loadingMore ? <ActivityIndicator color={palette.amber} style={styles.spinner} /> : null
      }
      contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={list.refreshing}
          onRefresh={list.refresh}
          tintColor={palette.amber}
          colors={[palette.amber]}
        />
      }
    />
  );
}

type ChipProps = {
  label: string;
  active: boolean;
  onPress: () => void;
  styles: ReturnType<typeof makeStyles>;
};

function Chip({ label, active, onPress, styles }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active ? styles.chipTextActive : styles.chipTextIdle]}>{label}</Text>
    </Pressable>
  );
}

// Chip shape copied from BookingFilterChips so both views match.
const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    body: {
      paddingHorizontal: spacing.lg,
      flexGrow: 1,
    },
    controls: {
      gap: spacing.sm,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    chipRow: {
      gap: spacing.sm,
      alignItems: 'center',
      paddingVertical: spacing.xs,
    },
    chipDivider: {
      width: 1,
      height: 20,
      backgroundColor: semantic.border.default,
      marginHorizontal: spacing.xs,
    },
    chip: {
      paddingHorizontal: spacing.base,
      paddingVertical: spacing.sm,
      borderRadius: radius.pill,
      backgroundColor: semantic.bg.muted,
      borderWidth: 1,
      borderColor: semantic.border.default,
    },
    chipActive: {
      backgroundColor: palette.amber,
      borderColor: palette.amber,
    },
    chipText: {
      fontFamily: fontFamily.bodyMedium,
      fontSize: 13,
    },
    chipTextActive: {
      color: palette.cream,
    },
    // Theme text colour so idle chips stay readable in dark mode.
    chipTextIdle: {
      color: semantic.text.primary,
    },
    sectionTitle: {
      paddingHorizontal: spacing.xs,
      paddingTop: spacing.lg,
      paddingBottom: spacing.sm,
    },
    row: {
      paddingBottom: spacing.md,
    },
    emptyWrap: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingVertical: spacing.xl,
    },
    spinner: {
      paddingVertical: spacing.xl,
    },
  });
