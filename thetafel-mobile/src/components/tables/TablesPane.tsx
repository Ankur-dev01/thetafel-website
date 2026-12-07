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
import { StyleSheet, View } from 'react-native';

import type { TableRow } from '@/api/tables';
import { Card, EmptyState } from '@/components/composite';
import { Icon, PressableScale, SectionTitle } from '@/components/kit';
import { Text } from '@/components/primitives';
import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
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
    <View style={{ gap: spacing.md }}>
      <View style={styles.summary}>
        <View style={[styles.summaryDot, { backgroundColor: semantic.tone.done.fg }]} />
        <Text variant="bodyStrong">
          {t('tables_pane.freeOfTotal', { free: freeCount, total: totalCount })}
        </Text>
      </View>

      {groups.map((g) => (
        <Card key={g.zoneId} padding="md">
          <SectionTitle title={g.zoneName} count={g.rows.length} style={{ marginBottom: spacing.md }} />
          <View style={styles.grid}>
            {g.rows.map((row) => {
              const occupied = row.open_tab_id != null;
              const capLabel = t(
                row.capacity === 1 ? 'tables_pane.capacityOne' : 'tables_pane.capacity',
                { seats: row.capacity },
              );
              const fg = occupied ? semantic.tone.progress.fg : semantic.text.primary;
              const body = (
                <>
                  <View style={styles.tileTop}>
                    <Text variant="h2" style={{ color: fg, flexShrink: 1 }} numberOfLines={1}>
                      {row.name}
                    </Text>
                    {occupied && onPressOccupied ? (
                      <Icon name="arrow" size={16} color={fg} strokeWidth={2.1} />
                    ) : null}
                  </View>
                  <View style={styles.tileMeta}>
                    <Icon name="guests" size={14} color={occupied ? fg : semantic.text.muted} />
                    <Text variant="caption" style={{ color: occupied ? fg : semantic.text.muted }}>
                      {capLabel}
                    </Text>
                  </View>
                  <Text style={[styles.state, { color: occupied ? fg : semantic.tone.done.fg }]}>
                    {occupied ? t('tables_pane.statusOccupied') : t('tables_pane.statusFree')}
                  </Text>
                </>
              );
              const tileStyle = [
                styles.tile,
                occupied
                  ? { backgroundColor: semantic.tone.progress.bg, borderColor: semantic.tone.progress.bg }
                  : { backgroundColor: semantic.bg.default, borderColor: semantic.border.default },
              ];
              if (occupied && onPressOccupied) {
                return (
                  <PressableScale
                    key={row.id}
                    onPress={() => onPressOccupied(row.open_tab_id!)}
                    accessibilityRole="button"
                    accessibilityLabel={`${row.name}, ${t('tables_pane.statusOccupied')}`}
                    style={tileStyle}>
                    {body}
                  </PressableScale>
                );
              }
              return (
                <View key={row.id} accessibilityRole="summary" style={tileStyle}>
                  {body}
                </View>
              );
            })}
          </View>
        </Card>
      ))}
    </View>
  );
}

const makeStyles = (_semantic: Semantic) =>
  StyleSheet.create({
    summary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.xs,
    },
    summaryDot: { width: 8, height: 8, borderRadius: 4 },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: spacing.sm,
    },
    tile: {
      width: '48.5%',
      minWidth: 130,
      padding: spacing.md,
      borderRadius: radius.row,
      borderWidth: 1,
      gap: 4,
    },
    tileTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    tileMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    state: {
      marginTop: spacing.sm,
      fontFamily: fontFamily.monoMedium,
      fontSize: 12,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
  });
