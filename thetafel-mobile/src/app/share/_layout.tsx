import { Stack } from 'expo-router';

import { fontFamily, palette } from '@/design-system';

// Pushable stack layered above the native tabs for the Share surface
// (venue QR + public link). The ShareScreen itself owns its own header,
// so the stack hides its native header for the index route.
export default function ShareLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: palette.cream },
        headerTitleStyle: { fontFamily: fontFamily.bodySemibold, color: palette.earth },
        headerTintColor: palette.amber,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: palette.cream },
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
