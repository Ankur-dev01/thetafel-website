import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design-system';

export default function TablesLayout() {
  const stackOptions = useStackScreenOptions();
  return (
    <Stack
      screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
