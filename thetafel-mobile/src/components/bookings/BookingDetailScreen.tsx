import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { retryDepositRefund } from '@/api/bookings';
import { TafelApiError } from '@/api/client';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Card, ErrorState, useToast } from '@/components/composite';
import { Icon, Pill } from '@/components/kit';
import { useCan } from '@/hooks/useMe';
import i18n, { useT } from '@/i18n';
import { DepositChip } from './DepositChip';
import {
  Button,
  StatusChip,
  Text,
  type Status,
} from '@/components/primitives';
import { fontFamily, motion, radius, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useBookingDetail } from '@/hooks/useBookingDetail';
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
import { errorMessage } from '@/lib/apiErrors';

const STATUS_CHIP: Record<BookingStatus, Status> = {
  pending: 'pending',
  confirmed: 'confirmed',
  attended: 'seated',
  cancelled: 'cancelled',
  no_show: 'no-show',
};

export function BookingDetailScreen() {
  const safeBottom = useSafeAreaInsets();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const bookings = useBookingDetail(id);
  const toast = useToast();
  const { t } = useT();
  const booking: DayBooking | null = bookings.booking;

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
          toast.show(errorMessage(err, t), 'error');
        }
      }
    } finally {
      setSubmitting(null);
    }
  }

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('bookings.detailTitle') });
  }, [navigation, t]);

  function surfaceError(err: { kind: string; message: string }, verb: string) {
    const msg = errorMessage(err, t);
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
            tintColor={semantic.accent.primary}
            colors={[semantic.accent.primary]}
            progressBackgroundColor={semantic.bg.elevated}
          />
        }>
        {bookings.loading && !booking ? (
          <BookingsSkeleton />
        ) : bookings.error && !booking ? (
          <Card>
            <ErrorState
              title={t("errors_detail.bookingLoad")}
              message={errorMessage(bookings.error, t)}
              onRetry={bookings.refresh}
            />
          </Card>
        ) : !booking ? (
          <Card>
            <ErrorState
              title={t("errors_detail.bookingNotFound")}
              message={t('bookings.detail.notFoundBody')}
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
        <View style={[styles.actionBar, { bottom: safeBottom.bottom + spacing.lg }]}>
          <Button
            label={t("labels.actions")}
            icon="more"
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
  const { semantic, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const { timeZone, locale } = useRestaurantTime();
  const status = BOOKING_STATUS_LABELS[booking.status][locale];
  const source = BOOKING_SOURCE_LABELS[booking.source][locale];
  const tables = booking.table_labels.length
    ? t('bookings.detail.table', { tables: booking.table_labels.join(', ') })
    : t('bookings.card.noTable');
  const zone = booking.zone_name ?? t('bookings.detail.noZone');
  // Instant arithmetic (not local-clock setMinutes) so a DST change on the
  // phone can never shift the end time.
  const durationEnd = new Date(
    new Date(booking.slot_time).getTime() + booking.duration_minutes * 60_000,
  );
  const guestName = booking.guest_anonymised
    ? t('bookings.card.anonymous')
    : booking.guest_name || t('today_upcoming.guest');

  return (
    <>
      {/* Hero: ink block in both themes, like the Today greeting. */}
      <Animated.View
        entering={FadeInDown.duration(motion.enter)}
        style={[styles.hero, isDark && styles.heroDarkEdge]}>
        <View style={styles.heroTop}>
          <Text style={styles.heroEyebrow}>{source}</Text>
          <StatusChip status={STATUS_CHIP[booking.status]} />
        </View>
        <Text variant="displayL" style={styles.heroName} numberOfLines={2}>
          {guestName}
        </Text>
        <View style={styles.heroMeta}>
          <Pill tone="onShell" icon="guests">
            {t('today_upcoming.covers', { count: booking.party_size })}
          </Pill>
          <Pill tone="onShell" num icon="clock">
            {formatTime(booking.slot_time)}
          </Pill>
          <Text style={styles.heroStatus}>{status}</Text>
        </View>
        {booking.guest_phone ? (
          <View style={styles.phoneRow}>
            <Icon name="phone" size={18} color="rgba(255,246,236,0.72)" />
            <Text style={styles.phoneText} numberOfLines={1}>
              {booking.guest_phone}
            </Text>
            <Button
              label={t('bookings.detail.message')}
              icon="mail"
              variant="light"
              size="sm"
              onPress={() =>
                Linking.openURL(
                  Platform.OS === 'ios'
                    ? `sms:${booking.guest_phone}`
                    : `sms:${booking.guest_phone}?body=`,
                )
              }
            />
          </View>
        ) : null}
      </Animated.View>

      <View style={styles.twoUp}>
        <Card style={styles.half}>
          <View style={styles.label}>
            <Icon name="clock" size={16} color={semantic.text.muted} />
            <Text variant="overline" tone="muted">{t('bookings.detail.when')}</Text>
          </View>
          <Text variant="numL" style={{ marginTop: spacing.sm }}>
            {formatTime(booking.slot_time)}
          </Text>
          <View style={styles.until}>
            <Icon name="arrow" size={14} color={semantic.text.muted} />
            <Text variant="num" tone="secondary">{formatTime(durationEnd.toISOString())}</Text>
          </View>
          <Text tone="muted" variant="caption" style={{ marginTop: spacing.xs }}>
            {formatDateIn(booking.slot_time, timeZone, locale, 'long')}
          </Text>
          <Text tone="muted" variant="caption">
            {t('bookings.detail.duration', { count: booking.duration_minutes })}
          </Text>
        </Card>
        <Card style={styles.half}>
          <View style={styles.label}>
            <Icon name="table" size={16} color={semantic.text.muted} />
            <Text variant="overline" tone="muted">{t('bookings.detail.where')}</Text>
          </View>
          <Text variant="h2" style={{ marginTop: spacing.sm }} numberOfLines={2}>
            {zone}
          </Text>
          <Text tone="secondary" style={{ marginTop: spacing.xs }}>
            {tables}
          </Text>
        </Card>
      </View>

      {booking.guest_note ? (
        <Card variant="attention">
          <View style={styles.label}>
            <Icon name="note" size={16} color={semantic.tone.attention.fg} />
            <Text variant="overline" style={{ color: semantic.tone.attention.fg }}>
              {t('bookings.detail.note')}
            </Text>
          </View>
          <Text style={{ marginTop: spacing.sm, color: semantic.tone.attention.fg }}>
            {booking.guest_note}
          </Text>
        </Card>
      ) : null}

      <Card>
        <View style={styles.label}>
          <Icon name="euro" size={16} color={semantic.text.muted} />
          <Text variant="overline" tone="muted">{t('bookings.detail.deposit')}</Text>
        </View>
        {booking.deposit ? (
          <View style={{ marginTop: spacing.sm }}>
            <Text variant="numL" style={{ marginBottom: spacing.sm }}>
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
            <Text variant="numL" style={{ marginTop: spacing.sm }}>
              {formatEuros(booking.deposit_amount_cents)}
            </Text>
            <Text tone="secondary" variant="caption">
              {booking.deposit_state === 'paid'
                ? t('bookings.detail.depositPaid')
                : booking.deposit_state === 'pending'
                  ? t('bookings.detail.depositPending')
                  : t('bookings.detail.depositNone')}
              {booking.deposit_intent_status
                ? ` · ${booking.deposit_intent_status}`
                : ''}
            </Text>
          </>
        ) : (
          <Text tone="secondary" style={{ marginTop: spacing.sm }}>
            {t('bookings.detail.noDeposit')}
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
          <View style={styles.label}>
            <Icon name="link" size={16} color={semantic.text.muted} />
            <Text variant="overline" tone="muted">{t('bookings.bookingLink.overline')}</Text>
          </View>
          <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
            {t('bookings.bookingLink.notAvailable')}
          </Text>
        </Card>
      )}

      <Card variant="well">
        <Text variant="overline" tone="muted">
          {t('bookings.stub.moreDetail')}
        </Text>
        <Text tone="secondary" variant="caption" style={{ marginTop: spacing.xs }}>
          {t('bookings.stub.moreDetailBody')}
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
    paddingBottom: 140,
    gap: spacing.md,
  },
  hero: {
    borderRadius: radius.block,
    backgroundColor: '#101010',
    padding: spacing.xl,
    gap: spacing.md,
  },
  heroDarkEdge: {
    borderWidth: 1,
    borderColor: 'rgba(255,246,236,0.08)',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  heroEyebrow: {
    color: '#ff8d34',
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heroName: {
    color: '#fff6ec',
  },
  heroMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroStatus: {
    color: 'rgba(255,246,236,0.6)',
    fontFamily: fontFamily.body,
    fontSize: 14,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,246,236,0.12)',
  },
  phoneText: {
    flex: 1,
    color: '#fff6ec',
    fontFamily: fontFamily.mono,
    fontSize: 15,
  },
  twoUp: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  half: {
    flex: 1,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  until: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.xl,
  },
});
