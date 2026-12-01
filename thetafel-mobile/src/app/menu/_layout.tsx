import { Stack } from 'expo-router';

import { fontFamily, palette } from '@/design-system';
import { useT } from '@/i18n';

export default function MenuLayout() {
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
      <Stack.Screen name="index" options={{ title: t('menu.title'), headerBackTitle: t('common.more') }} />
      <Stack.Screen name="[categoryId]" options={{ title: t('menu.categoryTitle') }} />
    </Stack>
  );
}
