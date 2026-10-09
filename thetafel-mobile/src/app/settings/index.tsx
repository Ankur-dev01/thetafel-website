import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MeSettingsRow, MeTier } from '@/api/me';
import { Card, ListRow, useToast } from '@/components/composite';
import { Button, Text } from '@/components/primitives';
import { LanguageSettingsRow } from '@/components/settings/LanguageSettingsRow';
import { ThemeSettingsRow } from '@/components/settings/ThemeSettingsRow';
import { ScreenHeader } from '@/components/shell';
import { fontFamily, palette, spacing } from '@/design-system';
import { useBottomContentInset } from '@/hooks/useBottomContentInset';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useAuthStore } from '@/state/authStore';
import { useMeStore } from '@/state/meStore';

// Static registry: every row the server can send via `me.settings_rows`,
// mapped to its localisation prefix + a navigation action. Rows the mobile
// app doesn't yet have a native screen for (team / privacy / branding /
// business / payments / billing) are handled by P1-4's web-browser deeplink
// and surface a disabled chevron here until that wires up.
type RowSpec =
  | { kind: 'route'; i18nKey: string; href: Parameters<typeof router.push>[0] }
  | { kind: 'web'; i18nKey: string; webPath: string };

const REGISTRY: Record<MeSettingsRow, RowSpec> = {
  account: { kind: 'route', i18nKey: 'settings.account', href: '/settings' },
  // Native settings screens:
  booking: { kind: 'route', i18nKey: 'settings.sections.booking', href: '/settings/booking' },
  floor: { kind: 'route', i18nKey: 'settings.sections.floor', href: '/settings/floor' },
  hours: { kind: 'route', i18nKey: 'settings.sections.hours', href: '/settings/hours' },
  ordering: { kind: 'route', i18nKey: 'settings.sections.ordering', href: '/settings/ordering' },
  qr: { kind: 'route', i18nKey: 'settings.sections.qr', href: '/settings/qr' },
  share: { kind: 'route', i18nKey: 'settings.sections.shareMenu', href: '/settings/share' },
  notifications: {
    kind: 'route',
    i18nKey: 'settings.sections.notifications',
    href: '/settings/notifications',
  },
  guests: { kind: 'route', i18nKey: 'settings.sections.guests', href: '/settings/guests' },
  analytics: { kind: 'route', i18nKey: 'settings.sections.analytics', href: '/settings/analytics' },
  payments: { kind: 'route', i18nKey: 'settings.sections.payments', href: '/settings/payments' },
  // Web-only rows (P1-4 handles the deeplink; shown as a web row for now).
  team: { kind: 'web', i18nKey: 'settings.sections.booking', webPath: '/dashboard/settings/team' },
  privacy: { kind: 'web', i18nKey: 'settings.sections.booking', webPath: '/dashboard/settings/privacy' },
  branding: { kind: 'web', i18nKey: 'settings.sections.booking', webPath: '/dashboard/settings/branding' },
  business: { kind: 'web', i18nKey: 'settings.sections.booking', webPath: '/dashboard/business' },
  billing: { kind: 'web', i18nKey: 'settings.sections.booking', webPath: '/dashboard/settings/billing' },
};

function upgradeLabel(tier: MeTier, t: (k: string) => string): string {
  // Contract §4 gates `guests_*` + `insights_read` behind Plus+, and
  // `guests_vip` + `insights_revenue` behind Premium.
  return tier === 'starter'
    ? t('settings.lockedByTier.plus')
    : t('settings.lockedByTier.premium');
}

export default function SettingsHome() {
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const toast = useToast();
  const bottomInset = useBottomContentInset();
  const { semantic } = useTheme();
  const { t } = useT();
  const me = useMeStore((s) => s.data);
  const rows = me?.settings_rows ?? [];
  const locked = useMemo(() => new Set(me?.locked_by_tier ?? []), [me]);
  const tier = me?.restaurant.tier ?? 'starter';

  async function handleSignOut() {
    await signOut();
    toast.show(t('common.signedOut'), 'info');
  }

  // "account" is the account block at the bottom; filter it out of the
  // scrollable list so it doesn't duplicate.
  const listRows = rows.filter((r) => r !== 'account');

  return (
    <View style={[styles.root, { backgroundColor: semantic.bg.default }]}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: semantic.bg.default }}>
        <ScreenHeader
          eyebrow={t('shell.eyebrow')}
          title={t('settings.title')}
          subtitle={t('settings.subtitle')}
        />
      </SafeAreaView>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: bottomInset }]}
        showsVerticalScrollIndicator={false}>
        <Card padding="none">
          {listRows.map((rowKey, i) => {
            const spec = REGISTRY[rowKey];
            const isLocked =
              rowKey === 'guests'
                ? locked.has('guests_read')
                : rowKey === 'analytics'
                  ? locked.has('insights_read')
                  : false;
            const title = t(`${spec.i18nKey}.title`);
            const subtitle = isLocked
              ? upgradeLabel(tier, t)
              : t(`${spec.i18nKey}.subtitle`);
            return (
              <View key={rowKey}>
                <ListRow
                  title={title}
                  subtitle={subtitle}
                  trailing={
                    <Text tone="muted" style={styles.chev}>
                      {t('common.chevron')}
                    </Text>
                  }
                  onPress={() => {
                    if (isLocked) return;
                    if (spec.kind === 'route') router.push(spec.href);
                    // 'web' routes land in P1-4; silently no-op here.
                  }}
                />
                {i < listRows.length - 1 ? (
                  <View style={[styles.divider, { backgroundColor: semantic.border.default }]} />
                ) : null}
              </View>
            );
          })}
        </Card>

        <ThemeSettingsRow />
        <LanguageSettingsRow />

        <Card style={{ marginTop: spacing.lg }}>
          <Text variant="overline" tone="muted">
            {t('settings.account.overline')}
          </Text>
          <Text
            variant="bodyStrong"
            style={{ marginTop: spacing.xs, color: semantic.text.primary }}
            numberOfLines={1}>
            {session?.user.email ?? '—'}
          </Text>
          <Text
            tone="secondary"
            variant="caption"
            style={{ marginTop: spacing.xs, color: semantic.text.secondary }}>
            {t('settings.account.sessionNote')}
          </Text>
          <View style={{ height: spacing.base }} />
          <Button
            label={t('settings.account.signOut')}
            variant="destructive"
            onPress={handleSignOut}
            fullWidth
          />
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  body: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: spacing.base,
  },
  chev: {
    fontSize: 22,
    fontFamily: fontFamily.body,
    color: palette.stone,
  },
});
