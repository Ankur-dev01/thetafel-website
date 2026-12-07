import { Link } from '@/i18n/routing';
import Icon from '@/components/dashboard/kit/Icon';

/**
 * StatTile: chunky colour block with a condensed display number.
 * Tones carry no status meaning; they only give a row of tiles rhythm.
 */

export type StatTileTone = 'orange' | 'ink' | 'paper' | 'peach';

type StatTileProps = {
  label: string;
  value: React.ReactNode;
  delta?: { text: string; tone: 'positive' | 'negative' | 'neutral' };
  href?: string;
  tone?: StatTileTone;
};

const TONE: Record<StatTileTone, { box: string; label: string; meta: string; arrow: string }> = {
  orange: {
    box: 'bg-tf-orange text-ink',
    label: 'text-ink/75',
    meta: 'bg-ink/10 text-ink',
    arrow: 'bg-ink text-tf-orange',
  },
  ink: {
    box: 'bg-ink text-sheet',
    label: 'text-muted-on-dark',
    meta: 'bg-sheet/10 text-sheet',
    arrow: 'bg-tf-orange text-ink',
  },
  paper: {
    box: 'bg-paper text-ink',
    label: 'text-muted',
    meta: 'bg-ink/[0.06] text-ink',
    arrow: 'bg-ink text-sheet',
  },
  peach: {
    box: 'bg-peach text-ink',
    label: 'text-ink/70',
    meta: 'bg-ink/10 text-ink',
    arrow: 'bg-ink text-peach',
  },
};

const DELTA_TEXT: Record<'positive' | 'negative' | 'neutral', string> = {
  positive: 'text-sage-ink',
  negative: 'text-danger',
  neutral: '',
};

export default function StatTile({ label, value, delta, href, tone = 'paper' }: StatTileProps) {
  const c = TONE[tone];
  const body = (
    <div
      className={`relative flex h-full min-h-[148px] flex-col rounded-block p-4 md:min-h-[176px] md:p-5 ${c.box}`}
    >
      <div className={`pr-11 text-[14px] font-medium leading-snug ${c.label}`}>{label}</div>
      <div className="tf-display mt-auto pt-3 text-[56px] md:text-[76px]">{value}</div>
      {delta && (
        <div className="mt-2">
          <span
            className={`tf-num inline-flex h-7 items-center rounded-full px-3 text-[12px] ${c.meta} ${DELTA_TEXT[delta.tone]}`}
          >
            {delta.text}
          </span>
        </div>
      )}
      {href && (
        <span
          aria-hidden
          className={`absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full transition-transform group-hover:-rotate-45 md:right-4 md:top-4 ${c.arrow}`}
        >
          <Icon name="arrow" size={18} />
        </span>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="tafel-tap group block h-full rounded-block">
        {body}
      </Link>
    );
  }
  return body;
}
