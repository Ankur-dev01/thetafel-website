// "Per-table QR" section rendered inside ShareScreen below the venue QR.
//
// Lists QR-enabled tables grouped by zone (natural-ordered server-side).
// Tapping a row opens a Sheet with the per-table QR card. Tables that are
// QR-enabled but whose dashboard hasn't generated a `qr_token` yet show a
// muted hint and are not tappable — we never fabricate a token.
//
// Uses the shared `useBottomContentInset` indirectly via the Sheet; its own
// footer leaves one `spacing.lg` of breathing room for the Sheet's safe
// area.

import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, EmptyState, ListRow, Sheet } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useTableQrLinks, type TableQrLink } from '@/hooks/useTableQrLinks';
import { useT } from '@/i18n';

import { DownloadAllTableQrs } from './DownloadAllTableQrs';
import { TableQrCard } from './TableQrCard';

export function TableQrListSection() {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const { t } = useT();
  const links = useTableQrLinks();
  const [open, setOpen] = useState<TableQrLink | null>(null);

  // Section-level loading: parent ShareScreen already shows its own skeleton
  // for the venue QR fetch. For the floor fetch we show a lightweight hint
  // so the section slot isn't blank.
  if (links.loading && links.groups.length === 0) {
    return (
      <Card>
        <Text variant="overline" tone="muted">
          PER-TABLE QR
        </Text>
        <Text tone="secondary" style={styles.hint}>
          Loading your tables…
        </Text>
      </Card>
    );
  }

  if (links.error) {
    return (
      <Card>
        <Text variant="overline" tone="muted">
          PER-TABLE QR
        </Text>
        <Text tone="secondary" style={styles.hint}>
          Could not load tables. Pull to refresh or try again.
        </Text>
      </Card>
    );
  }

  if (links.totalQrEnabled === 0) {
    return (
      <Card>
        <EmptyState
          title={t("empty.noQrTables")}
          description="Turn QR on for a table under Settings → Floor, then come back here to share its QR."
        />
      </Card>
    );
  }

  return (
    <>
      <Card padding="none">
        <View style={styles.sectionHeader}>
          <Text variant="overline" tone="muted">
            PER-TABLE QR
          </Text>
          <Text tone="secondary" variant="caption" style={styles.meta}>
            {links.totalWithToken} ready
            {links.totalWithToken < links.totalQrEnabled
              ? ` · ${links.totalQrEnabled - links.totalWithToken} awaiting generation`
              : ''}
          </Text>
        </View>

        {links.groups.map((group, gi) => (
          <View key={group.zoneId}>
            <View style={styles.zoneHeader}>
              <Text variant="overline" tone="muted" accessibilityRole="header">
                {group.zoneName.toUpperCase()}
              </Text>
            </View>
            {group.tables.map((table, ti) => {
              const ready = !!table.publicUrl;
              return (
                <View key={table.tableId}>
                  <ListRow
                    title={`Table ${table.label}`}
                    subtitle={`${table.seats} seats`}
                    meta={ready ? 'QR ready' : 'Not generated yet'}
                    trailing={
                      <Text tone={ready ? 'muted' : 'secondary'} style={styles.chev}>
                        {ready ? '›' : ''}
                      </Text>
                    }
                    onPress={ready ? () => setOpen(table) : undefined}
                    disabled={!ready}
                    accessibilityLabel={
                      ready
                        ? `Open QR for table ${table.label} in ${group.zoneName}`
                        : `Table ${table.label}, QR not generated yet`
                    }
                  />
                  {ti < group.tables.length - 1 ? (
                    <View style={styles.divider} />
                  ) : null}
                </View>
              );
            })}
            {gi < links.groups.length - 1 ? (
              <View style={styles.zoneSeparator} />
            ) : null}
          </View>
        ))}

        {links.totalWithToken < links.totalQrEnabled ? (
          <View style={styles.footerNote}>
            <Text tone="muted" variant="caption">
              Tables marked “Not generated yet” need to have their QR
              generated from the web onboarding tool. Mobile does not create
              QR tokens.
            </Text>
          </View>
        ) : null}

        {links.totalWithToken > 0 ? (
          <View style={styles.downloadAllWrap}>
            <DownloadAllTableQrs
              groups={links.groups}
              totalWithToken={links.totalWithToken}
            />
          </View>
        ) : null}
      </Card>

      <Sheet
        visible={open !== null}
        onDismiss={() => setOpen(null)}
        title={open ? `Table ${open.label}` : undefined}
        subtitle={open ? open.zoneName : undefined}
        size="full">
        {open && open.publicUrl ? (
          <TableQrCard
            tableLabel={open.label}
            zoneName={open.zoneName}
            url={open.publicUrl}
          />
        ) : null}
      </Sheet>
    </>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  sectionHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    gap: 2,
  },
  meta: {
    fontSize: 12,
  },
  zoneHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: palette.stoneLight,
    marginLeft: spacing.lg,
  },
  zoneSeparator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginTop: spacing.sm,
  },
  footerNote: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  downloadAllWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: semantic.border.default,
    marginTop: spacing.sm,
  },
  hint: {
    marginTop: spacing.sm,
    fontSize: 13,
  },
  chev: {
    fontSize: 20,
    paddingHorizontal: spacing.xs,
  },
});
