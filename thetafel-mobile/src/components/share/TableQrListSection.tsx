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
import { Icon, Pill, SectionTitle } from '@/components/kit';
import { Text } from '@/components/primitives';
import { spacing, type Semantic } from '@/design-system';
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
        <SectionTitle title={t('share_ui.perTable')} />
        <Text tone="secondary" variant="caption" style={styles.hint}>
          {t('share_ui.loadingTables')}
        </Text>
      </Card>
    );
  }

  if (links.error) {
    return (
      <Card>
        <SectionTitle title={t('share_ui.perTable')} />
        <Text tone="secondary" variant="caption" style={styles.hint}>
          {t('share_ui.tablesError')}
        </Text>
      </Card>
    );
  }

  if (links.totalQrEnabled === 0) {
    return (
      <Card>
        <EmptyState title={t('empty.noQrTables')} description={t('share_ui.noQrTablesDesc')} />
      </Card>
    );
  }

  const waiting = links.totalQrEnabled - links.totalWithToken;
  const countLabel =
    t('share_ui.ready', { count: links.totalWithToken }) +
    (waiting > 0 ? ` · ${t('share_ui.awaiting', { count: waiting })}` : '');

  return (
    <>
      <Card>
        <SectionTitle title={t('share_ui.perTable')} countLabel={countLabel} />

        {links.groups.map((group) => (
          <View key={group.zoneId} style={styles.zone}>
            <Text variant="overline" tone="muted" accessibilityRole="header" style={styles.zoneHeader}>
              {group.zoneName}
            </Text>
            <View style={styles.rows}>
              {group.tables.map((table) => {
                const ready = !!table.publicUrl;
                return (
                  <ListRow
                    key={table.tableId}
                    title={t('share_ui.table', { label: table.label })}
                    subtitle={t('share_ui.seats', { count: table.seats })}
                    leading={
                      <View
                        style={[
                          styles.disc,
                          { backgroundColor: ready ? semantic.tone.done.bg : semantic.bg.muted },
                        ]}>
                        <Icon
                          name="qr"
                          size={18}
                          color={ready ? semantic.tone.done.fg : semantic.text.muted}
                        />
                      </View>
                    }
                    trailing={
                      <Pill tone={ready ? 'done' : 'neutral'} size="sm">
                        {ready ? t('share_ui.qrReady') : t('share_ui.notGenerated')}
                      </Pill>
                    }
                    chevron={ready}
                    onPress={ready ? () => setOpen(table) : undefined}
                    disabled={!ready}
                    accessibilityLabel={
                      ready
                        ? t('share_ui.a11yOpen', { label: table.label, zone: group.zoneName })
                        : t('share_ui.a11yNotGenerated', { label: table.label })
                    }
                  />
                );
              })}
            </View>
          </View>
        ))}

        {waiting > 0 ? (
          <Text tone="muted" variant="caption" style={styles.footerNote}>
            {t('share_ui.tokensNote')}
          </Text>
        ) : null}

        {links.totalWithToken > 0 ? (
          <View style={styles.downloadAllWrap}>
            <DownloadAllTableQrs groups={links.groups} totalWithToken={links.totalWithToken} />
          </View>
        ) : null}
      </Card>

      <Sheet
        visible={open !== null}
        onDismiss={() => setOpen(null)}
        title={open ? t('share_ui.table', { label: open.label }) : undefined}
        subtitle={open ? open.zoneName : undefined}
        size="full">
        {open && open.publicUrl ? (
          <TableQrCard tableLabel={open.label} zoneName={open.zoneName} url={open.publicUrl} />
        ) : null}
      </Sheet>
    </>
  );
}

const makeStyles = (semantic: Semantic) =>
  StyleSheet.create({
    zone: { marginTop: spacing.lg },
    zoneHeader: { marginBottom: spacing.sm },
    rows: { gap: spacing.xs },
    disc: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    footerNote: { marginTop: spacing.lg },
    downloadAllWrap: {
      marginTop: spacing.lg,
      paddingTop: spacing.lg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: semantic.border.default,
    },
    hint: { marginTop: spacing.sm },
  });
