'use client';

/**
 * MobileShellWrapper (dashboard, redesign)
 *
 * Lays out the responsive chrome on the dark Tafel shell:
 *
 *   Desktop (≥ 768px): ink sidebar fixed left (72px icon rail up to 1100px,
 *   248px from 1100px). The header sits on the ink frame; page content sits
 *   on one cream sheet with 36px corners.
 *
 *   Phone (< 768px): sidebar hidden; dark header on top, the cream sheet
 *   below it with rounded top corners, padded at the bottom to clear the
 *   floating tab bar.
 */

type MobileShellWrapperProps = {
  sidebar: React.ReactNode;
  tabBar: React.ReactNode;
  header: React.ReactNode;
  children: React.ReactNode;
};

export default function MobileShellWrapper({
  sidebar,
  tabBar,
  header,
  children,
}: MobileShellWrapperProps) {
  return (
    <div className="min-h-screen bg-ink text-ink">
      {/* Desktop sidebar — fixed to viewport. Ranges are non-overlapping
          (md:max-[1099px] / min-[1100px]) on purpose: two competing
          breakpoint utilities on the same property don't reliably cascade
          (caught in D1.3, broke click targeting). */}
      <aside data-app-hide className="hidden md:flex md:flex-col fixed top-0 left-0 h-screen max-md:w-0 md:max-[1099px]:w-[72px] min-[1100px]:w-[248px] bg-ink text-sheet overflow-y-auto z-20">
        {sidebar}
      </aside>

      {/* Main pane */}
      <div data-app-full className="max-md:pl-0 md:max-[1099px]:pl-[72px] min-[1100px]:pl-[248px] min-h-screen flex flex-col">
        {header}
        <main className="flex-1 bg-sheet px-4 pb-32 pt-2 max-md:rounded-t-[32px] md:mr-3 md:mb-3 md:rounded-sheet md:px-7 md:pb-10 md:pt-4">
          {children}
        </main>
      </div>

      {/* Phone bottom tab bar */}
      {tabBar}
    </div>
  );
}
