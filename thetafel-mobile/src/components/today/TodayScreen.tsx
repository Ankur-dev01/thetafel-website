import { useMemo } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, ErrorState } from '@/components/composite';
import { Text } from '@/components/primitives';
import { ScreenHeader } from '@/components/shell';
import { palette, spacing, type Semantic } from '@/design-system';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useTheme } from '@/hooks/use-theme';
import { useCan } from '@/hooks/useMe';
import { useToday } from '@/hooks/useToday';
import { formatTime, useT } from '@/i18n';
import { useAuthStore } from '@/state/authStore';

import { AlertsCard } from './AlertsCard';
import { BookingsPreview } from './BookingsPreview';
import { DevFixtureBanner } from './DevFixtureBanner';
import { OrdersPreview } from './OrdersPreview';
import { QuickActions } from './QuickActions';
import { RestaurantStatusBanner } from './RestaurantStatusBanner';
import { TileGrid } from './TileGrid';
import { TodayHero } from './TodayHero';
import { TodaySkeleton } from './TodaySkeleton';
import { errorMessage } from '@/lib/apiErrors';

export function TodayScreen() {
  const email = useAuthStore((s) => s.session?.user.email);
  const canReadBookings = useCan('bookings_read');
  const { data, loading, refreshing, error, source, fetchedAt, tomorrowBookingCount, refresh } =
    useToday({ withTomorrow: canReadBookings });
  const bottomInset = useBottomContentInset();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();

  const subtitle = fetchedAt
    ? `${t('today.subtitle.updated', { time: formatTime(fetchedAt) })}${
        source === 'fixture' ? t('today.subtitle.devFixture') : ''
      }`
    : email
      ? t('today.subtitle.signedInAs', { email })
      : t('today.subtitle.default');

  return (
    <View style={[styles.root, { backgroundColor: semantic.bg.default }]}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          eyebrow={t('shell.eyebrow')}
          title={t('today.title')}
          subtitle={subtitle}
        />
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {source === 'fixture' ? <DevFixtureBanner /> : null}

        <RestaurantStatusBanner />

        <TodayHero
          eyebrow={t('today.hero.eyebrow')}
          title={data ? greetingFor(data, t) : t('today.hero.loadingTitle')}
          subtitle={
            data
              ? summaryFor(data, t)
              : t('today.hero.loadingSubtitle')
          }
        />

        {loading && !data ? (
          <TodaySkeleton />
        ) : error ? (
          <Card>
            <ErrorState
              title={t('today.errorTitle')}
              message={errorMessage(error, t)}
              onRetry={refresh}
            />
          </Card>
        ) : data ? (
          <>
            <TileGrid tiles={data.tiles} />
            <AlertsCard alerts={data.alerts} />
            <BookingsPreview
              bookings={data.bookings}
              nowIso={data.now_iso}
              tomorrowCount={tomorrowBookingCount}
            />
            <OrdersPreview orders={data.orders} openTabs={data.tiles.open_tabs} />
            <QuickActions />
            <FooterNote source={source} />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function FooterNote({ source }: { source: 'live' | 'fixture' | null }) {
  const { t } = useT();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.base }}>
      <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
        {source === 'fixture'
          ? t('today.footer.devFixture')
          : t('today.footer.pullToRefresh')}
      </Text>
    </View>
  );
}

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

function greetingFor(
  data: { tiles: { bookings: { count: number } } },
  t: TranslateFn,
): string {
  const b = data.tiles.bookings.count;
  if (b === 0) return t('today.hero.quietStart');
  if (b <= 5) return t('today.hero.steadyDay');
  if (b <= 15) return t('today.hero.busyShift');
  return t('today.hero.fullHouse');
}

function summaryFor(
  data: { tiles: { bookings: { covers: number }; expected_guests: { covers: number } } },
  t: TranslateFn,
): string {
  return t('today.hero.summary', {
    booked: data.tiles.bookings.covers,
    expected: data.tiles.expected_guests.covers,
  });
}

const makeStyles = (_semantic: Semantic) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    body: {
      padding: spacing.lg,
      paddingBottom: spacing.xxxl,
      gap: spacing.lg,
    },
  });
