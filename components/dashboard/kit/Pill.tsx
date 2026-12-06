import Icon, { type IconName } from './Icon'

/**
 * Pill (redesign): statuses, counts, meta. One colour per meaning:
 *  attention (ochre) · progress (orange) · done (sage) · doneStrong (sage ink)
 *  soft (orange tint) · danger · neutral (cream) · paper · ink · onDark
 * `num` switches to the mono face for times, prices and counts.
 */
export type PillTone =
  | 'attention'
  | 'progress'
  | 'done'
  | 'doneStrong'
  | 'soft'
  | 'danger'
  | 'neutral'
  | 'paper'
  | 'ink'
  | 'onDark'

const TONE: Record<PillTone, string> = {
  attention: 'bg-ochre text-ink',
  progress: 'bg-tf-orange text-ink',
  done: 'bg-sage text-sage-ink',
  doneStrong: 'bg-sage-ink text-sage',
  soft: 'bg-tf-orange-soft text-tf-orange-text',
  danger: 'bg-danger-bg text-danger',
  neutral: 'bg-sheet text-ink',
  paper: 'bg-paper text-ink',
  ink: 'bg-ink text-sheet',
  onDark: 'bg-white/[0.12] text-sheet',
}

type PillProps = {
  tone?: PillTone
  num?: boolean
  icon?: IconName
  dot?: string
  size?: 'sm' | 'md'
  className?: string
  children: React.ReactNode
} & Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'>

export default function Pill({
  tone = 'neutral',
  num = false,
  icon,
  dot,
  size = 'md',
  className = '',
  children,
  ...rest
}: PillProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full whitespace-nowrap leading-tight font-medium',
        size === 'sm' ? 'px-2.5 py-1 text-[12px]' : 'px-3 py-1.5 text-[13px]',
        num ? 'tf-num' : '',
        TONE[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {dot && <span className="h-[7px] w-[7px] flex-none rounded-full" style={{ background: dot }} aria-hidden="true" />}
      {icon && <Icon name={icon} size={15} />}
      {children}
    </span>
  )
}
