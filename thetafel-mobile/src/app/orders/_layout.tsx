import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design-system';
import { useT } from '@/i18n';

export default function OrdersLayout() {
  const stackOptions = useStackScreenOptions();
  // APP-4: header titles follow the app language (were hard-coded English).
  const { t } = useT();
  return (
    <Stack
      screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="history" options={{ title: t('orders.history.title') }} />
      <Stack.Screen name="[id]" options={{ title: t('orders.detailTitle') }} />
    </Stack>
  );
}
