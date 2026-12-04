import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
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
import { openWebsite, WEB_PATHS } from '@/lib/web';
import { useAuthStore } from '@/state/authStore';
import { useMeStore } from '@/state/meStore';

// Static registry: every row the server can send via `me.settings_rows`,
// mapped to its localisation prefix + a navigation action. Rows the mobile
// app has no native screen for in v1 (account / team / privacy / branding /
// business / billing) open the matching website page in the in-app browser.
type RowSpec =
  | { kind: 'route'; i18nKey: string; href: Parameters<typeof router.push>[0] }
  | { kind: 'web'; i18nKey: string; webPath: string };

const REGISTRY: Record<MeSettingsRow, RowSpec> = {
  account: { kind: 'web', i18nKey: 'settings.sections.account', webPath: WEB_PATHS.account },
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
  // Web-only rows: open the website settings page in the in-app browser.
  team: { kind: 'web', i18nKey: 'settings.sections.team', webPath: WEB_PATHS.staff },
  privacy: { kind: 'web', i18nKey: 'settings.sections.privacy', webPath: WEB_PATHS.privacy },
  branding: { kind: 'web', i18nKey: 'settings.sections.branding', webPath: WEB_PATHS.branding },
  business: { kind: 'web', i18nKey: 'settings.sections.business', webPath: WEB_PATHS.business },
  billing: { kind: 'web', i18nKey: 'settings.sections.billing', webPath: WEB_PATHS.billing },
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
  const { t, i18n } = useT();
  const language = i18n.language;
  const me = useMeStore((s) => s.data);
  const isOwner = me?.role === 'owner';
  const rows = me?.settings_rows ?? [];
  const locked = useMemo(() => new Set(me?.locked_by_tier ?? []), [me]);
  const tier = me?.restaurant.tier ?? 'starter';

  async function handleSignOut() {
    await signOut();
    toast.show(t('common.signedOut'), 'info');
  }

  // "account" lives in the account block at the bottom; filter it out of
  // the scrollable list so it doesn't duplicate.
  // APP-11: the Notifications screen is a per-device setting (push permission,
  // new-order sound, haptics), so every role gets it, kitchen included, even
  // when the server's `settings_rows` (restaurant-level permissions) omit it.
  const serverRows = rows.filter((r) => r !== 'account');
  const listRows: MeSettingsRow[] =
    me && !serverRows.includes('notifications') ? ['notifications', ...serverRows] : serverRows;
  const hasAccountRow = rows.includes('account');

  const chevron = (
    <Text tone="muted" style={styles.chev}>
      {t('common.chevron')}
    </Text>
  );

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
                  trailing={chevron}
                  onPress={() => {
                    if (isLocked) return;
                    if (spec.kind === 'route') router.push(spec.href);
                    else openWebsite(spec.webPath, language);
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

        <Card padding="none" style={{ marginTop: spacing.lg }}>
          <Text variant="overline" tone="muted" style={styles.cardOverline}>
            {t('settings.legal.overline')}
          </Text>
          <ListRow
            title={t('settings.legal.privacyPolicy')}
            trailing={chevron}
            onPress={() => openWebsite(WEB_PATHS.privacyPolicy, language)}
          />
          <View style={[styles.divider, { backgroundColor: semantic.border.default }]} />
          <ListRow
            title={t('settings.legal.terms')}
            trailing={chevron}
            onPress={() => openWebsite(WEB_PATHS.terms, language)}
          />
        </Card>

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
          {hasAccountRow ? (
            <ListRow
              title={t('settings.sections.account.title')}
              subtitle={t('settings.sections.account.subtitle')}
              trailing={chevron}
              onPress={() => openWebsite(WEB_PATHS.account, language)}
              style={styles.accountRow}
            />
          ) : null}
          <View style={{ height: spacing.base }} />
          <Button
            label={t('settings.account.signOut')}
            variant="destructive"
            onPress={handleSignOut}
            fullWidth
          />
          {isOwner ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t('settings.account.delete')}
              onPress={() => openWebsite(WEB_PATHS.accountDelete, language)}
              hitSlop={8}
              style={styles.deleteLink}>
              <Text variant="bodyStrong" style={{ color: semantic.status.danger }}>
                {t('settings.account.delete')}
              </Text>
            </Pressable>
          ) : null}
        </Card>

        <Text variant="caption" tone="muted" style={styles.versionLine}>
          {t('settings.appVersion.line', {
            version: Constants.expoConfig?.version ?? '—',
            build:
              Updates.isEnabled && !Updates.isEmbeddedLaunch && Updates.updateId
                ? Updates.updateId.slice(0, 8)
                : t('settings.appVersion.embedded'),
          })}
        </Text>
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
  cardOverline: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
  },
  accountRow: {
    marginTop: spacing.sm,
    paddingHorizontal: 0,
  },
  deleteLink: {
    marginTop: spacing.base,
    alignSelf: 'center',
    paddingVertical: spacing.xs,
  },
  versionLine: {
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  chev: {
    fontSize: 22,
    fontFamily: fontFamily.body,
    color: palette.stone,
  },
});
