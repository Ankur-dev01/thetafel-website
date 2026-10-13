import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Sheet } from '@/components/composite';
import { Button, Checkbox, Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';
import {
  BOOKING_SOURCE_LABELS,
  BOOKING_STATUS_LABELS,
  type BookingSource,
  type BookingStatus,
  type DepositState,
} from '@/lib/bookings/types';

export type BookingFilterState = {
  statuses: BookingStatus[];
  sources: BookingSource[];
  deposit: DepositState | null;
};

export const EMPTY_FILTERS: BookingFilterState = {
  statuses: [],
  sources: [],
  deposit: null,
};

const ALL_STATUSES: readonly BookingStatus[] = [
  'pending',
  'confirmed',
  'attended',
  'cancelled',
  'no_show',
];

const ALL_SOURCES: readonly BookingSource[] = ['online', 'walk_in', 'phone'];

const DEPOSIT_OPTIONS: readonly { value: DepositState; labelKey: string }[] = [
  { value: 'paid', labelKey: 'booking_filter.paid' },
  { value: 'pending', labelKey: 'booking_filter.pending' },
  { value: 'none', labelKey: 'booking_filter.notRequired' },
];

type Props = {
  visible: boolean;
  onDismiss: () => void;
  value: BookingFilterState;
  onApply: (next: BookingFilterState) => void;
  locale?: 'nl' | 'en';
};

export function BookingFilterSheet({
  visible,
  onDismiss,
  value,
  onApply,
  locale = 'en',
}: Props) {
  const { t } = useT();
  const [draft, setDraft] = useState<BookingFilterState>(value);

  // Sync when the sheet opens with a fresh value. Resetting a form draft
  // on an open edge is exactly what a sheet lifecycle hook is for.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (visible) setDraft(value);
    // Reset ONLY on open; mid-session edits inside the sheet are the
    // user's draft and must not be overwritten by parent re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  function toggle<T>(list: T[], v: T): T[] {
    return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  }

  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={t("sheets_more.filterBookings")} size="full">
      <View style={{ gap: spacing.lg }}>
        <Card>
          <Text variant="overline" tone="muted">
            STATUS
          </Text>
          <View style={styles.stack}>
            {ALL_STATUSES.map((s) => (
              <Checkbox
                key={s}
                value={draft.statuses.includes(s)}
                onValueChange={() => setDraft((d) => ({ ...d, statuses: toggle(d.statuses, s) }))}
                label={BOOKING_STATUS_LABELS[s][locale]}
              />
            ))}
          </View>
        </Card>

        <Card>
          <Text variant="overline" tone="muted">
            SOURCE
          </Text>
          <View style={styles.stack}>
            {ALL_SOURCES.map((s) => (
              <Checkbox
                key={s}
                value={draft.sources.includes(s)}
                onValueChange={() => setDraft((d) => ({ ...d, sources: toggle(d.sources, s) }))}
                label={BOOKING_SOURCE_LABELS[s][locale]}
              />
            ))}
          </View>
        </Card>

        <Card>
          <Text variant="overline" tone="muted">
            DEPOSIT
          </Text>
          <View style={styles.stack}>
            <Checkbox
              value={draft.deposit === null}
              onValueChange={() => setDraft((d) => ({ ...d, deposit: null }))}
              label={t("misc_fields.filterAny")}
            />
            {DEPOSIT_OPTIONS.map((opt) => (
              <Checkbox
                key={opt.value}
                value={draft.deposit === opt.value}
                onValueChange={() =>
                  setDraft((d) => ({
                    ...d,
                    deposit: d.deposit === opt.value ? null : opt.value,
                  }))
                }
                label={t(opt.labelKey)}
              />
            ))}
          </View>
        </Card>

        <View style={styles.actions}>
          <Button
            label={t("labels.reset")}
            variant="ghost"
            onPress={() => setDraft(EMPTY_FILTERS)}
            style={{ flex: 1 }}
          />
          <Button
            label={t("misc_fields.filterApply")}
            onPress={() => {
              onApply(draft);
              onDismiss();
            }}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Sheet>
  );
}

export function applySheetFilters<
  T extends { status: BookingStatus; source: BookingSource; deposit_state: DepositState },
>(bookings: readonly T[], filters: BookingFilterState): T[] {
  return bookings.filter((b) => {
    if (filters.statuses.length && !filters.statuses.includes(b.status)) return false;
    if (filters.sources.length && !filters.sources.includes(b.source)) return false;
    if (filters.deposit && filters.deposit !== b.deposit_state) return false;
    return true;
  });
}

const styles = StyleSheet.create({
  stack: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
