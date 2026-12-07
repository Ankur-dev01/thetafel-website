import { router } from 'expo-router';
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
import { appTabForHref } from '@/lib/appTabs';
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
    // Redesign: alerts live on the ochre "needs attention" block, like the
    // web Today banner — ink text, ink icon tiles, mono count bubble.
    <Card variant="attention" padding="none">
      <View style={styles.header}>
        <Text variant="h2" style={{ color: '#101010', flex: 1 }}>{t('common.needsAttention')}</Text>
        <View style={styles.count}>
          <Text style={styles.countText}>{alerts.length}</Text>
        </View>
      </View>
      {sorted.map((alert, i) => (
        <View key={alert.id + i}>
          <AlertRow alert={alert} locale={locale} />
          {i < sorted.length - 1 ? <View style={styles.divider} /> : null}
        </View>
      ))}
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

  return (
    <PressableScale
      accessibilityRole={canOpen ? 'button' : undefined}
      accessibilityLabel={label}
      disabled={!canOpen}
      scaleTo={0.985}
      onPress={() => router.push(`/${tab}`)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: 'rgba(16,16,16,0.06)' }]}>
      <View style={[styles.tag, { backgroundColor: alert.tone === 'danger' ? '#b3261e' : '#101010', opacity: alert.tone === 'neutral' ? 0.72 : 1 }]}>
        <Icon name={alert.tone === 'danger' ? 'alert' : 'clock'} size={18} color="#f9db50" strokeWidth={2} />
      </View>
      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={3} style={{ color: '#101010' }}>
          {label}
        </Text>
        {canOpen ? (
          <View style={styles.action}>
            <Text style={styles.actionText}>{actionLabel}</Text>
            <Icon name="arrow" size={15} color="#101010" strokeWidth={2.1} />
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
}

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.sm,
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  tag: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  actionText: { color: '#101010', fontFamily: fontFamily.bodySemibold, fontSize: 14, lineHeight: 18, textDecorationLine: 'underline' },
  count: { minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: 14, backgroundColor: '#101010', alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#f9db50', fontFamily: fontFamily.monoSemibold, fontSize: 13, lineHeight: 16 },
  clear: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  disc: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  body: {
    flex: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(16,16,16,0.16)',
    marginHorizontal: spacing.base,
  },
});
