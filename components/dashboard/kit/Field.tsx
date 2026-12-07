import Icon from './Icon'

/**
 * Form kit (redesign, Dec 2026): one look for every dashboard input.
 *  - inputClasses / textareaClasses / selectClasses: white field, 18px
 *    corners, warm hairline, ink border on focus, red border when invalid.
 *  - Field: label + control + hint + error, spaced the same everywhere.
 *  - CheckRow: a checkbox as a full-width tappable row with a title and an
 *    optional line of explanation (replaces bare 16px checkboxes).
 *  - Section: a quiet group heading inside long forms and dialogs.
 */

const BASE =
  'w-full rounded-field border-[1.5px] bg-paper text-[15px] text-ink outline-none transition-colors ' +
  'placeholder:text-muted/70 focus:border-ink disabled:opacity-60 disabled:cursor-not-allowed'

export function inputClasses(invalid = false, className = '') {
  return `${BASE} h-12 px-4 ${invalid ? 'border-danger' : 'border-hairline'} ${className}`.trim()
}

export function textareaClasses(invalid = false, className = '') {
  return `${BASE} resize-none px-4 py-3 leading-relaxed ${invalid ? 'border-danger' : 'border-hairline'} ${className}`.trim()
}

export function selectClasses(invalid = false, className = '') {
  return (
    `${BASE} h-12 appearance-none bg-no-repeat pl-4 pr-11 ${invalid ? 'border-danger' : 'border-hairline'} ` +
    // Hand-drawn chevron (same stroke as the kit icons), as a data URI.
    "bg-[right_16px_center] bg-[length:16px_16px] bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23101010' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9.5l6 6 6-6'/%3E%3C/svg%3E\")] " +
    className
  ).trim()
}

export const labelClasses = 'mb-2 block text-[14px] font-semibold text-ink'
export const hintClasses = 'mt-1.5 text-[13px] leading-snug text-muted'
export const errorClasses = 'mt-1.5 text-[13px] font-medium text-danger'

type FieldProps = {
  label: React.ReactNode
  htmlFor?: string
  hint?: React.ReactNode
  error?: string | null
  /** Right-aligned extra on the label line, e.g. a character count. */
  aside?: React.ReactNode
  className?: string
  children: React.ReactNode
}

export function Field({ label, htmlFor, hint, error, aside, className = '', children }: FieldProps) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        {htmlFor ? (
          <label htmlFor={htmlFor} className={labelClasses}>
            {label}
          </label>
        ) : (
          <span className={labelClasses}>{label}</span>
        )}
        {aside && <span className="tf-num mb-2 text-[12px] text-muted">{aside}</span>}
      </div>
      {children}
      {hint && !error && <p className={hintClasses}>{hint}</p>}
      {error && (
        <p className={errorClasses} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

type CheckRowProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  title: React.ReactNode
  hint?: React.ReactNode
  disabled?: boolean
  testId?: string
  className?: string
}

export function CheckRow({ checked, onChange, title, hint, disabled = false, testId, className = '' }: CheckRowProps) {
  return (
    <label
      className={[
        'tafel-tap flex cursor-pointer items-start gap-3 rounded-row bg-paper px-4 py-3.5 transition-colors',
        checked ? 'ring-[1.5px] ring-inset ring-ink' : 'ring-1 ring-inset ring-hairline hover:ring-ink/30',
        disabled ? 'cursor-not-allowed opacity-60' : '',
        className,
      ].join(' ')}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        data-testid={testId}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={[
          'mt-0.5 inline-flex h-6 w-6 flex-none items-center justify-center rounded-full transition-colors',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tf-orange',
          checked ? 'bg-ink text-sheet' : 'bg-sheet ring-[1.5px] ring-inset ring-ink/25',
        ].join(' ')}
      >
        {checked && <Icon name="check" size={14} />}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold leading-snug text-ink">{title}</span>
        {hint && <span className="mt-0.5 block text-[13px] leading-snug text-muted">{hint}</span>}
      </span>
    </label>
  )
}

export function Section({ title, children, className = '' }: { title: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col gap-4 ${className}`}>
      <h3 className="tf-display text-[22px] text-ink">{title}</h3>
      {children}
    </section>
  )
}
