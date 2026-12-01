import { Stack } from 'expo-router';

import { fontFamily, palette } from '@/design-system';
import { useT } from '@/i18n';

export default function SettingsLayout() {
  // APP-4: header titles follow the app language (were hard-coded English).
  const { t } = useT();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: palette.cream },
        headerTitleStyle: { fontFamily: fontFamily.bodySemibold, color: palette.earth },
        headerTintColor: palette.amber,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: palette.cream },
      }}>
      <Stack.Screen name="index" options={{ title: t('settings.title'), headerBackTitle: t('common.more') }} />
      <Stack.Screen name="[section]" options={{ title: t('settings.title') }} />
      <Stack.Screen name="guests" options={{ headerShown: false }} />
      <Stack.Screen name="analytics" options={{ headerShown: false }} />
      <Stack.Screen name="share" options={{ headerShown: false }} />
      <Stack.Screen name="notifications" options={{ title: t('settings.sections.notifications.title') }} />
    </Stack>
  );
}
