/**
 * DashboardShell
 *
 * Server component. Mounts the resolved dashboard context into the
 * responsive chrome: dark sidebar (desktop) + phone bottom tab bar + sticky
 * header. Auth and membership resolution happen in the layout via
 * resolveDashboardContext before this renders.
 */

import type { DashboardContext } from '@/lib/dashboard/resolveDashboardContext';
import { navItemsForRole } from '@/lib/dashboard/nav';
import MobileShellWrapper from './MobileShellWrapper';
import DashboardSidebar from './DashboardSidebar';
import PhoneTabBar from './PhoneTabBar';
import SupportLink from './SupportLink';
import DashboardHeader from './DashboardHeader';
import BillingPastDueBanner from './BillingPastDueBanner';
import StaffLanguageSync from './StaffLanguageSync';
import { dashboardFontClasses } from '@/components/dashboard/kit/fonts';

type DashboardShellProps = {
  locale: 'nl' | 'en';
  context: DashboardContext;
  /** Formatted offline date when the subscription is past_due, else null. */
  pastDueOfflineDate?: string | null;
  children: React.ReactNode;
};

export default function DashboardShell({
  locale,
  context,
  pastDueOfflineDate = null,
  children,
}: DashboardShellProps) {
  const { restaurant, staff } = context;

  // Never fall back to "The Tafel" — the restaurant's own name only.
  const restaurantName =
    restaurant.display_name ??
    restaurant.trade_name ??
    restaurant.legal_name ??
    restaurant.name;

  const items = navItemsForRole(staff.role);

  const banner = pastDueOfflineDate ? (
    <div className="pt-4">
      <BillingPastDueBanner locale={locale} offlineDate={pastDueOfflineDate} />
    </div>
  ) : null;

  // Kitchen: single-purpose, full-screen order queue — no sidebar, no tab bar,
  // no navigation; only language, account and log out in the header.
  const languageSync = <StaffLanguageSync locale={locale} staffLanguage={staff.language} languageSettled={staff.languageSettled} />;

  if (staff.role === 'kitchen') {
    return (
      <div className={`${dashboardFontClasses} min-h-screen bg-ink text-ink`} data-testid="kitchen-shell">
        {languageSync}
        <DashboardHeader
          locale={locale}
          restaurantName={restaurantName}
          paused={restaurant.paused_at !== null}
          showLogout
        />
        <main className="min-h-[calc(100vh-76px)] bg-sheet px-4 pb-10 pt-2 max-md:rounded-t-[32px] md:mx-3 md:mb-3 md:rounded-sheet md:px-7 md:pt-4">
          {banner}
          {children}
          <SupportLink locale={locale} variant="footer" />
        </main>
      </div>
    );
  }

  return (
    <div className={dashboardFontClasses}>
    <MobileShellWrapper
      sidebar={
        <DashboardSidebar
          locale={locale}
          restaurantName={restaurantName}
          staffRole={staff.role}
          items={items}
        />
      }
      tabBar={<PhoneTabBar locale={locale} items={items} />}
      header={
        <DashboardHeader
          locale={locale}
          restaurantName={restaurantName}
          paused={restaurant.paused_at !== null}
        />
      }
    >
      {languageSync}
      {banner}
      {children}
    </MobileShellWrapper>
    </div>
  );
}
