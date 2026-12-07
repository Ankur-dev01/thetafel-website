'use client';

import { useLocale } from 'next-intl';
import { Link } from '@/i18n/routing';
import type { StatusTone } from './StatusChip';
import Icon, { type IconName } from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';

/**
 * AlertStrip (redesign) — alerts in priority order as rounded colour rows:
 * red tint for danger, ochre for warning, white for neutral. Each row has
 * an ink icon tile, the label, its action and a dismiss button.
 * Renders nothing when there are no alerts (no "all clear" filler — PRD §4.1).
 * Per-day per-device dismissal is the caller's concern (D1.2); this component
 * only invokes onDismiss.
 */

export type DashboardAlert = {
  id: string;
  tone: StatusTone;
  label: string;
  actionHref?: string;
  actionLabel?: string;
  onDismiss?: () => void;
};

const ROW: Record<StatusTone, { row: string; tile: string; icon: IconName }> = {
  danger: { row: 'bg-danger-bg', tile: 'bg-danger text-paper', icon: 'alert' },
  warning: { row: 'bg-ochre', tile: 'bg-ink text-ochre', icon: 'clock' },
  success: { row: 'bg-sage', tile: 'bg-sage-ink text-sage', icon: 'check' },
  neutral: { row: 'bg-paper', tile: 'bg-ink text-sheet', icon: 'bell' },
};

type AlertStripProps = {
  alerts: DashboardAlert[];
};

export default function AlertStrip({ alerts }: AlertStripProps) {
  const closeLabel = useLocale() === 'en' ? 'Close' : 'Sluiten';
  if (alerts.length === 0) return null;

  return (
    <div role="status">
      <ul className="flex flex-col gap-2">
        {alerts.map((alert) => {
          const s = ROW[alert.tone];
          return (
            <li key={alert.id} className={'flex flex-wrap items-center gap-3 rounded-block p-2.5 pr-3 md:gap-4 ' + s.row}>
              <span className={'inline-flex h-12 w-12 flex-none items-center justify-center rounded-[16px] ' + s.tile}>
                <Icon name={s.icon} size={22} />
              </span>
              <span className="min-w-[180px] flex-1 text-[16px] font-semibold leading-snug text-ink">{alert.label}</span>
              <span className="ml-auto flex items-center gap-2">
                {alert.actionHref && alert.actionLabel && (
                  <Link href={alert.actionHref} className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                    {alert.actionLabel}
                  </Link>
                )}
                {alert.onDismiss && (
                  <button
                    type="button"
                    onClick={alert.onDismiss}
                    aria-label={closeLabel}
                    title={closeLabel}
                    className={iconButtonClasses('ghost', 40, 'bg-ink/[0.06]')}
                  >
                    <Icon name="close" size={18} />
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
