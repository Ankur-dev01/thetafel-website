// Shared bottom-content inset for screens that live under the floating tab
// bar (src/components/shell/FloatingTabBar.tsx).
//
// The pill floats above the device's bottom inset (home indicator / Android
// navigation bar), so the space a screen must keep free below its last
// pixel is: device inset + the pill's height and gap + one breathing unit.
// Screens apply the return value to a ScrollView's
// `contentContainerStyle.paddingBottom`; floating action buttons apply it
// as `bottom`.

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_SPACE } from '@/components/shell/FloatingTabBar';
import { spacing } from '@/design-system';

export function useBottomContentInset(extra: number = spacing.lg): number {
  const insets = useSafeAreaInsets();
  return insets.bottom + TAB_BAR_SPACE + extra;
}
