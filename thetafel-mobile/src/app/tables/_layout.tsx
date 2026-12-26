import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design-system';

// Keep this section's list under any detail screen opened from elsewhere
// (another section, a notification or a cold-start link), so back returns to
// the list and the tab bar steps aside on the detail. Links into this
// section from another one pass { withAnchor: true } for the same reason.
export const unstable_settings = { anchor: 'index' };

export default function TablesLayout() {
  const stackOptions = useStackScreenOptions();
  return (
    <Stack
      screenOptions={stackOptions}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
