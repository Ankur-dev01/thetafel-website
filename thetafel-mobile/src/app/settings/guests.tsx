import { GuestListScreen } from '@/components/guests';

// Guest list is reached from the Settings tab. The Settings stack supplies
// the "Guests" header (see src/app/settings/_layout.tsx). Guest detail is
// pushed onto the same stack at /settings/guest/[id].
export default function GuestsRoute() {
  return <GuestListScreen />;
}
