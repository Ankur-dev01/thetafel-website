import { GuestListScreen } from '@/components/guests';

// Guest list is reached from the Settings tab. The Settings stack supplies
// the "Guests" header (see src/app/settings/_layout.tsx). Guest detail is a
// separate pushable route at /guests/[id] so the Settings tab stays
// highlighted while the user is browsing the list.
export default function GuestsRoute() {
  return <GuestListScreen />;
}
