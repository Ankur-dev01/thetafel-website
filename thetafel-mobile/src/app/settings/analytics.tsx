import { AnalyticsScreen } from '@/components/analytics';

// Reached from the Settings tab. AnalyticsScreen supplies its own
// ScreenHeader, so the Settings stack hides its native header for this route
// (see src/app/settings/_layout.tsx).
export default function AnalyticsRoute() {
  return <AnalyticsScreen />;
}
