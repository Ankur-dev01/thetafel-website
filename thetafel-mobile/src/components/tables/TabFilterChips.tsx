import { ScrollView, StyleSheet } from 'react-native';

import { FilterPill } from '@/components/kit';
import { spacing } from '@/design-system';
import { TAB_FILTER_LABELS, type TabFilterKey } from '@/lib/tabs/types';

const KEYS: readonly TabFilterKey[] = ['all', 'stale'];

type Props = {
  value: TabFilterKey;
  onChange: (next: TabFilterKey) => void;
  counts: Record<TabFilterKey, number>;
  locale?: 'nl' | 'en';
};

export function TabFilterChips({ value, onChange, counts, locale = 'nl' }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist">
      {KEYS.map((key) => (
        <FilterPill
          key={key}
          label={TAB_FILTER_LABELS[key][locale]}
          active={value === key}
          count={counts[key] > 0 ? counts[key] : null}
          onPress={() => onChange(key)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
    alignItems: 'center',
  },
});
