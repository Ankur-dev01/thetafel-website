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
import { FilterPill, Icon, SectionTitle } from '@/components/kit';
import { Input } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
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
        leadingIcon={<Icon name="search" size={20} color={semantic.text.muted} />}
        trailingIcon={
          // Android has no built-in clear button (clearButtonMode is iOS-only).
          search.length > 0 ? (
            <Pressable
              onPress={() => list.setSearch('')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('bookings.all.clearSearch')}>
              <Icon name="close" size={18} color={semantic.text.muted} />
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <FilterPill label={t('bookings.all.upcoming')} active={scope === 'upcoming'} onPress={() => list.setScope('upcoming')} />
        <FilterPill label={t('bookings.all.past')} active={scope === 'past'} onPress={() => list.setScope('past')} />
        <View style={styles.chipDivider} />
        <FilterPill label={t('bookings.all.status.all')} active={status == null} onPress={() => list.setStatus(null)} />
        {STATUS_FILTERS.map((s) => (
          <FilterPill
            key={s}
            label={t(`bookings.all.status.${s}`)}
            active={status === s}
            onPress={() => list.setStatus(status === s ? null : s)}
          />
        ))}
      </ScrollView>
    </View>
  );

  let empty: React.ReactNode = null;
  if (list.loading) {
    empty = <ActivityIndicator color={semantic.accent.primary} style={styles.spinner} />;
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
        <View style={styles.sectionTitle}>
          <SectionTitle title={section.title} count={section.data.length} />
        </View>
      )}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <BookingCard booking={item} now={now} onPress={() => router.push(`/bookings/${item.id}`)} />
        </View>
      )}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        list.loadingMore ? <ActivityIndicator color={semantic.accent.primary} style={styles.spinner} /> : null
      }
      contentContainerStyle={[styles.body, { paddingBottom: bottomInset + 80 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={list.refreshing}
          onRefresh={list.refresh}
          tintColor={semantic.accent.primary}
          colors={[semantic.accent.primary]}
          progressBackgroundColor={semantic.bg.elevated}
        />
      }
    />
  );
}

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
      height: 28,
      backgroundColor: semantic.border.default,
      marginHorizontal: spacing.xs,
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
