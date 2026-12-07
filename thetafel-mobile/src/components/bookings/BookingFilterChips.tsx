import { ScrollView, StyleSheet } from 'react-native';

import { FilterPill } from '@/components/kit';
import { spacing } from '@/design-system';
import {
  BOOKING_FILTER_KEYS,
  BOOKING_FILTER_LABELS,
  type BookingFilterKey,
} from '@/lib/bookings/types';

type Props = {
  value: BookingFilterKey | null;
  onChange: (next: BookingFilterKey | null) => void;
  counts: Record<BookingFilterKey | 'all', number>;
  locale?: 'nl' | 'en';
};

const CHIP_ORDER: readonly (BookingFilterKey | 'all')[] = [
  'all',
  ...BOOKING_FILTER_KEYS,
];

export function BookingFilterChips({ value, onChange, counts, locale = 'nl' }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist">
      {CHIP_ORDER.map((key) => {
        const active = key === 'all' ? value === null : value === key;
        const count = counts[key];
        return (
          <FilterPill
            key={key}
            label={BOOKING_FILTER_LABELS[key][locale]}
            active={active}
            count={count > 0 ? count : null}
            onPress={() => onChange(key === 'all' ? null : (key as BookingFilterKey))}
          />
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    alignItems: 'center',
  },
});
