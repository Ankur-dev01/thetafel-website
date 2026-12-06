'use client'

/**
 * Pill toggle group (redesign) — e.g. Active / Completed, All / QR / Takeaway.
 * Purely presentational: the caller owns the value and the change handler,
 * so existing filter logic (URL params, state) stays untouched.
 */
type Option<T extends string> = { value: T; label: React.ReactNode; testId?: string }

export default function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className = '',
}: {
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={'inline-flex gap-0.5 rounded-full bg-paper p-1 ' + className}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            data-testid={o.testId}
            onClick={() => onChange(o.value)}
            className={
              'tafel-tap h-10 rounded-full px-[18px] text-[14px] transition-colors ' +
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tf-orange ' +
              (active ? 'bg-ink font-semibold text-sheet' : 'font-medium text-ink hover:bg-sheet')
            }
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
