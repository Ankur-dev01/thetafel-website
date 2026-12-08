// Language picker row (nl / en). Sits next to the Theme row in
// Settings → Appearance for now; moves into Settings → Account once P1-1
// lands.
//
// `setLocale()` from `@/i18n` persists the choice on device AND calls
// `POST /api/dashboard/account/language { locale }` (contract §5 Account),
// so the preference follows the user across devices. The server call is
// best-effort — if it fails (offline, rate limit, 401), the local switch
// still applies and the next cold start re-reads /me's authoritative value.

import { View } from 'react-native';

import { Card } from '@/components/composite';
import { ChoicePills } from '@/components/kit';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, setLocale, useT, type AppLocale } from '@/i18n';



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

      <View style={{ marginTop: spacing.base }}>
        <ChoicePills
          options={[
            { value: 'nl' as const, label: t('settings.appearance.language.nl'), icon: 'globe' as const },
            { value: 'en' as const, label: t('settings.appearance.language.en'), icon: 'globe' as const },
          ]}
          value={current}
          onChange={(next) => {
            void pick(next);
          }}
        />
      </View>
    </Card>
  );
}

