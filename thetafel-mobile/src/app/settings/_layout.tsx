import { Stack } from 'expo-router';

import { fontFamily, palette } from '@/design-system';

export default function SettingsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: palette.cream },
        headerTitleStyle: { fontFamily: fontFamily.bodySemibold, color: palette.earth },
        headerTintColor: palette.amber,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: palette.cream },
      }}>
      <Stack.Screen name="index" options={{ title: 'Settings', headerBackTitle: 'More' }} />
      <Stack.Screen name="[section]" options={{ title: 'Settings' }} />
      <Stack.Screen name="guests" options={{ headerShown: false }} />
      <Stack.Screen name="analytics" options={{ headerShown: false }} />
      <Stack.Screen name="share" options={{ headerShown: false }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
    </Stack>
  );
}
