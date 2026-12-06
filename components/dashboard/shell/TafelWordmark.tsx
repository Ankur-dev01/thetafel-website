import { TafelLogo, TafelMark } from '@/components/home/svgs'

/**
 * The official Tafel logo for the dashboard shell (never redrawn — the
 * Brandbook forbids recreating it). `compact` shows the symbol only.
 * `className` controls visibility/spacing of the outer wrapper only.
 */
export default function TafelWordmark({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  return (
    <span className={className}>
      <span className="inline-flex items-center text-sheet" role="img" aria-label="The Tafel">
        {compact ? <TafelMark className="h-[22px] w-auto" /> : <TafelLogo className="h-[20px] w-auto" />}
      </span>
    </span>
  )
}
