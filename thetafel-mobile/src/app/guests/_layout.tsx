import { Stack } from 'expo-router';

import { fontFamily, palette } from '@/design-system';
import { useT } from '@/i18n';

// Pushable stack layered above the native tabs. Only used for the Guest
// detail screen; the list lives inside the Settings tab stack at
// src/app/settings/guests.tsx so the Settings tab stays selected while
// browsing the list.
export default function GuestsLayout() {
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
      <Stack.Screen name="[id]" options={{ title: t('guests.detailTitle') }} />
    </Stack>
  );
}
