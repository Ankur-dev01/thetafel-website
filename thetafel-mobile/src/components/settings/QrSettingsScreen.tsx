// Phase 12 · QR settings editor.
// GET /api/dashboard/settings/qr → QrSettingsInitialData
// POST /api/dashboard/settings/qr ← QrSettingsPayload

import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ACCENT_COLOR_RE,
  MENU_LANGUAGE_OPTIONS,
  type QrMenuLanguage,
  type QrSettingsPayload,
} from '@/api/settings';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, Input, Select, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useIsOffline } from '@/hooks/useNetworkStatus';
import { useQrSettings } from '@/hooks/useDashboardSettings';
import { errorMessage } from '@/lib/apiErrors';

const languageLabels: Record<QrMenuLanguage, string> = {
  nl: 'Dutch only',
  en: 'English only',
  nl_en: 'Dutch + English',
};

const languageOptions = MENU_LANGUAGE_OPTIONS.map((v) => ({
  value: v,
  label: languageLabels[v],
}));

export function QrSettingsScreen() {
  const state = useQrSettings();
  const toast = useToast();
  const offline = useIsOffline();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();

  const initial = state.data?.config ?? null;
  const [payload, setPayload] = useState<QrSettingsPayload | null>(null);

  // Hydrate form state when server data arrives.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initial) setPayload(initial);
  }, [initial]);

  const dirty = useMemo(() => {
    if (!payload || !initial) return false;
    return (Object.keys(initial) as (keyof QrSettingsPayload)[]).some(
      (k) => payload[k] !== initial[k],
    );
  }, [payload, initial]);

  const localError = useMemo(() => {
    if (!payload) return null;
    if (!(MENU_LANGUAGE_OPTIONS as readonly string[]).includes(payload.qr_menu_language)) {
      return 'Menu language is invalid.';
    }
    if (!ACCENT_COLOR_RE.test(payload.qr_widget_accent_color)) {
      return 'Accent colour must be a 6-digit hex like #e84f03.';
    }
    if (!payload.qr_pay_now_enabled && !payload.qr_pay_at_table_enabled) {
      return 'Enable at least one payment method (pay-now or pay-at-table).';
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
          title={t("errors_detail.qrSettings")}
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

  if (!state.data.serviceQrEnabled) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.body}>
          <Card padding="lg">
            <Text variant="h2">QR ordering is not enabled</Text>
            <Text tone="secondary" style={styles.paragraph}>
              Enable QR service on the web dashboard first, then come back
              here to configure auto-accept, menu language, accent colour
              and payment methods.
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
          <Text variant="h3">{t("inline_text.orderFlow")}</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Auto-accept orders</Text>
              <Text tone="secondary" variant="caption">
                Skip the pending state and send new QR orders straight to the kitchen.
              </Text>
            </View>
            <Toggle
              value={payload.qr_auto_accept}
              onValueChange={(v) => setPayload({ ...payload, qr_auto_accept: v })}
              accessibilityLabel={t("a11y_labels.autoAcceptQr")}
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
              value={payload.qr_item_notes_enabled}
              onValueChange={(v) => setPayload({ ...payload, qr_item_notes_enabled: v })}
              accessibilityLabel={t("a11y_labels.qrItemNotes")}
            />
          </View>
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t("inline_text.menuLanguage")}</Text>
          <Select
            label={t("settings_fields.languageShownToGuests")}
            value={payload.qr_menu_language}
            options={languageOptions}
            onChange={(v) => setPayload({ ...payload, qr_menu_language: v })}
          />
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t("inline_text.widgetAccent")}</Text>
          <View style={styles.accentRow}>
            <View
              style={[
                styles.swatch,
                {
                  backgroundColor: ACCENT_COLOR_RE.test(payload.qr_widget_accent_color)
                    ? payload.qr_widget_accent_color
                    : semantic.bg.muted,
                },
              ]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <View style={styles.accentInput}>
              <Input
                label={t("misc_fields.accentColourHex")}
                autoCapitalize="none"
                autoCorrect={false}
                value={payload.qr_widget_accent_color}
                onChangeText={(v) =>
                  setPayload({ ...payload, qr_widget_accent_color: v })
                }
                placeholder="#e84f03"
                hint="6-digit hex, e.g. #e84f03."
              />
            </View>
          </View>
        </Card>

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t("inline_text.paymentMethods")}</Text>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>Pay now (online)</Text>
              <Text tone="secondary" variant="caption">
                Guests pay when placing the order.
              </Text>
            </View>
            <Toggle
              value={payload.qr_pay_now_enabled}
              onValueChange={(v) => setPayload({ ...payload, qr_pay_now_enabled: v })}
              accessibilityLabel={t("a11y_labels.payNow")}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text>{t("inline_text.payAtTable")}</Text>
              <Text tone="secondary" variant="caption">
                Guests pay after service.
              </Text>
            </View>
            <Toggle
              value={payload.qr_pay_at_table_enabled}
              onValueChange={(v) =>
                setPayload({ ...payload, qr_pay_at_table_enabled: v })
              }
              accessibilityLabel={t("a11y_labels.payAtTableA11y")}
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
  accentRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: semantic.border.strong,
  },
  accentInput: {
    flex: 1,
  },
});
