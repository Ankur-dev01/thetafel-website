import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design-system';
import { useT } from '@/i18n';

// Keep this section's list under any detail screen opened from elsewhere
// (another section, a notification or a cold-start link), so back returns to
// the list and the tab bar steps aside on the detail. Links into this
// section from another one pass { withAnchor: true } for the same reason.
export const unstable_settings = { anchor: 'index' };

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
