import { Stack } from 'expo-router';

import { palette } from '@/design-system';

export default function TodayLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.cream },
      }}
    />
  );
}
