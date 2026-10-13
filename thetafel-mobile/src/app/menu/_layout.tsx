import { Stack } from 'expo-router';

import { fontFamily, palette } from '@/design-system';

export default function MenuLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: palette.cream },
        headerTitleStyle: { fontFamily: fontFamily.bodySemibold, color: palette.earth },
        headerTintColor: palette.amber,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: palette.cream },
      }}>
      <Stack.Screen name="index" options={{ title: 'Menu', headerBackTitle: 'More' }} />
      <Stack.Screen name="[categoryId]" options={{ title: 'Category' }} />
    </Stack>
  );
}
