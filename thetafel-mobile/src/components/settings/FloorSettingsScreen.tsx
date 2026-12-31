// Phase 12 · Floor plan editor (zones + tables).
// GET /api/dashboard/settings/floor → FloorPlanInitialData
// POST /api/dashboard/settings/floor ← FloorSavePayload
//
// Zone create/delete is NOT in scope here (that lives in onboarding) —
// only zone rename/reorder-preserved is supported. Tables can be edited,
// added, and soft-deleted (deletedTableIds). Backend returns 409 with
// `table_has_future_bookings` when a deletion would strand a future
// booking; the response is surfaced as-is without automatic retries.

import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  MAX_SEATS,
  MAX_TABLE_LABEL_LENGTH,
  MAX_ZONE_NAME_LENGTH,
  MIN_SEATS,
  type FloorSavePayload,
  type FloorTable,
  type FloorTablePatch,
  type FloorZonePatch,
} from '@/api/settings';
import { Card, ErrorState, useToast } from '@/components/composite';
import { Button, IconButton, Input, Select, Text, Toggle } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { useIsOffline } from '@/hooks/useNetworkStatus';
import { useFloorSettings } from '@/hooks/useDashboardSettings';
import { errorMessage } from '@/lib/apiErrors';

type LocalZone = { id: string; name: string; displayOrder: number };
type LocalTable = {
  clientId: string; // stable local key
  id: string | null; // null = newly added
  zoneId: string;
  label: string;
  seats: number;
  isBookable: boolean;
  isQrEnabled: boolean;
};

function tableFromServer(t: FloorTable): LocalTable {
  return {
    clientId: `s:${t.id}`,
    id: t.id,
    zoneId: t.zoneId,
    label: t.label,
    seats: t.seats,
    isBookable: t.isBookable,
    isQrEnabled: t.isQrEnabled,
  };
}

function toPayload(
  zones: LocalZone[],
  tables: LocalTable[],
  deletedTableIds: string[],
): FloorSavePayload {
  const zonePatches: FloorZonePatch[] = zones.map((z) => ({
    id: z.id,
    name: z.name.trim(),
    display_order: z.displayOrder,
  }));
  const tablePatches: FloorTablePatch[] = tables.map((t) => ({
    id: t.id,
    zone_id: t.zoneId,
    label: t.label.trim(),
    seats: t.seats,
    is_bookable: t.isBookable,
    is_qr_enabled: t.isQrEnabled,
  }));
  return { zones: zonePatches, tables: tablePatches, deletedTableIds };
}

let nextLocalId = 1;

export function FloorSettingsScreen() {
  const state = useFloorSettings();
  const toast = useToast();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const offline = useIsOffline();

  const [zones, setZones] = useState<LocalZone[]>([]);
  const [tables, setTables] = useState<LocalTable[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [initialized, setInitialized] = useState(false);
  const [blockedTables, setBlockedTables] = useState<string[]>([]);

  // Hydrate the draft zones from server data when it (re)loads.
  useEffect(() => {
    if (!state.data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setZones(
      state.data.zones.map((z) => ({
        id: z.id,
        name: z.name,
        displayOrder: z.displayOrder,
      })),
    );
    const flat: LocalTable[] = [];
    for (const zone of state.data.zones) {
      const rows = state.data.tablesByZone[zone.id] ?? [];
      for (const t of rows) flat.push(tableFromServer(t));
    }
    setTables(flat);
    setDeletedIds([]);
    setInitialized(true);
    setBlockedTables([]);
  }, [state.data]);

  // Removed rows are gone from the draft, so read their name from the saved floor plan.
  const serverTableLabel = (id: string): string => {
    for (const rows of Object.values(state.data?.tablesByZone ?? {})) {
      const match = rows.find((row) => row.id === id);
      if (match) return match.label;
    }
    return '—';
  };

  const dirty = useMemo(() => {
    if (!state.data) return false;
    if (deletedIds.length > 0) return true;
    if (tables.some((t) => t.id === null)) return true;
    for (const z of zones) {
      const orig = state.data.zones.find((o) => o.id === z.id);
      if (!orig) return true;
      if (orig.name !== z.name) return true;
      if (orig.displayOrder !== z.displayOrder) return true;
    }
    const originalById = new Map<string, FloorTable>();
    for (const zone of state.data.zones) {
      for (const t of state.data.tablesByZone[zone.id] ?? []) originalById.set(t.id, t);
    }
    for (const t of tables) {
      if (t.id === null) continue;
      const orig = originalById.get(t.id);
      if (!orig) return true;
      if (
        orig.label !== t.label.trim() ||
        orig.seats !== t.seats ||
        orig.zoneId !== t.zoneId ||
        orig.isBookable !== t.isBookable ||
        orig.isQrEnabled !== t.isQrEnabled
      ) {
        return true;
      }
    }
    return false;
  }, [zones, tables, deletedIds, state.data]);

  // Plain computation: the React Compiler memoizes it.
  const localError = (() => {
    for (const z of zones) {
      const trimmed = z.name.trim();
      if (trimmed.length === 0) return t('validation.zoneNameEmpty');
      if (trimmed.length > MAX_ZONE_NAME_LENGTH) {
        return t('validation.zoneNameTooLong', { max: MAX_ZONE_NAME_LENGTH });
      }
    }
    const zoneIds = new Set(zones.map((z) => z.id));
    for (const tbl of tables) {
      const label = tbl.label.trim();
      if (label.length === 0) return t('validation.tableLabelEmpty');
      if (label.length > MAX_TABLE_LABEL_LENGTH) {
        return t('validation.tableLabelTooLong', { max: MAX_TABLE_LABEL_LENGTH });
      }
      if (!Number.isInteger(tbl.seats) || tbl.seats < MIN_SEATS || tbl.seats > MAX_SEATS) {
        return t('validation.seatsRange', { min: MIN_SEATS, max: MAX_SEATS });
      }
      if (!zoneIds.has(tbl.zoneId)) return t('validation.tableUnknownZone');
    }
    return null;
  })();

  useUnsavedChangesGuard(dirty);

  async function onSave() {
    setBlockedTables([]);
    const payload = toPayload(zones, tables, deletedIds);
    const result = await state.save(payload);
    if (result.ok) {
      toast.show(t('common.saved'), 'success');
      return;
    }
    if (result.code === 'table_has_future_bookings') {
      const blocked = (result.error.details as { blockedTableIds?: unknown } | undefined)
        ?.blockedTableIds;
      if (Array.isArray(blocked)) {
        setBlockedTables(blocked.filter((x): x is string => typeof x === 'string'));
      }
      toast.show(t('floor_ui.blockedDelete'), 'error');
      return;
    }
    toast.show(errorMessage(result.error, t), 'error');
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
          title={t("errors_detail.floorPlan")}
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

  const zoneOptions = zones.map((z) => ({ value: z.id, label: z.name.trim() || '(unnamed)' }));
  const disabled = state.saving || offline;
  const blockedSet = new Set(blockedTables);

  function addTable(zoneId: string) {
    const clientId = `n:${nextLocalId++}`;
    setTables((prev) => [
      ...prev,
      {
        clientId,
        id: null,
        zoneId,
        label: '',
        seats: 2,
        isBookable: true,
        isQrEnabled: false,
      },
    ]);
  }

  function updateTable(clientId: string, patch: Partial<LocalTable>) {
    setTables((prev) =>
      prev.map((t) => (t.clientId === clientId ? { ...t, ...patch } : t)),
    );
  }

  function removeTable(t: LocalTable) {
    if (t.id === null) {
      setTables((prev) => prev.filter((row) => row.clientId !== t.clientId));
    } else {
      setDeletedIds((prev) => (prev.includes(t.id as string) ? prev : [...prev, t.id as string]));
      setTables((prev) => prev.filter((row) => row.clientId !== t.clientId));
    }
  }

  function undoDelete(id: string) {
    setDeletedIds((prev) => prev.filter((x) => x !== id));
    // Restore from server state
    const originalTable = (() => {
      if (!state.data) return null;
      for (const zone of state.data.zones) {
        const rows = state.data.tablesByZone[zone.id] ?? [];
        const hit = rows.find((r) => r.id === id);
        if (hit) return hit;
      }
      return null;
    })();
    if (originalTable) {
      setTables((prev) => [...prev, tableFromServer(originalTable)]);
    }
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

        {blockedTables.length > 0 ? (
          <Card padding="md" style={styles.errorCard}>
            <Text tone="danger">
              {t('floor_ui.blockedTitle')}
            </Text>
            {blockedTables.map((id) => (
              <View key={id} style={styles.blockedRow}>
                <Text tone="danger">· {id}</Text>
                <Button
                  label={t("labels.restore")}
                  variant="secondary"
                  size="sm"
                  onPress={() => undoDelete(id)}
                />
              </View>
            ))}
            <Text tone="secondary" variant="caption">
              {t('floor_ui.blockedHelp')}
            </Text>
          </Card>
        ) : null}

        <Card padding="lg" style={styles.card}>
          <Text variant="h3">{t('floor_ui.zones')}</Text>
          <Text tone="secondary" variant="caption">
            {t('floor_ui.zonesHelp')}
          </Text>
          {zones.map((zone) => (
            <Input
              key={zone.id}
              label={t('floor_ui.zoneN', { n: zone.displayOrder + 1 })}
              value={zone.name}
              onChangeText={(v) =>
                setZones((prev) =>
                  prev.map((z) => (z.id === zone.id ? { ...z, name: v } : z)),
                )
              }
            />
          ))}
        </Card>

        {zones.map((zone) => {
          const zoneTables = tables.filter((t) => t.zoneId === zone.id);
          return (
            <Card key={zone.id} padding="lg" style={styles.card}>
              <Text variant="h3">{zone.name.trim() || '(unnamed zone)'}</Text>
              {zoneTables.length === 0 ? (
                <Text tone="secondary" variant="caption">
                  {t('floor_ui.noTables')}
                </Text>
              ) : null}
              {zoneTables.map((tbl) => (
                <View key={tbl.clientId} style={styles.tableCard}>
                  <View style={styles.tableHeader}>
                    <Text variant="bodyStrong">
                      {tbl.label.trim() || t('floor_ui.unlabeled')}
                      {tbl.id === null ? `  · ${t('floor_ui.new')}` : ''}
                    </Text>
                    <IconButton
                      icon="trash"
                      color={semantic.status.danger}
                      accessibilityLabel={t('floor_ui.deleteTable', { label: tbl.label || '' })}
                      onPress={() => removeTable(tbl)}
                    />
                  </View>
                  <Input
                    label={t("settings_fields.labelField")}
                    value={tbl.label}
                    onChangeText={(v) => updateTable(tbl.clientId, { label: v })}
                  />
                  <Input
                    label={t("settings_fields.seats")}
                    keyboardType="number-pad"
                    value={String(tbl.seats)}
                    onChangeText={(raw) => {
                      const n = Number(raw.trim());
                      if (Number.isInteger(n)) updateTable(tbl.clientId, { seats: n });
                    }}
                  />
                  <Select
                    label={t("bookings_fields.zone")}
                    value={tbl.zoneId}
                    options={zoneOptions}
                    onChange={(v) => updateTable(tbl.clientId, { zoneId: v })}
                  />
                  <View style={styles.row}>
                    <View style={styles.rowText}>
                      <Text>{t("inline_text.bookableOnline")}</Text>
                    </View>
                    <Toggle
                      value={tbl.isBookable}
                      onValueChange={(v) => updateTable(tbl.clientId, { isBookable: v })}
                      accessibilityLabel={t('floor_ui.bookableA11y', { label: tbl.label })}
                    />
                  </View>
                  <View style={styles.row}>
                    <View style={styles.rowText}>
                      <Text>{t('floor_ui.qrEnabled')}</Text>
                      <Text tone="secondary" variant="caption">
                        {tbl.id === null
                          ? t('floor_ui.qrNew')
                          : t('floor_ui.qrOff')}
                      </Text>
                    </View>
                    <Toggle
                      value={tbl.isQrEnabled}
                      onValueChange={(v) => updateTable(tbl.clientId, { isQrEnabled: v })}
                      disabled={tbl.id === null}
                      accessibilityLabel={t('floor_ui.qrA11y', { label: tbl.label })}
                    />
                  </View>
                  {blockedSet.has(tbl.id ?? '') ? (
                    <Text tone="danger" variant="caption">
                      {t('floor_ui.deleteBlocked')}
                    </Text>
                  ) : null}
                </View>
              ))}
              <Button
                label={t('floor_ui.addTable', { zone: zone.name.trim() || t('floor_ui.zone') })}
                icon="plus"
                variant="secondary"
                onPress={() => addTable(zone.id)}
              />
            </Card>
          );
        })}

        {deletedIds.length > 0 ? (
          <Card padding="md" style={styles.infoCard}>
            <Text variant="caption" tone="secondary">
              {t('floor_ui.markedForDeletion')}
            </Text>
            {deletedIds.map((id) => (
              <View key={id} style={styles.blockedRow}>
                <Text tone="secondary" variant="caption">
                  · {serverTableLabel(id)}
                </Text>
                <Button
                  label={t("labels.restore")}
                  variant="ghost"
                  size="sm"
                  onPress={() => undoDelete(id)}
                />
              </View>
            ))}
          </Card>
        ) : null}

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
  errorCard: { borderWidth: 1, borderColor: semantic.status.danger, gap: spacing.sm },
  errorText: { color: semantic.status.danger },
  infoCard: { backgroundColor: semantic.bg.muted, gap: spacing.sm },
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
  tableCard: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: semantic.border.strong,
    borderRadius: 12,
    gap: spacing.sm,
  },
  tableHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
