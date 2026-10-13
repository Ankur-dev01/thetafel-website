import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Sheet } from '@/components/composite';
import { Button, Input } from '@/components/primitives';
import { spacing } from '@/design-system';
import type { WalkInBody } from '@/api/bookings';
import { useT } from '@/i18n';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  onSubmit: (body: WalkInBody) => Promise<void> | void;
  submitting?: boolean;
};

// Walk-in sheet. The website API requires `zone_id` + `table_ids`; no
// dashboard endpoint exposes the restaurant's zones/tables to mobile yet,
// so this sheet accepts raw zone/table IDs. Nothing is fabricated against
// Supabase; the backend contract is unchanged.
export function WalkInSheet({ visible, onDismiss, onSubmit, submitting }: Props) {
  const { t } = useT();
  const [fullName, setFullName] = useState('');
  const [partySize, setPartySize] = useState('2');
  const [zoneId, setZoneId] = useState('');
  const [tableIds, setTableIds] = useState('');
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
      setZoneId('');
      setTableIds('');
      setPhone('');
      setGuestNote('');
      setDuration('');
    }
  }, [visible]);

  const partySizeInt = parseInt(partySize, 10);
  const durationInt = duration ? parseInt(duration, 10) : NaN;
  const parsedTables = tableIds
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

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
          placeholder="e.g. Jan de Boer"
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

        <Input
          label={t("bookings_fields.zoneId")}
          placeholder="zone uuid"
          value={zoneId}
          onChangeText={setZoneId}
          autoCapitalize="none"
          editable={!submitting}
        />
        <Input
          label={t("bookings_fields.tableIdsCsv")}
          placeholder="table-uuid-1, table-uuid-2"
          value={tableIds}
          onChangeText={setTableIds}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!submitting}
        />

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
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
});
