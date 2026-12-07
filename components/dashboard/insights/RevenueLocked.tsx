import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { BarSeries } from './Charts';

/** Plus sees revenue as a locked teaser. The blurred chart is badged "Voorbeeld / Example" and uses fixed illustrative values. */
const SAMPLE = [320, 410, 280, 520, 690, 840, 610, 350, 450, 300, 560, 720].map((v, i) => ({ label: String(i + 1), value: v }));

export default async function RevenueLocked({ locale, isOwner }: { locale: 'nl' | 'en'; isOwner: boolean }) {
  const t = await getTranslations({ locale, namespace: 'dashboard.insights.revenue' });
  return (
    <section className="relative mt-4" data-testid="revenue-locked">
      <div aria-hidden="true" className="pointer-events-none select-none blur-[5px] opacity-80 bg-paper rounded-block p-5 md:p-6">
        <div className="mb-2 inline-block rounded-full bg-ochre/40 px-3 py-1 text-[13px] font-semibold text-tf-orange">
          {t('locked.sample')}
        </div>
        <BarSeries data={SAMPLE} names={[t('locked.sample')]} height={200} />
      </div>
      <div className="absolute inset-0 flex items-center justify-center px-2">
        <div className="w-full max-w-[420px] rounded-block bg-ink p-7 text-sheet ">
          <p className="text-[13px] font-semibold text-tf-orange">{t('locked.badge')}</p>
          <h2 className="mt-1 text-[30px] md:text-[34px] text-sheet tf-display">{t('locked.title')}</h2>
          <p className="mt-1 text-[13px] text-muted font-normal">{t('locked.body')}</p>
          {isOwner ? (
            <Link href="/dashboard/settings/billing" data-testid="revenue-upgrade" className="tafel-tap mt-4 inline-block px-5 py-2.5 rounded-full text-[14px] bg-tf-orange text-ink font-semibold">
              {t('locked.cta')}
            </Link>
          ) : (
            <p className="mt-4 text-[13px] text-muted font-normal">{t('locked.askOwner')}</p>
          )}
        </div>
      </div>
    </section>
  );
}
