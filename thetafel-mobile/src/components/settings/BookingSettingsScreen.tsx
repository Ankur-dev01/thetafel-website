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
import { palette, semantic, spacing } from '@/design-system';
import { useIsOffline } from '@/hooks/useNetworkStatus';
import { useBookingSettings } from '@/hooks/useDashboardSettings';

const leadOptions = MIN_LEAD_TIME_OPTIONS.map((v) => ({
  value: String(v),
  label:
    v === 0
      ? 'None (until slot start)'
      : v < 60
        ? `${v} min`
        : v === 60
          ? '1 hour'
          : v < 1440
            ? `${v / 60} hours`
            : '1 day',
}));

const partySizeOptions = [
  { value: 'null', label: 'No cap' },
  ...MAX_PARTY_SIZE_ONLINE_OPTIONS.map((v) => ({ value: String(v), label: `${v} guests` })),
];

const bookingWindowOptions = BOOKING_WINDOW_OPTIONS.map((v) => ({
  value: String(v),
  label: v === 365 ? '365 days (1 year)' : `${v} days`,
}));

const prepaidThresholdOptions = PREPAID_THRESHOLD_OPTIONS.map((v) => ({
  value: String(v),
  label: `${v}+ guests`,
}));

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

  const initial = state.data?.rules ?? null;
  const [payload, setPayload] = useState<BookingRulesPayload | null>(null);
  const [prepaidAmountInput, setPrepaidAmountInput] = useState('');

  useEffect(() => {
    if (initial) {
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
      toast.show('Booking rules saved.', 'success');
    } else {
      toast.show(result.error.message, 'error');
    }
  }

  if (state.loading && !state.data) {
    return <LoadingView label="Loading…" />;
  }

  if (state.error && !state.data) {
    return (
      <View style={styles.center}>
        <ErrorState
          title="Could not load booking rules"
          message={state.error.message}
          onRetry={state.refresh}
        />
      </View>
    );
  }

  if (!state.data || !payload) {
    return (
      <View style={styles.center}>
        <Text tone="secondary">No data.</Text>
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
            tintColor={palette.amber}
            colors={[palette.amber]}
          />
        }>
        {state.saveError ? (
          <Card padding="md" style={styles.errorCard}>
            <Text tone="danger" style={styles.errorText}>
              {state.saveError.message}
              {state.saveErrorCode ? ` (${state.saveErrorCode})` : ''}
            </Text>
          </Card>
        ) : null}

        {state.data.hasAdvancedPrepaidWindow ? (
          <Card padding="md" style={styles.infoCard}>
            <Text variant="caption" tone="secondary">
              Advanced prepaid-window rules are configured on this restaurant.
              They are preserved as-is and are only editable on the web dashboard.
            </Text>
          </Card>
        ) : null}

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">Reservations</Text>
          <Select
            label="Minimum lead time"
            value={String(payload.min_lead_time_minutes)}
            options={leadOptions}
            onChange={(v) => setPayload({ ...payload, min_lead_time_minutes: Number(v) })}
          />
          <Select
            label="Booking window"
            value={String(payload.booking_window_days)}
            options={bookingWindowOptions}
            onChange={(v) => setPayload({ ...payload, booking_window_days: Number(v) })}
          />
          <Select
            label="Max party size online"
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
            label="Max guests per slot"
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
            placeholder="Leave empty for no cap"
            hint="Guests, not tables — pacing across concurrent slot times."
          />
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Waitlist</Text>
              <Text tone="secondary" variant="caption">
                Let guests join a waitlist when a slot is full.
              </Text>
            </View>
            <Toggle
              value={payload.waitlist_enabled}
              onValueChange={(v) => setPayload({ ...payload, waitlist_enabled: v })}
              accessibilityLabel="Waitlist enabled"
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Guest zone choice</Text>
              <Text tone="secondary" variant="caption">
                Let guests pick a preferred zone at booking time.
              </Text>
            </View>
            <Toggle
              value={payload.guest_zone_choice_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, guest_zone_choice_enabled: v })
              }
              accessibilityLabel="Guest zone choice"
            />
          </View>
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">No-show handling</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Email reminders</Text>
              <Text tone="secondary" variant="caption">
                Send an email the day before, asking guests to reconfirm.
              </Text>
            </View>
            <Toggle
              value={payload.noshow_reminders_email_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, noshow_reminders_email_enabled: v })
              }
              accessibilityLabel="Email reminders enabled"
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>WhatsApp reminders {isPremium ? '' : '· Premium'}</Text>
              <Text tone="secondary" variant="caption">
                {isPremium
                  ? 'Send a WhatsApp reminder the day before.'
                  : 'Requires Premium — upgrade on the web dashboard to enable.'}
              </Text>
            </View>
            <Toggle
              value={payload.noshow_reminders_whatsapp_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, noshow_reminders_whatsapp_enabled: v })
              }
              disabled={!isPremium}
              accessibilityLabel="WhatsApp reminders enabled"
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Require reconfirmation</Text>
              <Text tone="secondary" variant="caption">
                Bookings that aren&apos;t reconfirmed auto-cancel before the slot.
              </Text>
            </View>
            <Toggle
              value={payload.noshow_reconfirmation_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, noshow_reconfirmation_enabled: v })
              }
              accessibilityLabel="Reconfirmation required"
            />
          </View>
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">Prepaid deposit</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Enable prepaid deposit {mollieOk ? '' : '· Needs Mollie'}</Text>
              <Text tone="secondary" variant="caption">
                {mollieOk
                  ? 'Charge a deposit at booking for parties above the threshold.'
                  : 'Requires a verified Mollie connection — set it up on the web dashboard.'}
              </Text>
            </View>
            <Toggle
              value={payload.noshow_prepaid_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, noshow_prepaid_enabled: v })
              }
              disabled={!mollieOk}
              accessibilityLabel="Prepaid deposit enabled"
            />
          </View>
          {payload.noshow_prepaid_enabled ? (
            <>
              <Input
                label="Deposit per guest (€)"
                keyboardType="decimal-pad"
                value={prepaidAmountInput}
                onChangeText={(raw) => {
                  setPrepaidAmountInput(raw);
                  const cents = centsFromEuroInput(raw);
                  if (cents !== null) {
                    setPayload({ ...payload, noshow_prepaid_amount_cents: cents });
                  }
                }}
                hint={`Minimum €${(MIN_PREPAID_AMOUNT_CENTS / 100).toFixed(2)} per guest.`}
              />
              <Select
                label="Applies to parties of"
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
          <Text variant="h3">Confirmation templates</Text>
          <Text variant="caption" tone="secondary">
            Placeholders: {KNOWN_PLACEHOLDERS.map((p) => `{${p}}`).join(', ')}.
            {' '}
            {'{restaurant}'} is required when the template is non-empty.
          </Text>
          <Input
            label="Dutch template"
            multiline
            numberOfLines={4}
            value={payload.confirmation_template_nl}
            onChangeText={(v) => setPayload({ ...payload, confirmation_template_nl: v })}
            style={styles.textarea}
          />
          <Input
            label="English template"
            multiline
            numberOfLines={4}
            value={payload.confirmation_template_en}
            onChangeText={(v) => setPayload({ ...payload, confirmation_template_en: v })}
            style={styles.textarea}
          />
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">Booking questions</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Ask about allergies</Text>
            </View>
            <Toggle
              value={payload.booking_question_allergies}
              onValueChange={(v) =>
                setPayload({ ...payload, booking_question_allergies: v })
              }
              accessibilityLabel="Ask about allergies"
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Ask about occasion</Text>
            </View>
            <Toggle
              value={payload.booking_question_occasion}
              onValueChange={(v) =>
                setPayload({ ...payload, booking_question_occasion: v })
              }
              accessibilityLabel="Ask about occasion"
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Ask for special requests</Text>
            </View>
            <Toggle
              value={payload.booking_question_requests}
              onValueChange={(v) =>
                setPayload({ ...payload, booking_question_requests: v })
              }
              accessibilityLabel="Ask for special requests"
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
            {dirty ? 'Unsaved changes' : 'All changes saved'}
          </Text>
          <Button
            label="Save changes"
            onPress={onSave}
            loading={state.saving}
            disabled={!dirty || !!localError || disabled}
            fullWidth
          />
          {offline ? (
            <Text tone="secondary" variant="caption" style={styles.offlineHint}>
              Reconnect to save changes.
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  infoCard: { backgroundColor: palette.warm2 },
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
