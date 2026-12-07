import { ScrollView, StyleSheet } from 'react-native';
import { useMemo } from 'react';

import { FilterPill } from '@/components/kit';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import {
  ORDER_FILTER_LABELS,
  type OrderFilterKey,
} from '@/lib/orders/types';

type Props = {
  value: OrderFilterKey;
  onChange: (next: OrderFilterKey) => void;
  counts: Partial<Record<OrderFilterKey, number>>;
  locale?: 'nl' | 'en';
};

const ORDER: readonly OrderFilterKey[] = [
  'all',
  'pending',
  'preparing',
  'ready',
  'served',
];

export function OrderFilterChips({ value, onChange, counts, locale = 'en' }: Props) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist">
      {ORDER.map((key) => {
        const active = value === key;
        const label = ORDER_FILTER_LABELS[key][locale];
        const count = counts[key] ?? 0;
        return (
          <FilterPill
            key={key}
            label={label}
            active={active}
            count={count > 0 ? count : null}
            onPress={() => onChange(key)}
          />
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (_semantic: Semantic) => StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    alignItems: 'center',
  },
});
