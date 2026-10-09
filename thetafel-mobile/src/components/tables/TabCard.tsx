import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Card } from '@/components/composite';
import { Badge, StatusChip, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { formatEuros } from '@/lib/format';
import { elapsedTabLabel, isStale } from '@/lib/tabs/state';
import type { OpenTab } from '@/lib/tabs/types';
import { useT } from '@/i18n';

type Props = {
  tab: OpenTab;
  now: Date;
  onPress: () => void;
};

export function TabCard({ tab, now, onPress }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const stale = isStale(tab, now);
  const table = tab.table_label ? `Table ${tab.table_label}` : 'No table';
  const shortId = tab.id.slice(0, 6);
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <Card padding="md" style={pressed ? styles.pressed : undefined}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text variant="h3">{table}</Text>
                <Badge label={`#${shortId}`} tone="neutral" />
              </View>
              <Text tone="secondary" variant="caption" style={{ marginTop: 2 }}>
                {elapsedTabLabel(tab.opened_at, now)}
              </Text>
            </View>
            {stale ? (
              <StatusChip status="pending" label={t("today_labels.staleOver4h")} />
            ) : (
              <StatusChip status="in-progress" label={t("labels.open")} />
            )}
          </View>
          <View style={styles.metaRow}>
            <View style={styles.metaCell}>
              <Text variant="overline" tone="muted">
                ORDERS
              </Text>
              <Text variant="bodyStrong">{tab.order_count}</Text>
            </View>
            <View style={styles.metaCell}>
              <Text variant="overline" tone="muted">
                GUESTS
              </Text>
              <Text variant="bodyStrong">{tab.guest_count}</Text>
            </View>
            <View style={[styles.metaCell, styles.metaRight]}>
              <Text variant="overline" tone="muted">
                TOTAL
              </Text>
              <Text variant="bodyStrong">{formatEuros(tab.total_cents)}</Text>
            </View>
          </View>
        </Card>
      )}
    </Pressable>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  pressed: {
    backgroundColor: semantic.bg.muted,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    gap: spacing.md,
  },
  metaCell: {
    flex: 1,
    gap: 2,
  },
  metaRight: {
    alignItems: 'flex-end',
  },
});
