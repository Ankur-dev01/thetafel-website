import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Card, ErrorState, useToast } from '@/components/composite';
import { Icon, PressableScale, SectionTitle } from '@/components/kit';
import { Button, Tabs } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useAllBookings } from '@/hooks/useAllBookings';
import { useBookings } from '@/hooks/useBookings';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { formatTime, useT } from '@/i18n';
import {
  countByFilter,
  groupBookings,
  matchesFilter,
} from '@/lib/bookings/filter';
import type { BookingFilterKey, DayBooking, ServiceGroupKey } from '@/lib/bookings/types';

import { AllBookingsView } from './AllBookingsView';
import { BookingCard } from './BookingCard';
import { BookingFilterChips } from './BookingFilterChips';
import { BookingFilterSheet, EMPTY_FILTERS, applySheetFilters, type BookingFilterState } from './BookingFilterSheet';
import { BookingsSkeleton } from './BookingsSkeleton';
import { DayNavigator } from './DayNavigator';
import { EmptyBookings } from './EmptyBookings';
import { WalkInSheet } from './WalkInSheet';
import { errorMessage } from '@/lib/apiErrors';

const GROUP_ORDER: readonly ServiceGroupKey[] = ['brunch', 'lunch', 'dinner', 'other'];

export function BookingsScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t, i18n } = useT();
  const locale: 'nl' | 'en' = i18n.language?.startsWith('en') ? 'en' : 'nl';
  const bookings = useBookings();
  // "Per dag" (the day view) or "Alle" (every booking, APP-9).
  const [mode, setMode] = useState<'day' | 'all'>('day');
  const all = useAllBookings(mode === 'all');
  // `?date=YYYY-MM-DD` (e.g. Today's "View tomorrow") opens that day.
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const { setDate } = bookings;
  useEffect(() => {
    if (typeof dateParam === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      setDate(dateParam);
      // A link to a specific day opens the day view.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode('day');
    }
  }, [dateParam, setDate]);
  const { timeZone } = useRestaurantTime();
  const toast = useToast();
  const bottomInset = useBottomContentInset();
  // Re-stamp `now` whenever a fresh fetch lands so relative-time labels
  // stay in sync. The dep is a sentinel, not a value the body reads.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [bookings.fetchedAt]);
  const [chipFilter, setChipFilter] = useState<BookingFilterKey | null>(null);
  const [filterSheet, setFilterSheet] = useState(false);
  const [walkIn, setWalkIn] = useState(false);
  const [sheetFilters, setSheetFilters] = useState<BookingFilterState>(EMPTY_FILTERS);
  const [walkInSubmitting, setWalkInSubmitting] = useState(false);

  const counts = useMemo(
    () => (bookings.data ? countByFilter(bookings.data.bookings, now) : ({} as any)),
    [bookings.data, now],
  );

  const visibleBookings = useMemo(() => {
    if (!bookings.data) return [] as DayBooking[];
    const withChip = bookings.data.bookings.filter((b) =>
      matchesFilter(b, chipFilter, now),
    );
    return applySheetFilters(withChip, sheetFilters);
  }, [bookings.data, chipFilter, now, sheetFilters]);

  const grouped = useMemo(() => {
    if (!bookings.data) return null;
    return groupBookings(visibleBookings, bookings.data.windows, timeZone);
  }, [visibleBookings, bookings.data, timeZone]);

  const activeSheetFilterCount =
    sheetFilters.statuses.length +
    sheetFilters.sources.length +
    (sheetFilters.deposit ? 1 : 0);

  return (
    <View style={styles.root}>
      <View style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          title={t('bookings.title')}
          subtitle={
            mode === 'all'
              ? all.fetchedAt
                ? t('today.subtitle.updated', { time: formatTime(all.fetchedAt) })
                : t('bookings.subtitle')
              : bookings.fetchedAt
              ? `${t('today.subtitle.updated', { time: formatTime(bookings.fetchedAt) })}${
                  bookings.source === 'fixture' ? t('today.subtitle.devFixture') : ''
                }`
              : t('bookings.subtitle')
          }
          trailing={
            mode === 'all' ? undefined : (
            <View style={styles.headerRight}>
              <Button
                label={
                  activeSheetFilterCount > 0
                    ? `${t('bookings.filter')} · ${activeSheetFilterCount}`
                    : t('bookings.filter')
                }
                icon="filter"
                variant={activeSheetFilterCount > 0 ? 'ink' : 'secondary'}
                size="sm"
                onPress={() => setFilterSheet(true)}
              />
            </View>
            )
          }
        />
        <View style={styles.modeTabs}>
          <Tabs
            items={[
              { value: 'day', label: t('bookings.mode.day') },
              { value: 'all', label: t('bookings.mode.all') },
            ]}
            value={mode}
            onChange={setMode}
          />
        </View>
        {mode === 'day' ? (
          <DayNavigator civilDate={bookings.civilDate} onChange={bookings.setDate} />
        ) : null}
        {mode === 'day' && bookings.data ? (
          <BookingFilterChips
            value={chipFilter}
            onChange={setChipFilter}
            counts={counts}
            locale={locale}
          />
        ) : null}
      </View>

      {mode === 'all' ? (
        <AllBookingsView list={all} />
      ) : (
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: bottomInset, flexGrow: 1 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={bookings.refreshing}
            onRefresh={bookings.refresh}
            tintColor={semantic.accent.primary}
            colors={[semantic.accent.primary]}
            progressBackgroundColor={semantic.bg.elevated}
          />
        }>
        {bookings.source === 'fixture' ? <DevFixtureBanner /> : null}

        {bookings.loading && !bookings.data ? (
          <BookingsSkeleton />
        ) : bookings.error ? (
          <Card>
            <ErrorState
              title={t('bookings.errorTitle')}
              message={errorMessage(bookings.error, t)}
              onRetry={bookings.refresh}
            />
          </Card>
        ) : grouped && visibleBookings.length === 0 ? (
          // Center the empty-state card vertically within the available
          // viewport so there's a clear, symmetric gap between the card and
          // the bottom tab bar instead of a top-anchored card with a large
          // blank area below it.
          <View style={styles.emptyCenter}>
            <EmptyBookings onWalkIn={() => setWalkIn(true)} />
          </View>
        ) : grouped ? (
          <>
            {GROUP_ORDER.map((key) => {
              const rows = grouped[key];
              if (rows.length === 0) return null;
              return (
                <View key={key} style={{ gap: spacing.sm }}>
                  <View style={styles.groupTitle}>
                    <SectionTitle title={t(`bookings.groups.${key}`)} count={rows.length} />
                  </View>
                  {rows.map((b) => (
                    <BookingCard
                      key={b.id}
                      booking={b}
                      now={now}
                      onPress={() => router.push(`/bookings/${b.id}`)}
                    />
                  ))}
                </View>
              );
            })}
          </>
        ) : null}
      </ScrollView>
      )}

      <Animated.View entering={ZoomIn.springify().damping(16)} style={styles.fabWrap}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('bookings.addWalkIn')}
          onPress={() => setWalkIn(true)}
          scaleTo={0.9}
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: pressed ? semantic.accent.primaryPressed : semantic.accent.primary },
          ]}>
          <Icon name="plus" size={28} strokeWidth={2.2} color={semantic.accent.onAccent} />
        </PressableScale>
      </Animated.View>

      <BookingFilterSheet
        visible={filterSheet}
        onDismiss={() => setFilterSheet(false)}
        value={sheetFilters}
        onApply={setSheetFilters}
        locale={locale}
      />

      <WalkInSheet
        visible={walkIn}
        onDismiss={() => (walkInSubmitting ? undefined : setWalkIn(false))}
        submitting={walkInSubmitting}
        onSubmit={async (body) => {
          setWalkInSubmitting(true);
          const result = await bookings.walkIn(body);
          setWalkInSubmitting(false);
          if (result.ok) {
            setWalkIn(false);
            toast.show(t('bookings_toasts.walkInSeated'), 'success');
            router.push(`/bookings/${result.data.booking_id}`);
          } else {
            const msg = errorMessage(result.error, t);
            toast.show(msg, 'error');
          }
        }}
      />
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  modeTabs: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  headerRight: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.xl,
  },
  emptyCenter: {
    flex: 1,
    justifyContent: 'center',
  },
  groupTitle: {
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
  },
  fabWrap: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
  },
  fab: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: semantic.bg.default,
  },
});
