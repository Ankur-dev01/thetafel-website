// Theme picker row (Dark / Light / System). Lives inside Settings for now;
// moves into Settings → Account once P1-1 (Account screen) lands.

import { View } from 'react-native';

import { Card } from '@/components/composite';
import { ChoicePills } from '@/components/kit';
import { Text } from '@/components/primitives';
import { spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';



export function ThemeSettingsRow() {
  const { mode, semantic, setMode } = useTheme();
  const { t } = useT();

  return (
    <Card style={{ marginTop: spacing.lg }}>
      <Text variant="overline" tone="muted">
        {t('settings.appearance.overline')}
      </Text>
      <Text
        variant="bodyStrong"
        style={{ marginTop: spacing.xs, color: semantic.text.primary }}>
        {t('settings.appearance.theme.label')}
      </Text>
      <Text
        tone="secondary"
        variant="caption"
        style={{ marginTop: spacing.xs, color: semantic.text.secondary }}>
        {t('settings.appearance.theme.help')}
      </Text>

      <View style={{ marginTop: spacing.base }}>
        <ChoicePills
          options={[
            { value: 'dark' as const, label: t('settings.appearance.theme.dark'), icon: 'moon' as const },
            { value: 'light' as const, label: t('settings.appearance.theme.light'), icon: 'sun' as const },
            { value: 'system' as const, label: t('settings.appearance.theme.system'), icon: 'phoneDevice' as const },
          ]}
          value={mode}
          onChange={(next) => {
            void setMode(next);
          }}
        />
      </View>
    </Card>
  );
}

