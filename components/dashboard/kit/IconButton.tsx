import { forwardRef } from 'react'
import Icon, { type IconName } from './Icon'

/**
 * Round icon-only button (redesign). The round ↗ arrow means "open this".
 * `label` is required: it becomes the accessible name and the tooltip.
 */
export type IconButtonTone = 'ink' | 'paper' | 'sheet' | 'orange' | 'ghost' | 'ghostDark'

const TONE: Record<IconButtonTone, string> = {
  ink: 'bg-ink text-sheet hover:bg-charcoal',
  paper: 'bg-paper text-ink hover:bg-sheet',
  sheet: 'bg-sheet text-ink hover:bg-peach',
  orange: 'bg-tf-orange text-ink hover:bg-tf-orange-deep',
  ghost: 'bg-transparent text-ink hover:bg-ink/5',
  ghostDark: 'bg-transparent text-muted-on-dark hover:text-sheet hover:bg-white/5',
}

export function iconButtonClasses(tone: IconButtonTone = 'paper', size = 44, className = '') {
  return [
    'tafel-tap inline-flex flex-none items-center justify-center rounded-full transition-colors',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tf-orange',
    TONE[tone],
    size >= 48 ? 'h-12 w-12' : size >= 44 ? 'h-11 w-11' : size >= 40 ? 'h-10 w-10' : 'h-9 w-9',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

type IconButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  icon: IconName
  label: string
  tone?: IconButtonTone
  size?: 36 | 40 | 44 | 48
}

const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, tone = 'paper', size = 44, className = '', type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={iconButtonClasses(tone, size, className)}
      {...rest}
    >
      <Icon name={icon} size={size >= 44 ? 20 : 18} />
    </button>
  )
})

export default IconButton
