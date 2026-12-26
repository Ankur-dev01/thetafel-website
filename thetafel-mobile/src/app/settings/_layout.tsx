import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design-system';
import { useT } from '@/i18n';

export default function SettingsLayout() {
  const stackOptions = useStackScreenOptions();
  // APP-4: header titles follow the app language (were hard-coded English).
  const { t } = useT();
  return (
    <Stack
      screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('settings.title'), headerBackTitle: t('common.more') }} />
      <Stack.Screen name="[section]" options={{ title: t('settings.title') }} />
      <Stack.Screen name="guests" options={{ headerShown: false }} />
      <Stack.Screen name="guest/[id]" options={{ title: t('guests.detailTitle') }} />
      <Stack.Screen name="analytics" options={{ headerShown: false }} />
      <Stack.Screen name="share" options={{ headerShown: false }} />
      <Stack.Screen name="notifications" options={{ title: t('settings.sections.notifications.title') }} />
    </Stack>
  );
}
