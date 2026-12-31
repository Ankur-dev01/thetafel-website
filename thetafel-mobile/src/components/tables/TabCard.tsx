import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import { Icon, PressableScale } from '@/components/kit';
import { StatusChip, Text } from '@/components/primitives';
import { fontFamily, radius, spacing, type Semantic } from '@/design-system';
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

// Redesign: a white row card — table in condensed caps with a mono short id,
// opened-for time, status pill, then a quiet stats strip with the total in mono.
export function TabCard({ tab, now, onPress }: Props) {
  const { t, i18n } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const stale = isStale(tab, now);
  const table = tab.table_label ? t('tabs_ui.table', { label: tab.table_label }) : t('tabs_ui.noTable');
  const shortId = tab.id.slice(0, 6);
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={table}
      scaleTo={0.985}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? semantic.bg.muted : semantic.bg.elevated }]}>
      <View style={styles.headerRow}>
        <View style={[styles.disc, { backgroundColor: stale ? semantic.tone.attention.bg : semantic.tone.progress.bg }]}>
          <Icon name="tabs" size={20} color={stale ? semantic.tone.attention.fg : semantic.tone.progress.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text variant="h2" numberOfLines={1} style={{ flexShrink: 1 }}>
              {table}
            </Text>
            <Text style={styles.shortId}>#{shortId}</Text>
          </View>
          <View style={styles.elapsed}>
            <Icon name="clock" size={13} color={semantic.text.muted} />
            <Text tone="muted" variant="caption">
              {elapsedTabLabel(tab.opened_at, now, i18n.language)}
            </Text>
          </View>
        </View>
        {stale ? (
          <StatusChip status="pending" label={t('today_labels.staleOver4h')} />
        ) : (
          <StatusChip status="in-progress" label={t('labels.open')} />
        )}
      </View>
      <View style={styles.metaRow}>
        <Meta label={t('tabs_ui.orders')} value={String(tab.order_count)} styles={styles} />
        <Meta label={t('tabs_ui.guests')} value={String(tab.guest_count)} styles={styles} />
        <View style={[styles.metaCell, styles.metaRight]}>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {t('tabs_ui.total')}
          </Text>
          <Text variant="numL">{formatEuros(tab.total_cents)}</Text>
        </View>
      </View>
    </PressableScale>
  );
}

function Meta({ label, value, styles }: { label: string; value: string; styles: ReturnType<typeof makeStyles> }) {
  return (
    <View style={styles.metaCell}>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="num">{value}</Text>
    </View>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: semantic.border.default,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  disc: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  shortId: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    color: semantic.text.muted,
  },
  elapsed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: spacing.base,
    padding: spacing.md,
    borderRadius: radius.sm + 6,
    backgroundColor: semantic.bg.default,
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
