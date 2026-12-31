import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import type { DashboardAlert } from '@/api';
import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { Icon } from '@/components/kit/Icon';
import { PressableScale } from '@/components/kit/PressableScale';
import { fontFamily, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useCanOpenAppTab } from '@/hooks/useMe';
import { appPathForHref, appTabForHref } from '@/lib/appTabs';
import { useT } from '@/i18n';

type Props = {
  alerts: DashboardAlert[];
  locale?: 'nl' | 'en';
};

export function AlertsCard({ alerts, locale: localeProp }: Props) {
  const { t, i18n } = useT();
  // APP-12: follow the app language (Today never passed one -> English alerts in Dutch mode).
  const locale: 'nl' | 'en' = localeProp ?? (i18n.language?.startsWith('en') ? 'en' : 'nl');
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  if (alerts.length === 0) {
    // Redesign: "all clear" is a sage block with a drawn tick.
    return (
      <Card variant="done" style={styles.clear}>
        <View style={[styles.disc, { backgroundColor: semantic.tone.done.fg }]}>
          <Icon name="check" size={20} color={semantic.tone.done.bg} strokeWidth={2.4} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="h2" style={{ color: semantic.tone.done.fg }}>{t('common.allClear')}</Text>
          <Text style={{ marginTop: 2, color: semantic.tone.done.fg }}>{t('today_labels.noAlerts')}</Text>
        </View>
      </Card>
    );
  }

  const sorted = [...alerts].sort((a, b) => a.priority - b.priority);

  return (
    // Redesign: alerts sit on the ochre "needs attention" block. Kept
    // minimal: a quiet header, then one calm row per alert (text + round
    // arrow), separated by space instead of icon tiles and rules.
    <Card variant="attention" padding="none" style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.headerText}>{t('common.needsAttention')}</Text>
        <View style={styles.count}>
          <Text style={styles.countText}>{alerts.length}</Text>
        </View>
      </View>
      <View style={styles.list}>
        {sorted.map((alert, i) => (
          <AlertRow key={alert.id + i} alert={alert} locale={locale} />
        ))}
      </View>
    </Card>
  );
}

function AlertRow({ alert, locale }: { alert: DashboardAlert; locale: 'nl' | 'en' }) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const label = locale === 'nl' ? alert.label_nl : alert.label_en;
  const actionLabel =
    locale === 'nl' ? alert.action_label_nl : alert.action_label_en;
  // APP-12: a link into a tab this role can't open would silently do nothing
  // (route guard) — show the alert without the link instead.
  const tab = appTabForHref(alert.action_href);
  const canOpen = useCanOpenAppTab(tab);
  const danger = alert.tone === 'danger';

  return (
    <PressableScale
      accessibilityRole={canOpen ? 'button' : undefined}
      accessibilityLabel={canOpen ? `${label}. ${actionLabel}` : label}
      disabled={!canOpen}
      scaleTo={0.98}
      onPress={() => router.push(appPathForHref(alert.action_href) as Href, { withAnchor: true })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.42)' },
      ]}>
      {danger ? <View style={styles.dangerDot} /> : null}
      <View style={styles.body}>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
        {canOpen ? (
          <Text style={styles.actionText} numberOfLines={1}>
            {actionLabel}
          </Text>
        ) : null}
      </View>
      {canOpen ? (
        <View style={styles.go}>
          <Icon name="arrow" size={16} color="#f9db50" strokeWidth={2.2} />
        </View>
      ) : null}
    </PressableScale>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  card: {
    padding: spacing.sm,
    paddingBottom: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  headerText: {
    flex: 1,
    color: '#101010',
    fontFamily: fontFamily.display,
    fontSize: 22,
    lineHeight: 24,
    textTransform: 'uppercase',
  },
  list: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: 20,
    paddingLeft: spacing.base,
    paddingRight: spacing.sm,
    paddingVertical: spacing.md,
    minHeight: 64,
  },
  dangerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#b3261e',
  },
  body: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: '#101010',
    fontFamily: fontFamily.bodyMedium,
    fontSize: 15,
    lineHeight: 20,
  },
  actionText: {
    color: 'rgba(16,16,16,0.6)',
    fontFamily: fontFamily.body,
    fontSize: 13,
    lineHeight: 17,
  },
  go: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#101010',
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { minWidth: 26, height: 26, paddingHorizontal: 7, borderRadius: 13, backgroundColor: '#101010', alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#f9db50', fontFamily: fontFamily.monoSemibold, fontSize: 12, lineHeight: 15 },
  clear: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  disc: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
