// Shared bottom-content inset for screens that live under the NativeTabs
// shell (src/components/app-tabs.tsx).
//
// On iOS the native UITabBar — and the home indicator below it — are
// reported together as `insets.bottom` from react-native-safe-area-context,
// which NativeTabs installs around each screen's content. On Android the
// safe-area provider likewise rolls the material bottom bar + navigation
// gesture area into the same value. So the single source of truth for
// "how much space must sit between my last pixel and the tab bar" is
// `useSafeAreaInsets().bottom`.
//
// This hook adds one intentional spacing unit on top so the last card /
// button isn't flush against the tab chrome. Screens apply the return
// value to a ScrollView's `contentContainerStyle.paddingBottom`; floating
// action buttons apply it as `bottom`.

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/design-system';

export function useBottomContentInset(extra: number = spacing.lg): number {
  const insets = useSafeAreaInsets();
  return insets.bottom + extra;
}
