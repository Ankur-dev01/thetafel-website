// Phase 12 · Ordering (takeaway) settings editor.
// GET /api/dashboard/settings/ordering → OrderingInitialData
// POST /api/dashboard/settings/ordering ← OrderingPayload

import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  MIN_ORDER_CENTS_MAX,
  PREP_TIME_OPTIONS,
  SLOT_INTERVAL_OPTIONS,
  type OrderingPayload,
} from '@/api/settings';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, Input, Select, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useIsOffline } from '@/hooks/useNetworkStatus';
import { useOrderingSettings } from '@/hooks/useDashboardSettings';
import { errorMessage } from '@/lib/apiErrors';

const prepTimeOptions = PREP_TIME_OPTIONS.map((v) => ({
  value: String(v),
  label: `${v} min`,
}));
const slotIntervalOptions = SLOT_INTERVAL_OPTIONS.map((v) => ({
  value: String(v),
  label: `${v} min`,
}));

function centsFromEuroInput(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '') return 0;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

function euroFromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function OrderingSettingsScreen() {
  const state = useOrderingSettings();
  const toast = useToast();
  const offline = useIsOffline();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();

  const initial = state.data?.config ?? null;
  const [payload, setPayload] = useState<OrderingPayload | null>(null);
  const [minOrderInput, setMinOrderInput] = useState('0.00');

  // Hydrate form state when server data arrives.
  useEffect(() => {
    if (initial) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPayload(initial);
      setMinOrderInput(euroFromCents(initial.takeaway_min_order_cents));
    }
  }, [initial]);

  const dirty = useMemo(() => {
    if (!payload || !initial) return false;
    return (Object.keys(initial) as (keyof OrderingPayload)[]).some(
      (k) => payload[k] !== initial[k],
    );
  }, [payload, initial]);

  const localError = useMemo(() => {
    if (!payload) return null;
    if (!(PREP_TIME_OPTIONS as readonly number[]).includes(payload.takeaway_prep_time_minutes)) {
      return 'Preparation time is invalid.';
    }
    if (
      !(SLOT_INTERVAL_OPTIONS as readonly number[]).includes(payload.takeaway_slot_interval_minutes)
    ) {
      return 'Slot interval is invalid.';
    }
    if (payload.takeaway_min_order_cents < 0) {
      return 'Minimum order cannot be negative.';
    }
    if (payload.takeaway_min_order_cents > MIN_ORDER_CENTS_MAX) {
      return `Minimum order too high (max €${(MIN_ORDER_CENTS_MAX / 100).toFixed(2)}).`;
    }
    return null;
  }, [payload]);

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
    return (
      <View style={styles.center}>
        <Text tone="secondary">Loading…</Text>
      </View>
    );
  }

  if (state.error && !state.data) {
    return (
      <View style={styles.center}>
        <ErrorState
          title={t("errors_detail.orderingSettings")}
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

  if (!state.data.serviceTakeawayEnabled) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.body}>
          <Card padding="lg">
            <Text variant="h2">{t("inline_text.takeawayNotEnabled")}</Text>
            <Text tone="secondary" style={styles.paragraph}>
              Enable takeaway service on the web dashboard first, then come
              back here to configure prep time, slot interval, and other
              takeaway-ordering rules.
            </Text>
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const disabled = state.saving || offline;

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

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">Availability</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.acceptingOrders")}</Text>
              <Text tone="secondary" variant="caption">
                When off, the takeaway menu is closed to new orders.
              </Text>
            </View>
            <Toggle
              value={payload.takeaway_accepting_orders}
              onValueChange={(v) =>
                setPayload({ ...payload, takeaway_accepting_orders: v })
              }
              accessibilityLabel={t("a11y_labels.acceptingTakeaway")}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.scheduledOrders")}</Text>
              <Text tone="secondary" variant="caption">
                Allow guests to book a pickup time later today or beyond.
              </Text>
            </View>
            <Toggle
              value={payload.takeaway_scheduled_orders_allowed}
              onValueChange={(v) =>
                setPayload({ ...payload, takeaway_scheduled_orders_allowed: v })
              }
              accessibilityLabel={t("a11y_labels.scheduledTakeaway")}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.guestItemNotes")}</Text>
              <Text tone="secondary" variant="caption">
                Allow guests to add free-text notes to individual items.
              </Text>
            </View>
            <Toggle
              value={payload.takeaway_item_notes_allowed}
              onValueChange={(v) =>
                setPayload({ ...payload, takeaway_item_notes_allowed: v })
              }
              accessibilityLabel={t("a11y_labels.takeawayNotes")}
            />
          </View>
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">Timing</Text>
          <Select
            label={t("menu_fields.preparationTime")}
            value={String(payload.takeaway_prep_time_minutes)}
            options={prepTimeOptions}
            onChange={(v) =>
              setPayload({ ...payload, takeaway_prep_time_minutes: Number(v) })
            }
          />
          <Select
            label={t("menu_fields.slotInterval")}
            value={String(payload.takeaway_slot_interval_minutes)}
            options={slotIntervalOptions}
            onChange={(v) =>
              setPayload({ ...payload, takeaway_slot_interval_minutes: Number(v) })
            }
          />
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t("inline_text.minimumOrder")}</Text>
          <Input
            label={t("settings_fields.minimumOrderValue")}
            keyboardType="decimal-pad"
            value={minOrderInput}
            onChangeText={(raw) => {
              setMinOrderInput(raw);
              const cents = centsFromEuroInput(raw);
              if (cents !== null) {
                setPayload({ ...payload, takeaway_min_order_cents: cents });
              }
            }}
            hint="Guests below this basket total cannot place an order."
          />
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
            label={t('common.saveChanges')}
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

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: semantic.bg.default,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  errorCard: {
    borderWidth: 1,
    borderColor: semantic.status.danger,
  },
  errorText: {
    color: semantic.status.danger,
  },
  paragraph: {
    marginTop: spacing.sm,
  },
  center: {
    flex: 1,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: semantic.bg.default,
  },
  footer: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  dirtyLabel: {
    textAlign: 'center',
  },
  offlineHint: {
    textAlign: 'center',
  },
});
