import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { retryDepositRefund } from '@/api/bookings';
import { TafelApiError } from '@/api/client';
import { Card, ErrorState, useToast } from '@/components/composite';
import { useCan } from '@/hooks/useMe';
import i18n, { useT } from '@/i18n';
import { DepositChip } from './DepositChip';
import {
  Button,
  StatusChip,
  Text,
  type Status,
} from '@/components/primitives';
import { DevFixtureBanner } from '@/components/today/DevFixtureBanner';
import { fontFamily, palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useBookings } from '@/hooks/useBookings';
import { useRestaurantTime } from '@/hooks/useRestaurantTime';
import { formatEuros, formatTime } from '@/lib/format';
import { formatDateIn } from '@/lib/time/restaurantTime';
import {
  canCancel,
  canMarkNoShow,
  canMarkSeated,
} from '@/lib/bookings/eligibility';
import {
  BOOKING_SOURCE_LABELS,
  BOOKING_STATUS_LABELS,
  type BookingStatus,
  type DayBooking,
} from '@/lib/bookings/types';

import { BookingActionsSheet } from './BookingActionsSheet';
import { BookingQrCard } from './BookingQrCard';
import { BookingsSkeleton } from './BookingsSkeleton';
import { CancelReasonSheet } from './CancelReasonSheet';
import { NoShowConfirmSheet } from './NoShowConfirmSheet';

const STATUS_CHIP: Record<BookingStatus, Status> = {
  pending: 'pending',
  confirmed: 'confirmed',
  attended: 'seated',
  cancelled: 'cancelled',
  no_show: 'no-show',
};

export function BookingDetailScreen() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const bookings = useBookings();
  const toast = useToast();
  const { t } = useT();

  const booking: DayBooking | null = useMemo(() => {
    if (!bookings.data) return null;
    return bookings.data.bookings.find((b) => b.id === id) ?? null;
  }, [bookings.data, id]);

  const [actions, setActions] = useState(false);
  const [cancelSheet, setCancelSheet] = useState(false);
  const [noShowSheet, setNoShowSheet] = useState(false);
  const [submitting, setSubmitting] = useState<
    'attend' | 'noShow' | 'cancel' | 'depositRefund' | null
  >(null);
  const canDepositRefund = useCan('deposit_refund');
  const depositLocale: 'nl' | 'en' = i18n.language === 'en' ? 'en' : 'nl';

  async function handleRetryDepositRefund() {
    if (!booking) return;
    setSubmitting('depositRefund');
    try {
      await retryDepositRefund(booking.id);
      toast.show(t('orders.refund.title'), 'success');
      await bookings.refresh();
    } catch (err) {
      if (err instanceof TafelApiError) {
        if (err.code === 'already_refunded') {
          toast.show(t('orders.refund.alreadyRefunded'), 'info');
        } else if (err.status === 502 || err.code === 'refund_failed') {
          toast.show(t('orders.refund.failed'), 'error');
        } else {
          toast.show(err.message, 'error');
        }
      }
    } finally {
      setSubmitting(null);
    }
  }

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Booking' });
  }, [navigation]);

  function surfaceError(err: { kind: string; message: string }, verb: string) {
    const msg =
      err.kind === 'UNAUTHENTICATED'
        ? 'Not connected to production yet.'
        : err.message || `Failed to ${verb}.`;
    toast.show(msg, 'error');
  }

  async function handleAttend() {
    if (!booking) return;
    setSubmitting('attend');
    const result = await bookings.attend(booking.id);
    setSubmitting(null);
    setActions(false);
    if (result.ok) toast.show(t('bookings_toasts.seated'), 'success');
    else surfaceError(result.error, 'mark seated');
  }

  async function handleNoShow() {
    if (!booking) return;
    setSubmitting('noShow');
    const result = await bookings.noShow(booking.id);
    setSubmitting(null);
    setNoShowSheet(false);
    setActions(false);
    if (result.ok) toast.show(t('bookings_toasts.noShow'), 'success');
    else surfaceError(result.error, 'mark no-show');
  }

  async function handleCancel(reason: string | undefined) {
    if (!booking) return;
    setSubmitting('cancel');
    const result = await bookings.cancel(booking.id, reason);
    setSubmitting(null);
    setCancelSheet(false);
    setActions(false);
    if (result.ok) toast.show(t('bookings_toasts.cancelled'), 'success');
    else surfaceError(result.error, 'cancel booking');
  }

  const hasActionsAvailable =
    booking &&
    (canMarkSeated(booking) || canMarkNoShow(booking) || canCancel(booking));

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={bookings.refreshing}
            onRefresh={bookings.refresh}
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {bookings.source === 'fixture' ? <DevFixtureBanner /> : null}

        {bookings.loading && !bookings.data ? (
          <BookingsSkeleton />
        ) : bookings.error ? (
          <Card>
            <ErrorState
              title={t("errors_detail.bookingLoad")}
              message={bookings.error.message}
              onRetry={bookings.refresh}
            />
          </Card>
        ) : !booking ? (
          <Card>
            <ErrorState
              title={t("errors_detail.bookingNotFound")}
              message="It may have been cancelled, moved to another day, or the link is stale."
              onRetry={bookings.refresh}
            />
            <View style={{ height: spacing.md }} />
            <Button
              label={t("labels.backToBookings")}
              variant="ghost"
              onPress={() => router.replace('/bookings')}
            />
          </Card>
        ) : (
          <BookingDetailBody
            booking={booking}
            depositLocale={depositLocale}
            canDepositRefund={canDepositRefund}
            retryingDepositRefund={submitting === 'depositRefund'}
            onRetryDepositRefund={handleRetryDepositRefund}
          />
        )}
      </ScrollView>

      {booking && hasActionsAvailable ? (
        <View style={styles.actionBar}>
          <Button
            label={t("labels.actions")}
            onPress={() => setActions(true)}
            fullWidth
            size="lg"
          />
        </View>
      ) : null}

      <BookingActionsSheet
        visible={actions}
        booking={booking}
        submitting={submitting === 'attend' ? 'attend' : submitting === 'noShow' ? 'noShow' : null}
        onDismiss={() => setActions(false)}
        onAttend={handleAttend}
        onNoShow={() => {
          setActions(false);
          setNoShowSheet(true);
        }}
        onCancel={() => {
          setActions(false);
          setCancelSheet(true);
        }}
      />

      <NoShowConfirmSheet
        visible={noShowSheet}
        deposit={booking?.deposit}
        submitting={submitting === 'noShow'}
        onDismiss={() => (submitting === 'noShow' ? undefined : setNoShowSheet(false))}
        onConfirm={handleNoShow}
      />

      <CancelReasonSheet
        visible={cancelSheet}
        deposit={booking?.deposit}
        onDismiss={() => (submitting === 'cancel' ? undefined : setCancelSheet(false))}
        onConfirm={handleCancel}
        submitting={submitting === 'cancel'}
      />
    </View>
  );
}

function BookingDetailBody({
  booking,
  depositLocale,
  canDepositRefund,
  retryingDepositRefund,
  onRetryDepositRefund,
}: {
  booking: DayBooking;
  depositLocale: 'nl' | 'en';
  canDepositRefund: boolean;
  retryingDepositRefund: boolean;
  onRetryDepositRefund: () => void;
}) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const status = BOOKING_STATUS_LABELS[booking.status].en;
  const source = BOOKING_SOURCE_LABELS[booking.source].en;
  const tables = booking.table_labels.length
    ? booking.table_labels.join(', ')
    : '—';
  const zone = booking.zone_name ?? '—';
  const { timeZone, locale } = useRestaurantTime();
  // Instant arithmetic (not local-clock setMinutes) so a DST change on the
  // phone can never shift the end time.
  const durationEnd = new Date(
    new Date(booking.slot_time).getTime() + booking.duration_minutes * 60_000,
  );

  return (
    <>
      <Card>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text variant="overline" tone="accent">
              {source.toUpperCase()}
            </Text>
            <Text variant="h1" style={{ marginTop: spacing.xs }}>
              {booking.guest_anonymised ? 'Anonymous guest' : booking.guest_name || 'Guest'}
            </Text>
            <Text tone="secondary" style={{ marginTop: spacing.xs }}>
              {status} · {booking.party_size} covers
            </Text>
          </View>
          <StatusChip status={STATUS_CHIP[booking.status]} />
        </View>
        {booking.guest_phone ? (
          <View style={styles.phoneRow}>
            <Text tone="muted" variant="caption">
              {booking.guest_phone}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                Linking.openURL(
                  Platform.OS === 'ios'
                    ? `sms:${booking.guest_phone}`
                    : `sms:${booking.guest_phone}?body=`,
                )
              }
              hitSlop={8}
              style={styles.phoneAction}>
              <Text tone="accent" variant="caption">
                Message ›
              </Text>
            </Pressable>
          </View>
        ) : null}
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          WHEN
        </Text>
        <Text variant="h2" style={{ marginTop: spacing.xs }}>
          {formatTime(booking.slot_time)} → {formatTime(durationEnd.toISOString())}
        </Text>
        <Text tone="secondary" variant="caption">
          {formatDateIn(booking.slot_time, timeZone, locale, 'long')}{' '}
          · {booking.duration_minutes} min
        </Text>
      </Card>

      <Card>
        <Text variant="overline" tone="muted">
          WHERE
        </Text>
        <Text variant="h3" style={{ marginTop: spacing.xs }}>
          {zone}
        </Text>
        <Text tone="secondary" variant="caption">
          Table {tables}
        </Text>
      </Card>

      {booking.guest_note ? (
        <Card>
          <Text variant="overline" tone="muted">
            NOTE
          </Text>
          <Text style={{ marginTop: spacing.xs }}>{booking.guest_note}</Text>
        </Card>
      ) : null}

      <Card>
        <Text variant="overline" tone="muted">
          DEPOSIT
        </Text>
        {booking.deposit ? (
          <View style={{ marginTop: spacing.sm }}>
            <Text variant="h3" style={{ marginBottom: spacing.xs }}>
              {formatEuros(booking.deposit.amount_cents)}
            </Text>
            <DepositChip
              deposit={booking.deposit}
              locale={depositLocale}
              onRetryRefund={
                booking.deposit.status === 'refund_failed' && canDepositRefund
                  ? onRetryDepositRefund
                  : undefined
              }
              retrying={retryingDepositRefund}
            />
          </View>
        ) : booking.deposit_amount_cents ? (
          <>
            <Text variant="h3" style={{ marginTop: spacing.xs }}>
              {formatEuros(booking.deposit_amount_cents)}
            </Text>
            <Text tone="secondary" variant="caption">
              {booking.deposit_state === 'paid'
                ? 'Paid'
                : booking.deposit_state === 'pending'
                  ? 'Pending'
                  : 'Not required'}
              {booking.deposit_intent_status
                ? ` · ${booking.deposit_intent_status}`
                : ''}
            </Text>
          </>
        ) : (
          <Text tone="secondary" style={{ marginTop: spacing.xs }}>
            No deposit required for this booking.
          </Text>
        )}
      </Card>

      {booking.booking_ref ? (
        <BookingQrCard
          bookingRef={booking.booking_ref}
          guestName={booking.guest_anonymised ? null : booking.guest_name}
        />
      ) : (
        <Card>
          <Text variant="overline" tone="muted">
            BOOKING LINK
          </Text>
          <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
            Booking link not available for this booking.
          </Text>
        </Card>
      )}

      <Card style={styles.deferredCard}>
        <Text variant="overline" tone="muted">
          MORE DETAIL
        </Text>
        <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
          Guest history, delivery timeline and Assign Table are not yet
          available on mobile — the server does not currently expose a
          booking-detail endpoint for this app.
        </Text>
      </Card>
    </>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: 120,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
  },
  phoneAction: {
    paddingVertical: 2,
  },
  deferredCard: {
    borderStyle: 'dashed' as const,
    borderWidth: 1,
    borderColor: semantic.border.default,
    backgroundColor: semantic.bg.muted,
  },
  actionBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl,
    padding: 0,
    shadowColor: palette.earth,
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});

// silence unused import warning if fontFamily is not directly used
void fontFamily;
