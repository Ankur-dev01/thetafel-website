// Phase 12 · Booking rules editor.
// GET /api/dashboard/settings/booking → BookingRulesInitialData
// POST /api/dashboard/settings/booking ← BookingRulesPayload

import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BOOKING_WINDOW_OPTIONS,
  KNOWN_PLACEHOLDERS,
  MAX_PARTY_SIZE_ONLINE_OPTIONS,
  MAX_TEMPLATE_LENGTH,
  MIN_LEAD_TIME_OPTIONS,
  MIN_PREPAID_AMOUNT_CENTS,
  PREPAID_THRESHOLD_OPTIONS,
  type BookingRulesPayload,
} from '@/api/settings';
import { Card, ErrorState, LoadingView, useToast } from '@/components/composite';
import { Button, Input, Select, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useIsOffline } from '@/hooks/useNetworkStatus';
import { useBookingSettings } from '@/hooks/useDashboardSettings';
import { errorMessage } from '@/lib/apiErrors';

// Built inside the component so "No cap" + "{n} guests" can be translated.
function usePartySizeOptions() {
  const { t } = useT();
  return useMemo(
    () => [
      { value: 'null', label: t('booking_filter.noCap') },
      ...MAX_PARTY_SIZE_ONLINE_OPTIONS.map((v) => ({
        value: String(v),
        label: `${v} ${t('settings_fields.guestsSuffix')}`,
      })),
    ],
    [t],
  );
}

// Lead time, booking window and prepaid threshold labels follow the app
// language (were hard-coded English).
function useBookingOptionLists() {
  const { t } = useT();
  return useMemo(
    () => ({
      leadOptions: MIN_LEAD_TIME_OPTIONS.map((v) => ({
        value: String(v),
        label:
          v === 0
            ? t('booking_opts.none')
            : v < 60
              ? t('booking_opts.minutes', { count: v })
              : v === 60
                ? t('booking_opts.hourOne')
                : v < 1440
                  ? t('booking_opts.hours', { count: v / 60 })
                  : t('booking_opts.dayOne'),
      })),
      bookingWindowOptions: BOOKING_WINDOW_OPTIONS.map((v) => ({
        value: String(v),
        label: v === 365 ? t('booking_opts.year') : t('booking_opts.days', { count: v }),
      })),
      prepaidThresholdOptions: PREPAID_THRESHOLD_OPTIONS.map((v) => ({
        value: String(v),
        label: t('booking_opts.guestsPlus', { count: v }),
      })),
    }),
    [t],
  );
}

const PLACEHOLDER_RE = /\{([a-zA-Z]+)\}/g;

function unknownPlaceholders(template: string): string[] {
  const known = new Set<string>(KNOWN_PLACEHOLDERS);
  const found = new Set<string>();
  for (const m of template.matchAll(PLACEHOLDER_RE)) {
    const token = m[1];
    if (!known.has(token)) found.add(token);
  }
  return Array.from(found);
}

function requiresRestaurantToken(template: string): boolean {
  // Backend flags a specific `template_missing_restaurant` code when a
  // template forgets `{restaurant}`. Mirror it locally for early UX.
  return template.length > 0 && !template.includes('{restaurant}');
}

function centsFromEuroInput(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '') return 0;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

function euroFromCents(cents: number | null): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2);
}

export function BookingSettingsScreen() {
  const state = useBookingSettings();
  const toast = useToast();
  const offline = useIsOffline();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const partySizeOptions = usePartySizeOptions();
  const { leadOptions, bookingWindowOptions, prepaidThresholdOptions } = useBookingOptionLists();

  const initial = state.data?.rules ?? null;
  const [payload, setPayload] = useState<BookingRulesPayload | null>(null);
  const [prepaidAmountInput, setPrepaidAmountInput] = useState('');

  // Hydrate form state when server data arrives.
  useEffect(() => {
    if (initial) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPayload(initial);
      setPrepaidAmountInput(euroFromCents(initial.noshow_prepaid_amount_cents));
    }
  }, [initial]);

  const dirty = useMemo(() => {
    if (!payload || !initial) return false;
    return (Object.keys(initial) as (keyof BookingRulesPayload)[]).some(
      (k) => payload[k] !== initial[k],
    );
  }, [payload, initial]);

  const localError = useMemo(() => {
    if (!payload) return null;
    if (payload.confirmation_template_nl.length > MAX_TEMPLATE_LENGTH) {
      return `Dutch template is over ${MAX_TEMPLATE_LENGTH} characters.`;
    }
    if (payload.confirmation_template_en.length > MAX_TEMPLATE_LENGTH) {
      return `English template is over ${MAX_TEMPLATE_LENGTH} characters.`;
    }
    for (const t of [payload.confirmation_template_nl, payload.confirmation_template_en]) {
      const unknown = unknownPlaceholders(t);
      if (unknown.length > 0) {
        return `Unknown placeholder(s): ${unknown.map((u) => `{${u}}`).join(', ')}. Allowed: ${KNOWN_PLACEHOLDERS.map(
          (p) => `{${p}}`,
        ).join(', ')}.`;
      }
    }
    if (
      requiresRestaurantToken(payload.confirmation_template_nl) ||
      requiresRestaurantToken(payload.confirmation_template_en)
    ) {
      return 'Confirmation templates must include {restaurant} when non-empty.';
    }
    if (payload.noshow_prepaid_enabled) {
      if (
        payload.noshow_prepaid_amount_cents == null ||
        payload.noshow_prepaid_amount_cents < MIN_PREPAID_AMOUNT_CENTS
      ) {
        return `Prepaid amount must be at least €${(MIN_PREPAID_AMOUNT_CENTS / 100).toFixed(2)}.`;
      }
      if (payload.noshow_prepaid_threshold == null) {
        return 'Prepaid threshold (minimum party size) is required when prepaid is enabled.';
      }
    }
    if (
      payload.noshow_reminders_whatsapp_enabled &&
      state.data &&
      !state.data.isPremiumTier
    ) {
      return 'WhatsApp reminders require the Premium tier. Turn them off or upgrade on the web dashboard.';
    }
    if (
      payload.noshow_prepaid_enabled &&
      state.data &&
      !state.data.mollieVerified
    ) {
      return 'Prepaid no-show deposits require a verified Mollie connection. Complete Mollie onboarding on the web dashboard.';
    }
    return null;
  }, [payload, state.data]);

  async function onSave() {
    if (!payload) return;
    const result = await state.save(payload);
    if (result.ok) {
      toast.show(t('common.saved'), 'success');
    } else {
      toast.show(errorMessage(result.error, t), 'error');
    }
  }

  if (state.loading && !state.data) {
    return <LoadingView label={t("labels.loading")} />;
  }

  if (state.error && !state.data) {
    return (
      <View style={styles.center}>
        <ErrorState
          title={t("errors_detail.bookingRules")}
          message={errorMessage(state.error, t)}
          onRetry={state.refresh}
        />
      </View>
    );
  }

  if (!state.data || !payload) {
    return (
      <View style={styles.center}>
        <Text tone="secondary">{t("common.noData")}</Text>
      </View>
    );
  }

  const disabled = state.saving || offline;
  const partyValue = payload.max_party_size_online == null ? 'null' : String(payload.max_party_size_online);
  const isPremium = state.data.isPremiumTier;
  const mollieOk = state.data.mollieVerified;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={state.refreshing}
            onRefresh={state.refresh}
            tintColor={semantic.accent.primary}
            colors={[semantic.accent.primary]}
            progressBackgroundColor={semantic.bg.elevated}
          />
        }>
        {state.saveError ? (
          <Card padding="md" style={styles.errorCard}>
            <Text tone="danger" style={styles.errorText}>
              {errorMessage(state.saveError, t)}
              {state.saveErrorCode ? ` (${state.saveErrorCode})` : ''}
            </Text>
          </Card>
        ) : null}

        {state.data.hasAdvancedPrepaidWindow ? (
          <Card padding="md" style={styles.infoCard}>
            <Text variant="caption" tone="secondary">
              {t('booking_ui.advancedPrepaid')}
            </Text>
          </Card>
        ) : null}

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t('booking_ui.reservations')}</Text>
          <Select
            label={t("settings_fields.minLeadTime")}
            value={String(payload.min_lead_time_minutes)}
            options={leadOptions}
            onChange={(v) => setPayload({ ...payload, min_lead_time_minutes: Number(v) })}
          />
          <Select
            label={t("settings_fields.bookingWindow")}
            value={String(payload.booking_window_days)}
            options={bookingWindowOptions}
            onChange={(v) => setPayload({ ...payload, booking_window_days: Number(v) })}
          />
          <Select
            label={t("settings_fields.maxPartyOnline")}
            value={partyValue}
            options={partySizeOptions}
            onChange={(v) =>
              setPayload({
                ...payload,
                max_party_size_online: v === 'null' ? null : Number(v),
              })
            }
          />
          <Input
            label={t("settings_fields.maxGuestsPerSlot")}
            keyboardType="number-pad"
            value={payload.max_guests_per_slot == null ? '' : String(payload.max_guests_per_slot)}
            onChangeText={(raw) => {
              const trimmed = raw.trim();
              if (trimmed === '') {
                setPayload({ ...payload, max_guests_per_slot: null });
                return;
              }
              const n = Number(trimmed);
              if (Number.isInteger(n) && n >= 0) {
                setPayload({ ...payload, max_guests_per_slot: n });
              }
            }}
            placeholder={t("misc_fields.bookingNoCap")}
            hint={t('booking_ui.pacingHint')}
          />
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t('booking_ui.waitlist')}</Text>
              <Text tone="secondary" variant="caption">
                {t('booking_ui.waitlistHelp')}
              </Text>
            </View>
            <Toggle
              value={payload.waitlist_enabled}
              onValueChange={(v) => setPayload({ ...payload, waitlist_enabled: v })}
              accessibilityLabel={t("a11y_labels.waitlist")}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.guestZoneChoice")}</Text>
              <Text tone="secondary" variant="caption">
                {t('booking_ui.zoneHelp')}
              </Text>
            </View>
            <Toggle
              value={payload.guest_zone_choice_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, guest_zone_choice_enabled: v })
              }
              accessibilityLabel={t("a11y_labels.guestZoneChoice")}
            />
          </View>
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t('booking_ui.noShow')}</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.emailReminders")}</Text>
              <Text tone="secondary" variant="caption">
                {t('booking_ui.emailHelp')}
              </Text>
            </View>
            <Toggle
              value={payload.noshow_reminders_email_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, noshow_reminders_email_enabled: v })
              }
              accessibilityLabel={t("a11y_labels.emailReminders")}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t('booking_ui.whatsapp')}{isPremium ? '' : ' · Premium'}</Text>
              <Text tone="secondary" variant="caption">
                {isPremium
                  ? t('booking_ui.whatsappHelp')
                  : t('booking_ui.whatsappLocked')}
              </Text>
            </View>
            <Toggle
              value={payload.noshow_reminders_whatsapp_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, noshow_reminders_whatsapp_enabled: v })
              }
              disabled={!isPremium}
              accessibilityLabel={t("a11y_labels.whatsappReminders")}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.requireReconfirmation")}</Text>
              <Text tone="secondary" variant="caption">
                {t('booking_ui.reconfirmHelp')}
              </Text>
            </View>
            <Toggle
              value={payload.noshow_reconfirmation_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, noshow_reconfirmation_enabled: v })
              }
              accessibilityLabel={t("a11y_labels.reconfirmRequired")}
            />
          </View>
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t("inline_text.prepaidDeposit")}</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t('booking_ui.enablePrepaid')}{mollieOk ? '' : ` · ${t('booking_ui.needsMollie')}`}</Text>
              <Text tone="secondary" variant="caption">
                {mollieOk
                  ? t('booking_ui.prepaidHelp')
                  : t('booking_ui.prepaidLocked')}
              </Text>
            </View>
            <Toggle
              value={payload.noshow_prepaid_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, noshow_prepaid_enabled: v })
              }
              disabled={!mollieOk}
              accessibilityLabel={t("a11y_labels.prepaidDeposit")}
            />
          </View>
          {payload.noshow_prepaid_enabled ? (
            <>
              <Input
                label={t("settings_fields.depositPerGuest")}
                keyboardType="decimal-pad"
                value={prepaidAmountInput}
                onChangeText={(raw) => {
                  setPrepaidAmountInput(raw);
                  const cents = centsFromEuroInput(raw);
                  if (cents !== null) {
                    setPayload({ ...payload, noshow_prepaid_amount_cents: cents });
                  }
                }}
                hint={t('booking_ui.minPerGuest', { amount: (MIN_PREPAID_AMOUNT_CENTS / 100).toFixed(2) })}
              />
              <Select
                label={t("settings_fields.appliesToPartiesOf")}
                value={
                  payload.noshow_prepaid_threshold == null
                    ? ''
                    : String(payload.noshow_prepaid_threshold)
                }
                options={prepaidThresholdOptions}
                onChange={(v) =>
                  setPayload({ ...payload, noshow_prepaid_threshold: Number(v) })
                }
              />
            </>
          ) : null}
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t("inline_text.confirmationTemplates")}</Text>
          <Text variant="caption" tone="secondary">
            Placeholders: {KNOWN_PLACEHOLDERS.map((p) => `{${p}}`).join(', ')}.
            {' '}
            {'{restaurant}'} is required when the template is non-empty.
          </Text>
          <Input
            label={t("settings_fields.dutchTemplate")}
            multiline
            numberOfLines={4}
            value={payload.confirmation_template_nl}
            onChangeText={(v) => setPayload({ ...payload, confirmation_template_nl: v })}
            style={styles.textarea}
          />
          <Input
            label={t("settings_fields.englishTemplate")}
            multiline
            numberOfLines={4}
            value={payload.confirmation_template_en}
            onChangeText={(v) => setPayload({ ...payload, confirmation_template_en: v })}
            style={styles.textarea}
          />
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t("inline_text.bookingQuestions")}</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.askAllergies")}</Text>
            </View>
            <Toggle
              value={payload.booking_question_allergies}
              onValueChange={(v) =>
                setPayload({ ...payload, booking_question_allergies: v })
              }
              accessibilityLabel={t("a11y_labels.askAllergies")}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.askOccasion")}</Text>
            </View>
            <Toggle
              value={payload.booking_question_occasion}
              onValueChange={(v) =>
                setPayload({ ...payload, booking_question_occasion: v })
              }
              accessibilityLabel={t("a11y_labels.askOccasion")}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.askSpecialRequests")}</Text>
            </View>
            <Toggle
              value={payload.booking_question_requests}
              onValueChange={(v) =>
                setPayload({ ...payload, booking_question_requests: v })
              }
              accessibilityLabel={t("a11y_labels.askSpecialRequests")}
            />
          </View>
        </Card>

        {localError ? (
          <Card padding="md" style={styles.errorCard}>
            <Text tone="danger">{localError}</Text>
          </Card>
        ) : null}

        <View style={styles.footer}>
          <Text tone="secondary" variant="caption" style={styles.dirtyLabel}>
            {dirty ? t('settings_ui.unsaved') : t('settings_ui.allSaved')}
          </Text>
          <Button
            label={t('common.saveChanges')}
            onPress={onSave}
            loading={state.saving}
            disabled={!dirty || !!localError || disabled}
            fullWidth
          />
          {offline ? (
            <Text tone="secondary" variant="caption" style={styles.offlineHint}>
              {t('settings_ui.reconnect')}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: semantic.bg.default },
  body: { padding: spacing.lg, gap: spacing.md },
  card: { gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  errorCard: { borderWidth: 1, borderColor: semantic.status.danger },
  errorText: { color: semantic.status.danger },
  infoCard: { backgroundColor: semantic.bg.muted },
  center: {
    flex: 1,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: semantic.bg.default,
  },
  footer: { gap: spacing.sm, marginTop: spacing.md },
  dirtyLabel: { textAlign: 'center' },
  offlineHint: { textAlign: 'center' },
  textarea: { minHeight: 96, textAlignVertical: 'top' },
});
