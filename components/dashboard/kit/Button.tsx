import { forwardRef } from 'react'
import Icon, { type IconName } from './Icon'

/**
 * Dashboard button (redesign). Fully rounded, 44–56px tall.
 *  - primary  : ink, the main action on a screen or card
 *  - accent   : Tafel orange, "add / create" actions
 *  - outline  : quiet secondary action
 *  - danger   : destructive (cancel, delete, write off) — outlined red
 *  - light    : cream/white button on dark or coloured blocks
 */
export type ButtonVariant = 'primary' | 'accent' | 'outline' | 'danger' | 'light'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-sheet hover:bg-charcoal',
  accent: 'bg-tf-orange text-ink hover:bg-tf-orange-deep',
  outline: 'bg-transparent text-ink border-[1.5px] border-ink/25 hover:border-ink',
  danger: 'bg-transparent text-danger border-[1.5px] border-danger hover:bg-danger-bg',
  light: 'bg-sheet text-ink hover:bg-paper',
}

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-10 px-4 text-[14px] gap-2',
  md: 'h-12 px-[22px] text-[15px] gap-2.5',
  lg: 'h-14 px-6 text-[16px] gap-3',
}

export function buttonClasses({
  variant = 'primary',
  size = 'md',
  full = false,
  className = '',
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  full?: boolean
  className?: string
} = {}) {
  return [
    'tafel-tap inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap',
    'transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tf-orange',
    VARIANT[variant],
    SIZE[size],
    full ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: IconName
  full?: boolean
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, full = false, className = '', type = 'button', children, ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClasses({ variant, size, full, className })} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} />}
      {children}
    </button>
  )
})

export default Button
