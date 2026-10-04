import { StyleSheet, View } from 'react-native';

import { Card, EmptyState, ListRow } from '@/components/composite';
import { Badge, StatusChip, Text } from '@/components/primitives';
import { semantic, spacing } from '@/design-system';
import { formatEuros } from '@/lib/format';
import {
  approximateTablesInService,
  elapsedTabLabel,
} from '@/lib/tabs/state';
import type { OpenTab } from '@/lib/tabs/types';

type Props = {
  tabs: OpenTab[] | null;
  now: Date;
};

// Tables pane: a list of tables currently in service, derived from the
// restaurant's open tabs. Empty tables, reservations and cleanup state
// are intentionally not represented here.
export function TablesPane({ tabs, now }: Props) {
  const approx = tabs ? approximateTablesInService(tabs) : [];

  return (
    <View style={{ gap: spacing.lg }}>
      <Card padding="none">
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text variant="overline" tone="muted">
              TABLES CURRENTLY IN SERVICE
            </Text>
          </View>
          <Badge label={String(approx.length)} tone="neutral" />
        </View>

        {approx.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              title="No tables in service"
              description="Once a tab is opened, its table will surface here."
            />
          </View>
        ) : (
          approx.map((row, i) => (
            <View key={row.table_id}>
              <ListRow
                title={row.table_label ? `Table ${row.table_label}` : 'Unlabelled table'}
                subtitle={`${row.tab_ids.length} tab${row.tab_ids.length === 1 ? '' : 's'} · ${row.order_count} order${row.order_count === 1 ? '' : 's'} · ${elapsedTabLabel(row.earliest_opened_at, now)}`}
                meta={formatEuros(row.total_cents)}
                trailing={<StatusChip status="in-progress" label="In service" />}
              />
              {i < approx.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  emptyWrap: {
    paddingBottom: spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginHorizontal: spacing.base,
  },
});
