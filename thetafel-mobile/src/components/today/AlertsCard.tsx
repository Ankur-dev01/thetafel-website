import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import type { DashboardAlert, DashboardAlertTone } from '@/api';
import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useCanOpenAppTab } from '@/hooks/useMe';
import { appTabForHref } from '@/lib/appTabs';
import { useT } from '@/i18n';

type Props = {
  alerts: DashboardAlert[];
  locale?: 'nl' | 'en';
};

const TONE_COLORS: Record<DashboardAlertTone, { bg: string; fg: string; dot: string }> = {
  danger: { bg: '#f4dcd4', fg: '#8f2d15', dot: '#b3391a' },
  warning: { bg: palette.amberLight, fg: palette.amberDark, dot: palette.amber },
  neutral: { bg: palette.warm2, fg: palette.earthMid, dot: palette.stone },
};

export function AlertsCard({ alerts, locale: localeProp }: Props) {
  const { t, i18n } = useT();
  // APP-12: follow the app language (Today never passed one -> English alerts in Dutch mode).
  const locale: 'nl' | 'en' = localeProp ?? (i18n.language?.startsWith('en') ? 'en' : 'nl');
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  if (alerts.length === 0) {
    return (
      <Card>
        <Text variant="h3">{t("common.allClear")}</Text>
        <Text tone="secondary" style={{ marginTop: spacing.xs }}>
          {t('today_labels.noAlerts')}
        </Text>
      </Card>
    );
  }

  const sorted = [...alerts].sort((a, b) => a.priority - b.priority);

  return (
    <Card padding="none">
      <View style={styles.header}>
        <Text variant="h3">{t("common.needsAttention")}</Text>
        <Text tone="muted" variant="caption">
          {alerts.length}
        </Text>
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
  const tone = TONE_COLORS[alert.tone];
  const label = locale === 'nl' ? alert.label_nl : alert.label_en;
  const actionLabel =
    locale === 'nl' ? alert.action_label_nl : alert.action_label_en;
  // APP-12: a link into a tab this role can't open would silently do nothing
  // (route guard) — show the alert without the link instead.
  const tab = appTabForHref(alert.action_href);
  const canOpen = useCanOpenAppTab(tab);

  return (
    <Pressable
      accessibilityRole={canOpen ? 'button' : undefined}
      accessibilityLabel={label}
      disabled={!canOpen}
      onPress={() => router.push(`/${tab}`)}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: semantic.bg.muted },
      ]}>
      <View style={[styles.tag, { backgroundColor: tone.bg }]}>
        <View style={[styles.tagDot, { backgroundColor: tone.dot }]} />
      </View>
      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={3}>
          {label}
        </Text>
        {canOpen ? (
          <Text tone="accent" variant="caption" style={{ marginTop: 2 }}>
            {actionLabel} ›
          </Text>
        ) : null}
      </View>
    </Pressable>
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
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  tag: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  body: {
    flex: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: semantic.border.default,
    marginHorizontal: spacing.base,
  },
});
