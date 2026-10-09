// Tables pane: every table from `GET /api/dashboard/tables`, grouped by
// zone, with a Free / Occupied chip based on `open_tab_id`. Tapping an
// occupied table routes to its tab in the Tabs flow.
//
// Previous implementation derived "tables in service" from the open-tabs
// payload — which only worked for owner / manager / service through the
// `/tabs` endpoint and surfaced nothing when the tab was empty. The new
// implementation reads the dedicated endpoint from contract §5, so service
// staff see the full floor (no 403), and empty tables appear too.

import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TableRow } from '@/api/tables';
import { Card, EmptyState } from '@/components/composite';
import { StatusChip, Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Props = {
  tables: TableRow[] | null;
  onPressOccupied?: (openTabId: string) => void;
};

type ZoneGroup = {
  zoneId: string;
  zoneName: string;
  rows: TableRow[];
};

function groupByZone(tables: TableRow[]): ZoneGroup[] {
  const map = new Map<string, ZoneGroup>();
  for (const row of tables) {
    const g = map.get(row.zone_id);
    if (g) g.rows.push(row);
    else map.set(row.zone_id, { zoneId: row.zone_id, zoneName: row.zone_name, rows: [row] });
  }
  return [...map.values()]
    .sort((a, b) => a.zoneName.localeCompare(b.zoneName))
    .map((g) => ({
      ...g,
      rows: [...g.rows].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      ),
    }));
}

export function TablesPane({ tables, onPressOccupied }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const groups = useMemo(() => (tables ? groupByZone(tables) : []), [tables]);
  const freeCount = tables?.filter((row) => row.open_tab_id == null).length ?? 0;
  const totalCount = tables?.length ?? 0;

  if (tables && totalCount === 0) {
    return (
      <Card padding="lg">
        <EmptyState
          title={t('tables_pane.noTables')}
          description={t('tables_pane.noTablesHelp')}
        />
      </Card>
    );
  }

  return (
    <View style={{ gap: spacing.lg }}>
      <Card padding="md">
        <Text variant="overline" tone="muted">
          {t('tables_pane.freeOfTotal', { free: freeCount, total: totalCount })}
        </Text>
      </Card>

      {groups.map((g) => (
        <Card key={g.zoneId} padding="md">
          <Text variant="h3" style={{ marginBottom: spacing.sm }}>
            {g.zoneName}
          </Text>
          <View style={styles.grid}>
            {g.rows.map((row) => {
              const occupied = row.open_tab_id != null;
              const capLabel = t(
                row.capacity === 1 ? 'tables_pane.capacityOne' : 'tables_pane.capacity',
                { seats: row.capacity },
              );
              const tile = (
                <View
                  style={[
                    styles.tile,
                    {
                      borderColor: occupied
                        ? semantic.accent.primary
                        : semantic.border.default,
                    },
                  ]}>
                  <Text variant="bodyStrong">{row.name}</Text>
                  <Text tone="muted" variant="caption" style={{ marginTop: 2 }}>
                    {capLabel}
                  </Text>
                  <View style={{ marginTop: spacing.sm }}>
                    <StatusChip
                      status={occupied ? 'in-progress' : 'completed'}
                      label={
                        occupied
                          ? t('tables_pane.statusOccupied')
                          : t('tables_pane.statusFree')
                      }
                    />
                  </View>
                </View>
              );
              if (occupied && onPressOccupied) {
                return (
                  <Pressable
                    key={row.id}
                    onPress={() => onPressOccupied(row.open_tab_id!)}
                    accessibilityRole="button"
                    style={({ pressed }) => (pressed ? styles.pressed : undefined)}>
                    {tile}
                  </Pressable>
                );
              }
              return (
                <View key={row.id} accessibilityRole="summary">
                  {tile}
                </View>
              );
            })}
          </View>
        </Card>
      ))}
    </View>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    tile: {
      minWidth: 140,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      backgroundColor: semantic.bg.elevated,
    },
    pressed: {
      opacity: 0.75,
    },
  });
