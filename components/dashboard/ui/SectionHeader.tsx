/**
 * SectionHeader — the page-title primitive (redesign): condensed uppercase
 * Archivo title on the cream sheet, optional Jost subtitle, optional
 * right-slot for actions (wraps under the title on narrow screens).
 */

type SectionHeaderProps = {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
};

export default function SectionHeader({
  title,
  subtitle,
  rightSlot,
}: SectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-4 pb-3">
      <div className="min-w-0">
        <h1 className="tf-display text-[48px] text-ink md:text-[64px]">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {rightSlot && <div className="flex-shrink-0">{rightSlot}</div>}
    </div>
  );
}
