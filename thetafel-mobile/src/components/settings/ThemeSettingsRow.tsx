// Theme picker row (Dark / Light / System). Lives inside Settings for now;
// moves into Settings → Account once P1-1 (Account screen) lands.

import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/composite';
import { Text } from '@/components/primitives';
import { palette, spacing } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import type { ThemeMode } from '@/hooks/use-theme';
import { useT } from '@/i18n';

type Option = { value: ThemeMode; i18nKey: string };

const OPTIONS: readonly Option[] = [
  { value: 'dark', i18nKey: 'settings.appearance.theme.dark' },
  { value: 'light', i18nKey: 'settings.appearance.theme.light' },
  { value: 'system', i18nKey: 'settings.appearance.theme.system' },
];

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

      <View style={[styles.row, { marginTop: spacing.base }]}>
        {OPTIONS.map((opt) => {
          const active = mode === opt.value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                void setMode(opt.value);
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
