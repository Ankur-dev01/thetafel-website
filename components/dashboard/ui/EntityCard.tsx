import { Link } from '@/i18n/routing';
import { buttonClasses } from '@/components/dashboard/kit/Button';

/**
 * EntityCard — the base card for a booking or order row (redesign): white
 * rounded card. When href is set the whole card is a tap target; action
 * buttons render in their own row.
 */

type EntityCardAction = {
  key: string;
  label: string;
  onClick?: () => void;
  tone?: 'primary' | 'secondary' | 'danger';
};

type EntityCardProps = {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  meta?: string;
  status?: React.ReactNode;
  actions?: EntityCardAction[];
  href?: string;
};

const ACTION_VARIANT = {
  primary: 'primary',
  secondary: 'outline',
  danger: 'danger',
} as const;

export default function EntityCard({
  title,
  subtitle,
  meta,
  status,
  actions,
  href,
}: EntityCardProps) {
  const inner = (
    <div className="rounded-row bg-paper p-4 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-semibold leading-snug text-ink">{title}</div>
          {subtitle && <div className="mt-0.5 text-[14px] leading-snug text-muted">{subtitle}</div>}
        </div>
        <div className="flex flex-shrink-0 flex-col items-end gap-1.5">
          {meta && <span className="tf-num text-[12px] text-muted">{meta}</span>}
          {status}
        </div>
      </div>
      {actions && actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map((action) => (
            <button
              key={action.key}
              type="button"
              onClick={action.onClick}
              className={buttonClasses({ variant: ACTION_VARIANT[action.tone ?? 'secondary'], size: 'sm' })}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="tafel-tap block rounded-row focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tf-orange">
        {inner}
      </Link>
    );
  }
  return inner;
}
