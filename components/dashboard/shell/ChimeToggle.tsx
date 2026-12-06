'use client';

import { useTranslations } from 'next-intl';
import Icon from '@/components/dashboard/kit/Icon';

type ChimeToggleProps = {
  enabled: boolean;
  onToggle: (next: boolean) => void;
};

/**
 * Header bell button — visible only on /dashboard/orders (DashboardHeader
 * decides that). Muted: quiet dark circle. Enabled: Tafel-orange circle
 * (redesign; the icon set has no filled icons). The click that enables it is also the user gesture the browser's
 * autoplay policy requires — useOrderChime plays a test chime on that same
 * click.
 */
export default function ChimeToggle({ enabled, onToggle }: ChimeToggleProps) {
  const t = useTranslations('dashboard.orders.chime');

  return (
    <button
      type="button"
      onClick={() => onToggle(!enabled)}
      title={enabled ? t('tooltip.disable') : t('tooltip.enable')}
      aria-label={enabled ? t('tooltip.disable') : t('tooltip.enable')}
      aria-pressed={enabled}
      data-testid="chime-toggle"
      className={
        'tafel-tap flex h-10 w-10 items-center justify-center rounded-full transition-colors md:h-11 md:w-11 ' +
        (enabled ? 'bg-tf-orange text-ink' : 'bg-ink-2 text-muted-on-dark hover:text-sheet')
      }
    >
      <Icon name="bell" size={20} strokeWidth={enabled ? 2.25 : 1.75} />
    </button>
  );
}
