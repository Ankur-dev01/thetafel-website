// Language picker row (nl / en). Sits next to the Theme row in
// Settings → Appearance for now; moves into Settings → Account once P1-1
// lands.
//
// `setLocale()` from `@/i18n` persists the choice on device AND calls
// `POST /api/dashboard/account/language { locale }` (contract §5 Account),
// so the preference follows the user across devices. The server call is
// best-effort — if it fails (offline, rate limit, 401), the local switch
// still applies and the next cold start re-reads /me's authoritative value.

import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, setLocale, useT, type AppLocale } from '@/i18n';

type Option = { value: AppLocale; i18nKey: string };

const OPTIONS: readonly Option[] = [
  { value: 'nl', i18nKey: 'settings.appearance.language.nl' },
  { value: 'en', i18nKey: 'settings.appearance.language.en' },
];

export function LanguageSettingsRow() {
  const { semantic } = useTheme();
  const { t, i18n } = useT();
  const current: AppLocale = i18n.language === 'en' ? 'en' : 'nl';

  async function pick(next: AppLocale) {
    await setLocale(next);
    void getLocale();
  }

  return (
    <Card style={{ marginTop: spacing.lg }}>
      <Text
        variant="bodyStrong"
        style={{ color: semantic.text.primary }}>
        {t('settings.appearance.language.label')}
      </Text>
      <Text
        tone="secondary"
        variant="caption"
        style={{ marginTop: spacing.xs, color: semantic.text.secondary }}>
        {t('settings.appearance.language.help')}
      </Text>

      <View style={[styles.row, { marginTop: spacing.base }]}>
        {OPTIONS.map((opt) => {
          const active = current === opt.value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                void pick(opt.value);
              }}
              style={[
                styles.pill,
                {
                  backgroundColor: active
                    ? semantic.accent.primary
                    : semantic.bg.elevated,
                  borderColor: active
                    ? semantic.accent.primary
                    : semantic.border.default,
                },
              ]}>
              <Text
                variant="bodyStrong"
                style={{
                  color: active ? palette.cream : semantic.text.primary,
                }}>
                {t(opt.i18nKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pill: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
