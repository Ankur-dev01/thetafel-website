import { ScrollView, StyleSheet } from 'react-native';

import { FilterPill } from '@/components/kit';
import { spacing } from '@/design-system';
import { useT } from '@/i18n';

import type { AnalyticsRange } from '@/hooks/useAnalytics';

const OPTIONS: AnalyticsRange[] = ['7', '30', '90'];

type Props = {
  value: AnalyticsRange;
  disabled?: boolean;
  onChange: (next: AnalyticsRange) => void;
};

// 7 / 30 / 90 day picker as filter pills (redesign). Custom range is
// intentionally omitted in v1 per the Analytics plan.
export function RangePicker({ value, disabled, onChange }: Props) {
  const { t } = useT();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={styles.row}
      style={disabled ? { opacity: 0.6 } : undefined}>
      {OPTIONS.map((opt) => (
        <FilterPill
          key={opt}
          label={t('analytics_ui.days', { count: Number(opt) })}
          active={opt === value}
          onPress={() => {
            if (!disabled) onChange(opt);
          }}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, alignItems: 'center' },
});
