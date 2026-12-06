/**
 * StatusChip — the four dashboard status tones as pills (redesign).
 * Colour is never the only signal: the label is always visible.
 *  success → sage (done / arrived) · warning → ochre (needs attention)
 *  danger  → red tint (problem)     · neutral → quiet ink tint
 */

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral';

const TONES: Record<StatusTone, string> = {
  success: 'bg-sage text-sage-ink',
  warning: 'bg-ochre text-ink',
  danger: 'bg-danger-bg text-danger',
  neutral: 'bg-ink/[0.07] text-ink',
};

type StatusChipProps = {
  tone: StatusTone;
  label: string;
  icon?: React.ReactNode;
};

export default function StatusChip({ tone, label, icon }: StatusChipProps) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium leading-tight ' +
        TONES[tone]
      }
    >
      {icon}
      {label}
    </span>
  );
}
