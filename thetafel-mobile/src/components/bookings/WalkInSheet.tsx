import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Notice, Sheet } from '@/components/composite';
import { FilterPill } from '@/components/kit';
import { Button, Input, Text } from '@/components/primitives';
import { fontFamily, spacing } from '@/design-system';
import type { WalkInBody } from '@/api/bookings';
import { getTables, type TableRow } from '@/api/tables';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  onSubmit: (body: WalkInBody) => Promise<void> | void;
  submitting?: boolean;
};

// Walk-in sheet. The website API requires `zone_id` + `table_ids`. The
// restaurant's zones and tables come from GET /api/dashboard/tables, so the
// host picks a zone and taps the tables instead of typing ids.
export function WalkInSheet({ visible, onDismiss, onSubmit, submitting }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const [fullName, setFullName] = useState('');
  const [partySize, setPartySize] = useState('2');
  const [pickedZoneId, setPickedZoneId] = useState('');
  const [tableIds, setTableIds] = useState<string[]>([]);
  const [tables, setTables] = useState<TableRow[] | null>(null);
  const [tablesState, setTablesState] = useState<'idle' | 'loading' | 'error'>('idle');
  const tablesReq = useRef(0);
  const [phone, setPhone] = useState('');
  const [guestNote, setGuestNote] = useState('');
  const [duration, setDuration] = useState('');

  // Reset form state on the open edge so a prior walk-in's values don't
  // bleed into a fresh entry.
  useEffect(() => {
    if (visible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFullName('');
      setPartySize('2');
      setPickedZoneId('');
      setTableIds([]);
      setPhone('');
      setGuestNote('');
      setDuration('');
    }
  }, [visible]);

  const loadTables = useCallback(async () => {
    const req = ++tablesReq.current;
    setTablesState('loading');
    try {
      const res = await getTables();
      if (req !== tablesReq.current) return;
      setTables(res.tables);
      setTablesState('idle');
    } catch {
      if (req !== tablesReq.current) return;
      setTablesState('error');
    }
  }, []);

  // Fresh table list on every open: occupancy changes during service.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) void loadTables();
  }, [visible, loadTables]);

  // Zones in floor-plan order (the endpoint sorts tables by zone order).
  const zones = useMemo(() => {
    const seen = new Map<string, string>();
    for (const tbl of tables ?? []) {
      if (tbl.zone_id && !seen.has(tbl.zone_id)) seen.set(tbl.zone_id, tbl.zone_name ?? '');
    }
    return [...seen].map(([id, name]) => ({ id, name }));
  }, [tables]);

  // With one zone it is picked for the host.
  const zoneId = pickedZoneId || (zones.length === 1 ? zones[0].id : '');

  const zoneTables = useMemo(
    () => (tables ?? []).filter((tbl) => tbl.zone_id === zoneId),
    [tables, zoneId],
  );
  const seatsPicked = zoneTables
    .filter((tbl) => tableIds.includes(tbl.id))
    .reduce((sum, tbl) => sum + (tbl.capacity ?? 0), 0);

  function pickZone(id: string) {
    if (id === zoneId) return;
    setPickedZoneId(id);
    setTableIds([]);
  }

  function toggleTable(id: string) {
    setTableIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const partySizeInt = parseInt(partySize, 10);
  const durationInt = duration ? parseInt(duration, 10) : NaN;
  const parsedTables = tableIds.filter((id) => zoneTables.some((tbl) => tbl.id === id));

  const isValid =
    fullName.trim().length > 0 &&
    Number.isFinite(partySizeInt) &&
    partySizeInt > 0 &&
    zoneId.trim().length > 0 &&
    parsedTables.length > 0 &&
    (!duration || (Number.isFinite(durationInt) && durationInt > 0));

  async function handleSubmit() {
    if (!isValid) return;
    const body: WalkInBody = {
      full_name: fullName.trim(),
      party_size: partySizeInt,
      zone_id: zoneId.trim(),
      table_ids: parsedTables,
    };
    if (phone.trim()) body.phone = phone.trim();
    if (guestNote.trim()) body.guest_note = guestNote.trim();
    if (duration && Number.isFinite(durationInt)) body.duration_minutes = durationInt;
    await onSubmit(body);
  }

  // Derive the scrollable region's max height from the window so that on
  // tall screens we use the full available sheet, and on short screens we
  // still fit the pinned action row + header without clipping. 92% is the
  // Sheet component's `size="full"` height; ~220pt covers the sheet's
  // grabber + title/subtitle, the pinned action row and the iOS bottom
  // safe-area that the Sheet already applies with SafeAreaView.
  const { height: windowHeight } = useWindowDimensions();
  const scrollMaxHeight = Math.max(240, windowHeight * 0.92 - 220);

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t("sheets.walkInTitle")}
      subtitle={t("sheets.walkInSubtitle")}
      size="full"
      dismissible={!submitting}>
      <ScrollView
        style={{ maxHeight: scrollMaxHeight }}
        contentContainerStyle={styles.formContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Input
          label={t("bookings_fields.guestName")}
          placeholder={t('misc_fields.guestNameHint')}
          value={fullName}
          onChangeText={setFullName}
          editable={!submitting}
          autoCapitalize="words"
          returnKeyType="next"
        />

        <View style={styles.row}>
          <Input
            label={t("bookings_fields.partySize")}
            placeholder="2"
            value={partySize}
            onChangeText={(v) => setPartySize(v.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            editable={!submitting}
            containerStyle={{ flex: 1 }}
          />
          <Input
            label={t("bookings_fields.durationOptional")}
            placeholder="90"
            value={duration}
            onChangeText={(v) => setDuration(v.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            editable={!submitting}
            containerStyle={{ flex: 1 }}
          />
        </View>

        {tablesState === 'loading' && !tables ? (
          <View style={styles.tablesLoading}>
            <ActivityIndicator color={semantic.accent.primary} />
          </View>
        ) : tablesState === 'error' && !tables ? (
          <View style={{ gap: spacing.sm }}>
            <Notice tone="danger">{t('walk_in.tablesLoadFailed')}</Notice>
            <Button label={t('common.retry')} variant="secondary" onPress={() => void loadTables()} />
          </View>
        ) : zones.length === 0 ? (
          <Notice tone="attention">{t('walk_in.noTables')}</Notice>
        ) : (
          <>
            {zones.length > 1 ? (
              <View style={{ gap: spacing.sm }}>
                <Text tone="secondary" style={styles.fieldLabel}>{t('bookings_fields.zone')}</Text>
                <View style={styles.pills}>
                  {zones.map((z) => (
                    <FilterPill
                      key={z.id}
                      label={z.name || t('walk_in.unnamedZone')}
                      active={z.id === zoneId}
                      onPress={() => pickZone(z.id)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {zoneId ? (
              <View style={{ gap: spacing.sm }}>
                <Text tone="secondary" style={styles.fieldLabel}>{t('walk_in.tables')}</Text>
                <View style={styles.pills}>
                  {zoneTables.map((tbl) => {
                    const busy = Boolean(tbl.open_tab_id);
                    const label = busy ? t('walk_in.tableBusy', { name: tbl.name }) : tbl.name;
                    return (
                      <FilterPill
                        key={tbl.id}
                        label={label}
                        count={tbl.capacity}
                        active={tableIds.includes(tbl.id)}
                        onPress={() => toggleTable(tbl.id)}
                        accessibilityLabel={t('walk_in.tableA11y', { name: label, seats: tbl.capacity })}
                      />
                    );
                  })}
                </View>
                <Text variant="caption" tone="muted">
                  {parsedTables.length === 0
                    ? t('walk_in.pickTables')
                    : t('walk_in.seatsPicked', { seats: seatsPicked })}
                </Text>
              </View>
            ) : null}
          </>
        )}

        <Input
          label={t("bookings_fields.phoneOptional")}
          placeholder="+31…"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoCapitalize="none"
          editable={!submitting}
        />

        <Input
          label={t("bookings_fields.noteOptional")}
          placeholder={t("misc_fields.walkInNoteHint")}
          value={guestNote}
          onChangeText={setGuestNote}
          multiline
          numberOfLines={3}
          editable={!submitting}
        />
      </ScrollView>

      <View style={styles.actions}>
        <Button
          label={t("common.cancel")}
          variant="ghost"
          onPress={onDismiss}
          disabled={submitting}
          style={{ flex: 1 }}
        />
        <Button
          label={submitting ? t('sheets.seating') : t('sheets.seatWalkIn')}
          onPress={handleSubmit}
          disabled={!isValid || submitting}
          loading={submitting}
          style={{ flex: 1 }}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  formContent: {
    gap: spacing.base,
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  fieldLabel: {
    marginLeft: spacing.xs,
    fontFamily: fontFamily.bodyMedium,
    fontSize: 14,
    lineHeight: 18,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tablesLoading: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
});
