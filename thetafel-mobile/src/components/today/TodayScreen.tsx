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
import { palette, semantic, spacing } from '@/design-system';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useShare } from '@/hooks/useShare';
import { useToday } from '@/hooks/useToday';
import { useAuthStore } from '@/state/authStore';

import { AlertsCard } from './AlertsCard';
import { BookingsPreview } from './BookingsPreview';
import { DevFixtureBanner } from './DevFixtureBanner';
import { OrdersPreview } from './OrdersPreview';
import { QuickActions } from './QuickActions';
import { TileGrid } from './TileGrid';
import { TodayHero } from './TodayHero';
import { TodaySkeleton } from './TodaySkeleton';

export function TodayScreen() {
  const email = useAuthStore((s) => s.session?.user.email);
  const { data, loading, refreshing, error, source, fetchedAt, refresh } = useToday();
  const share = useShare();
  const bottomInset = useBottomContentInset();

  // The eyebrow never repeats the screen name — only the brand (optionally
  // scoped to the real restaurant name once the health endpoint returns it).
  const eyebrow = share.displayName
    ? `THE TAFEL · ${share.displayName.toUpperCase()}`
    : 'THE TAFEL';

  const subtitle = fetchedAt
    ? `Updated ${fetchedAt.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}${source === 'fixture' ? ' · dev fixture' : ''}`
    : share.displayName
      ? `Signed in to ${share.displayName}.`
      : email
        ? `Signed in as ${email}`
        : "Here's what's happening on the floor.";

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader eyebrow={eyebrow} title="Today" subtitle={subtitle} />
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

        <TodayHero
          eyebrow="RUN THE SHIFT"
          title={data ? greetingFor(data) : 'Loading your day…'}
          subtitle={
            data
              ? summaryFor(data)
              : 'Bookings, orders, tabs and alerts land here.'
          }
        />

        {loading && !data ? (
          <TodaySkeleton />
        ) : error ? (
          <Card>
            <ErrorState
              title="Could not load Today"
              message={error.message}
              onRetry={refresh}
            />
          </Card>
        ) : data ? (
          <>
            <TileGrid tiles={data.tiles} />
            <AlertsCard alerts={data.alerts} />
            <BookingsPreview bookings={data.bookings} nowIso={data.now_iso} />
            <OrdersPreview orders={data.orders} />
            <QuickActions />
            <FooterNote source={source} />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function FooterNote({ source }: { source: 'live' | 'fixture' | null }) {
  return (
    <View style={styles.footer}>
      <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
        {source === 'fixture'
          ? 'Dev fixture — deploy the backend Bearer branch to see live data.'
          : 'Pull to refresh.'}
      </Text>
    </View>
  );
}

function greetingFor(data: { tiles: { bookings: { count: number } } }): string {
  const b = data.tiles.bookings.count;
  if (b === 0) return 'Quiet start.';
  if (b <= 5) return 'A steady day ahead.';
  if (b <= 15) return 'Busy shift ahead.';
  return 'Full house today.';
}

function summaryFor(data: { tiles: { bookings: { covers: number }; expected_guests: { covers: number } } }): string {
  const b = data.tiles.bookings.covers;
  const e = data.tiles.expected_guests.covers;
  return `${b} covers booked · ${e} still to arrive.`;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: spacing.base,
  },
});
