import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design-system';

export default function TodayLayout() {
  const stackOptions = useStackScreenOptions();
  return (
    <Stack
      screenOptions={{ ...stackOptions, headerShown: false }}
    />
  );
}
