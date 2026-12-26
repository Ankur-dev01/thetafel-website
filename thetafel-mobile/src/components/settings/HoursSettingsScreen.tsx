// Phase 12 · Opening hours editor.
// GET /api/dashboard/settings/hours → HoursEditorInitialData
// POST /api/dashboard/settings/hours ← HoursSavePayload
//
// Backend model: a closed day is the *absence* of a row (not is_active=false).
// If `hoursPerServiceOverride` is off, only the 'all' scope is authoritative
// and per-service rows must be empty. If it's on, per-service rows
// (reservations/takeaway/qr) drive availability and the 'all' scope must
// be empty. `closes_next_day` is derived from close < open (HH:MM lex
// compare) when both are set.

import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  type AvailabilityRow,
  type DayConfig,
  type DayOfWeek,
  type HoursSavePayload,
  type ServiceScope,
} from '@/api/settings';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, Input, Tabs, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useIsOffline } from '@/hooks/useNetworkStatus';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { useHoursSettings } from '@/hooks/useDashboardSettings';
import { errorMessage } from '@/lib/apiErrors';

const DAY_LABELS: Record<DayOfWeek, string> = {
  1: 'hours_ui.monday',
  2: 'hours_ui.tuesday',
  3: 'hours_ui.wednesday',
  4: 'hours_ui.thursday',
  5: 'hours_ui.friday',
  6: 'hours_ui.saturday',
  7: 'hours_ui.sunday',
};

const DAYS: readonly DayOfWeek[] = [1, 2, 3, 4, 5, 6, 7];

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const SCOPE_LABELS: Record<Exclude<ServiceScope, 'all'>, string> = {
  reservations: 'hours_ui.reservations',
  takeaway: 'hours_ui.takeaway',
  qr: 'hours_ui.qr',
};

function emptyDay(): DayConfig {
  return {
    enabled: false,
    openTime: '',
    closeTime: '',
    tagBrunch: false,
    tagLunch: false,
    tagDinner: false,
  };
}

function emptyWeek(): Record<DayOfWeek, DayConfig> {
  return {
    1: emptyDay(),
    2: emptyDay(),
    3: emptyDay(),
    4: emptyDay(),
    5: emptyDay(),
    6: emptyDay(),
    7: emptyDay(),
  };
}

function cloneDays(
  src: Record<ServiceScope, Record<DayOfWeek, DayConfig>>,
): Record<ServiceScope, Record<DayOfWeek, DayConfig>> {
  return {
    all: { ...src.all },
    reservations: { ...src.reservations },
    takeaway: { ...src.takeaway },
    qr: { ...src.qr },
  };
}

function toPayload(
  override: boolean,
  days: Record<ServiceScope, Record<DayOfWeek, DayConfig>>,
): HoursSavePayload {
  const rows: AvailabilityRow[] = [];
  const scopes: ServiceScope[] = override ? ['reservations', 'takeaway', 'qr'] : ['all'];
  for (const scope of scopes) {
    for (const day of DAYS) {
      const cfg = days[scope][day];
      if (!cfg.enabled) continue;
      rows.push({
        day_of_week: day,
        service_scope: scope,
        open_time: cfg.openTime,
        close_time: cfg.closeTime,
        closes_next_day: cfg.closeTime <= cfg.openTime,
        tag_brunch: cfg.tagBrunch,
        tag_lunch: cfg.tagLunch,
        tag_dinner: cfg.tagDinner,
      });
    }
  }
  return { hoursPerServiceOverride: override, rows };
}

export function HoursSettingsScreen() {
  const state = useHoursSettings();
  const toast = useToast();
  const offline = useIsOffline();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();

  const [override, setOverride] = useState<boolean>(false);
  const [days, setDays] = useState<Record<ServiceScope, Record<DayOfWeek, DayConfig>>>(
    () => ({ all: emptyWeek(), reservations: emptyWeek(), takeaway: emptyWeek(), qr: emptyWeek() }),
  );
  const [initialized, setInitialized] = useState(false);
  const [activeScope, setActiveScope] = useState<Exclude<ServiceScope, 'all'>>('reservations');

  // Hydrate draft hours when server data lands.
  useEffect(() => {
    if (!state.data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOverride(state.data.hoursPerServiceOverride);
    setDays(cloneDays(state.data.days));
    setInitialized(true);
  }, [state.data]);

  const dirty = useMemo(() => {
    if (!state.data) return false;
    if (state.data.hoursPerServiceOverride !== override) return true;
    return JSON.stringify(state.data.days) !== JSON.stringify(days);
  }, [state.data, override, days]);

  useUnsavedChangesGuard(dirty);

  // The problem with one day's times, or null. Shown under that day and, for
  // the first problem, again next to the save button.
  function dayError(scope: ServiceScope, day: DayOfWeek): string | null {
    const cfg = days[scope][day];
    if (!cfg.enabled) return null;
    if (!HHMM_RE.test(cfg.openTime)) return t('hours_ui.errOpen', { day: t(DAY_LABELS[day]) });
    if (!HHMM_RE.test(cfg.closeTime)) return t('hours_ui.errClose', { day: t(DAY_LABELS[day]) });
    if (cfg.openTime === cfg.closeTime) return t('hours_ui.errEqual', { day: t(DAY_LABELS[day]) });
    return null;
  }

  // Plain computation: the React Compiler memoizes it.
  const localError = (() => {
    const activeScopes: ServiceScope[] = override ? ['reservations', 'takeaway', 'qr'] : ['all'];
    for (const scope of activeScopes) {
      for (const day of DAYS) {
        const err = dayError(scope, day);
        if (err) {
          return override ? `${t(SCOPE_LABELS[scope as Exclude<ServiceScope, 'all'>])}: ${err}` : err;
        }
      }
    }
    return null;
  })();

  async function onSave() {
    const payload = toPayload(override, days);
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
        <Text tone="secondary">{t('common.loading')}</Text>
      </View>
    );
  }

  if (state.error && !state.data) {
    return (
      <View style={styles.center}>
        <ErrorState
          title={t("errors_detail.openingHours")}
          message={errorMessage(state.error, t)}
          onRetry={state.refresh}
        />
      </View>
    );
  }

  if (!state.data || !initialized) {
    return (
      <View style={styles.center}>
        <Text tone="secondary">{t("common.noData")}</Text>
      </View>
    );
  }

  const disabled = state.saving || offline;
  const activeScopeForRender: ServiceScope = override ? activeScope : 'all';

  function updateDay(
    scope: ServiceScope,
    day: DayOfWeek,
    patch: Partial<DayConfig>,
  ) {
    setDays((prev) => ({
      ...prev,
      [scope]: { ...prev[scope], [day]: { ...prev[scope][day], ...patch } },
    }));
  }

  function toggleOverride(next: boolean) {
    // Backend requires 'all' to be empty when override is on and per-service
    // to be empty when it is off. Rather than silently discarding rows on
    // the user's behalf, keep local state and let the payload builder emit
    // only the scopes that match the flag.
    setOverride(next);
  }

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
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text variant="h3">{t('hours_ui.perService')}</Text>
              <Text tone="secondary" variant="caption">
                {t('hours_ui.perServiceHelp')}
              </Text>
            </View>
            <Toggle
              value={override}
              onValueChange={toggleOverride}
              accessibilityLabel={t("a11y_labels.perServiceOverride")}
            />
          </View>
        </Card>

        {override ? (
          <Tabs<Exclude<ServiceScope, 'all'>>
            items={(['reservations', 'takeaway', 'qr'] as const).map((s) => ({
              value: s,
              label: t(SCOPE_LABELS[s]),
            }))}
            value={activeScope}
            onChange={setActiveScope}
          />
        ) : null}

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">
            {override ? t(SCOPE_LABELS[activeScope]) : t('hours_ui.weekly')}
          </Text>
          {DAYS.map((day) => {
            const cfg = days[activeScopeForRender][day];
            return (
              <View key={day} style={styles.dayCard}>
                <View style={styles.row}>
                  <Text variant="bodyStrong">{t(DAY_LABELS[day])}</Text>
                  <Toggle
                    value={cfg.enabled}
                    onValueChange={(v) =>
                      updateDay(activeScopeForRender, day, { enabled: v })
                    }
                    accessibilityLabel={t('hours_ui.dayOpenA11y', { day: t(DAY_LABELS[day]) })}
                  />
                </View>
                {cfg.enabled ? (
                  <>
                    <View style={styles.timeRow}>
                      <View style={styles.timeCol}>
                        <Input
                          label={t("labels.open")}
                          value={cfg.openTime}
                          onChangeText={(v) =>
                            updateDay(activeScopeForRender, day, { openTime: v })
                          }
                          placeholder="17:30"
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      </View>
                      <View style={styles.timeCol}>
                        <Input
                          label={t("common.close")}
                          value={cfg.closeTime}
                          onChangeText={(v) =>
                            updateDay(activeScopeForRender, day, { closeTime: v })
                          }
                          placeholder="23:00"
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      </View>
                    </View>
                    {dayError(activeScopeForRender, day) ? (
                      <Text tone="danger" variant="caption">
                        {dayError(activeScopeForRender, day)}
                      </Text>
                    ) : null}
                    {HHMM_RE.test(cfg.openTime) &&
                    HHMM_RE.test(cfg.closeTime) &&
                    cfg.closeTime <= cfg.openTime ? (
                      <Text tone="secondary" variant="caption">
                        {t('hours_ui.nextDay')}
                      </Text>
                    ) : null}
                    <View style={styles.tagsRow}>
                      <Button
                        label={t("settings_fields.brunch")}
                        variant={cfg.tagBrunch ? 'primary' : 'ghost'}
                        size="sm"
                        onPress={() =>
                          updateDay(activeScopeForRender, day, { tagBrunch: !cfg.tagBrunch })
                        }
                      />
                      <Button
                        label={t("settings_fields.lunch")}
                        variant={cfg.tagLunch ? 'primary' : 'ghost'}
                        size="sm"
                        onPress={() =>
                          updateDay(activeScopeForRender, day, { tagLunch: !cfg.tagLunch })
                        }
                      />
                      <Button
                        label={t("settings_fields.dinner")}
                        variant={cfg.tagDinner ? 'primary' : 'ghost'}
                        size="sm"
                        onPress={() =>
                          updateDay(activeScopeForRender, day, { tagDinner: !cfg.tagDinner })
                        }
                      />
                    </View>
                  </>
                ) : (
                  <Text tone="secondary" variant="caption">
                    {t('hours_ui.closed')}
                  </Text>
                )}
              </View>
            );
          })}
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
  dayCard: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: semantic.border.strong,
    borderRadius: 12,
    gap: spacing.sm,
  },
  timeRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  timeCol: {
    flex: 1,
  },
  tagsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
});
