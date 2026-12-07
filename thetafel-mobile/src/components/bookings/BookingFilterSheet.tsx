import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/composite';
import { FilterPill } from '@/components/kit';
import { Button, Text } from '@/components/primitives';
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
  locale = 'nl',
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
      <View style={{ gap: spacing.xl }}>
        <Group label={t('bookings.filterSheet.status')}>
          {ALL_STATUSES.map((s) => (
            <FilterPill
              key={s}
              label={BOOKING_STATUS_LABELS[s][locale]}
              active={draft.statuses.includes(s)}
              onPress={() => setDraft((d) => ({ ...d, statuses: toggle(d.statuses, s) }))}
            />
          ))}
        </Group>

        <Group label={t('bookings.filterSheet.source')}>
          {ALL_SOURCES.map((s) => (
            <FilterPill
              key={s}
              label={BOOKING_SOURCE_LABELS[s][locale]}
              active={draft.sources.includes(s)}
              onPress={() => setDraft((d) => ({ ...d, sources: toggle(d.sources, s) }))}
            />
          ))}
        </Group>

        <Group label={t('bookings.filterSheet.deposit')}>
          <FilterPill
            label={t('misc_fields.filterAny')}
            active={draft.deposit === null}
            onPress={() => setDraft((d) => ({ ...d, deposit: null }))}
          />
          {DEPOSIT_OPTIONS.map((opt) => (
            <FilterPill
              key={opt.value}
              label={t(opt.labelKey)}
              active={draft.deposit === opt.value}
              onPress={() =>
                setDraft((d) => ({
                  ...d,
                  deposit: d.deposit === opt.value ? null : opt.value,
                }))
              }
            />
          ))}
        </Group>

        <View style={styles.actions}>
          <Button
            label={t("labels.reset")}
            variant="secondary"
            icon="refresh"
            size="lg"
            onPress={() => setDraft(EMPTY_FILTERS)}
            style={{ flex: 1 }}
          />
          <Button
            label={t("misc_fields.filterApply")}
            icon="check"
            size="lg"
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

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View>
      <Text variant="overline" tone="muted">
        {label}
      </Text>
      <View style={styles.wrap}>{children}</View>
    </View>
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
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
