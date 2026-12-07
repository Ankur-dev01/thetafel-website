'use client';

/**
 * FilterPill: pill filter with an optional count badge. The accessible name
 * stays "Label (n)" so it reads the same as the old text chips.
 */
type FilterPillProps = {
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
  testId?: string;
};

export default function FilterPill({ label, count = 0, active, onClick, testId }: FilterPillProps) {
  const name = `${label}${count > 0 ? ` (${count})` : ''}`;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={name}
      aria-pressed={active}
      data-testid={testId}
      className={`tafel-tap inline-flex h-11 flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-4 text-[15px] font-medium transition-colors ${
        count > 0 ? 'pr-1.5' : 'pr-4'
      } ${active ? 'bg-ink text-sheet' : 'bg-paper text-ink hover:bg-peach/60'}`}
    >
      {label}
      {count > 0 && (
        <span
          aria-hidden
          className={`tf-num inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[13px] ${
            active ? 'bg-tf-orange text-ink' : 'bg-sheet text-ink'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

export const FILTER_ROW = '-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible';
