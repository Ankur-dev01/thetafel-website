import { Redirect } from 'expo-router';

// Root of the authenticated shell. Redirects to the Today tab so cold-start
// and unmatched deep links land on the primary surface.
// Deep links to /catalog, /explore, /bookings/[id] etc. still resolve directly.
export default function IndexRedirect() {
  return <Redirect href="/today" />;
}
