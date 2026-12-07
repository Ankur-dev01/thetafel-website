/**
 * SectionHeader — the top of a page's cream sheet (redesign).
 *
 * The page TITLE now lives in the dark header above the sheet (see
 * DashboardHeader + lib/dashboard/pageTitles.ts, approved design Dec 2026),
 * so this renders the optional subtitle and right-slot actions only. `title`
 * is kept for accessibility tooling and as documentation of which title the
 * header shows; it is not printed again.
 */

type SectionHeaderProps = {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
};

export default function SectionHeader({
  subtitle,
  rightSlot,
}: SectionHeaderProps) {
  if (!subtitle && !rightSlot) return <div className="pt-1" />;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-2 pt-1">
      {subtitle ? <p className="min-w-0 max-w-[720px] text-[15px] leading-relaxed text-muted">{subtitle}</p> : <span />}
      {rightSlot && <div className="flex-shrink-0">{rightSlot}</div>}
    </div>
  );
}
