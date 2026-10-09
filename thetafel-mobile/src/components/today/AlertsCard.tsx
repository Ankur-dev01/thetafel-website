import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';

import type { DashboardAlert, DashboardAlertTone } from '@/api';
import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, spacing, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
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

export function AlertsCard({ alerts, locale = 'en' }: Props) {
  const { t } = useT();
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  if (alerts.length === 0) {
    return (
      <Card>
        <Text variant="h3">{t("common.allClear")}</Text>
        <Text tone="secondary" style={{ marginTop: spacing.xs }}>
          No attention items right now. Nice one.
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

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => routeForAlert(alert.action_href)}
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
        <Text tone="accent" variant="caption" style={{ marginTop: 2 }}>
          {actionLabel} ›
        </Text>
      </View>
    </Pressable>
  );
}

// Website alert.action_href values look like `/nl/dashboard/orders`,
// `/dashboard/bookings`, etc. Strip the locale + `/dashboard` prefix and map
// to the mobile tab route.
function routeForAlert(href: string) {
  const bare = href
    .replace(/^\/(nl|en)/, '')
    .replace(/^\/dashboard/, '')
    .replace(/^\/+/, '/');
  if (bare.startsWith('/bookings')) router.push('/bookings');
  else if (bare.startsWith('/orders')) router.push('/orders');
  else if (bare.startsWith('/tabs')) router.push('/tables');
  else if (bare.startsWith('/menu')) router.push('/menu');
  else if (bare.startsWith('/settings')) router.push('/settings');
  else if (bare.startsWith('/tables') || bare.startsWith('/floor'))
    router.push('/tables');
  else router.push('/today');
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
