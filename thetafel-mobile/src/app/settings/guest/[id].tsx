import { GuestDetailScreen } from '@/components/guests';

// Guest detail lives in the Settings stack, under the guest list. As a pushed
// screen it gets the stack's back button, the tab bar steps aside like on
// every other detail screen, and the Settings tab stays the active one.
// (It used to be a separate /guests/[id] route beside the tabs: no back
// button, "Today" highlighted, and the tab bar covering "Save note".)
export default function GuestDetailRoute() {
  return <GuestDetailScreen />;
}
