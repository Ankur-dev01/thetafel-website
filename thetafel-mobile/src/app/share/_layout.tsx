import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design-system';

// Pushable stack layered above the native tabs for the Share surface
// (venue QR + public link). The ShareScreen itself owns its own header,
// so the stack hides its native header for the index route.
export default function ShareLayout() {
  const stackOptions = useStackScreenOptions();
  return (
    <Stack
      screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
