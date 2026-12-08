import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design-system';
import { useT } from '@/i18n';

export default function MenuLayout() {
  const stackOptions = useStackScreenOptions();
  // APP-4: header titles follow the app language (were hard-coded English).
  const { t } = useT();
  return (
    <Stack
      screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ headerShown: false, title: t('menu.title'), headerBackTitle: t('common.more') }} />
      <Stack.Screen name="[categoryId]" options={{ title: t('menu.categoryTitle') }} />
    </Stack>
  );
}
