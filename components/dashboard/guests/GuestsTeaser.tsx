import { getTranslations } from 'next-intl/server';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import Icon from '@/components/dashboard/kit/Icon';
import { Link } from '@/i18n/routing';

/**
 * Starter teaser for Guests (PRD §4.5, Plus feature). The list behind the blur
 * is a fixed, obviously illustrative placeholder — "Voorbeeldgast 1…" with
 * made-up counts — never real guest data or names.
 */

const PLACEHOLDER_ROWS = [
  { visits: 12, when: '—' },
  { visits: 7, when: '—' },
  { visits: 5, when: '—' },
  { visits: 3, when: '—' },
  { visits: 2, when: '—' },
  { visits: 1, when: '—' },
];

export default async function GuestsTeaser({ locale, isOwner }: { locale: 'nl' | 'en'; isOwner: boolean }) {
  const t = await getTranslations({ locale, namespace: 'dashboard.guests.teaser' });
  const features = ['search', 'history', 'spend', 'notes', 'export', 'vip'] as const;

  return (
    <div className="relative mt-4" data-testid="guests-teaser">
      <div aria-hidden="true" className="pointer-events-none select-none blur-[6px] opacity-70">
        <ul className="flex flex-col gap-2">
          {PLACEHOLDER_ROWS.map((r, i) => (
            <li key={i} className="bg-paper rounded-row px-4 py-3 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-hairline" />
                <span className="text-[15px] text-ink font-semibold">
                  {t('sampleName', { n: i + 1 })}
                </span>
              </span>
              <span className="text-[13px] text-muted">{r.visits}× · {r.when}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="absolute inset-0 flex items-start justify-center pt-6 px-2">
        <div className="w-full max-w-[440px] rounded-block bg-ink p-7 text-sheet ">
          <p className="text-[13px] font-semibold text-tf-orange">
            {t('badge')}
          </p>
          <h2 className="mt-1 text-[30px] md:text-[34px] text-sheet tf-display">
            {t('title')}
          </h2>
          <p className="mt-1 text-[14px] text-muted-on-dark font-normal">
            {t('body')}
          </p>
          <ul className="mt-4 flex flex-col gap-1.5 text-[14px] text-sheet font-normal">
            {features.map((f) => (
              <li key={f} className="flex gap-2">
                <span aria-hidden="true" className="mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-tf-orange text-ink"><Icon name="check" size={13} strokeWidth={2.2} /></span>
                {t(`features.${f}`)}
              </li>
            ))}
          </ul>
          {isOwner ? (
            <Link
              href="/dashboard/settings/billing"
              data-testid="guests-upgrade"
              className={buttonClasses({ variant: 'accent', className: 'mt-6' })}
            >
              {t('cta')}
            </Link>
          ) : (
            <p className="mt-5 text-[13px] text-muted-on-dark font-normal">
              {t('askOwner')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
