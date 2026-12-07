'use client';

import { useTranslations } from 'next-intl';
import Illustration from '@/components/dashboard/kit/Illustration';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import Icon from '@/components/dashboard/kit/Icon';

/**
 * Rendered by the Vandaag page when getTodayPayload throws server-side.
 * The dashboard shell (header/sidebar/tab bar) stays mounted around this —
 * only the page content is replaced.
 */
export default function TodayErrorState() {
  const t = useTranslations('dashboard.today.error');

  return (
    <div className="mt-4 flex flex-col items-center rounded-block bg-paper px-6 py-12 text-center">
      <Illustration name="unplugged" width={200} />
      <h1 className="tf-display mt-6 text-[36px] md:text-[44px]">{t('title')}</h1>
      <p className="mt-3 max-w-[400px] text-[15px] leading-relaxed text-muted">{t('body')}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={buttonClasses({ variant: 'primary', className: 'mt-6' })}
      >
        <Icon name="arrow" size={18} />
        {t('action')}
      </button>
    </div>
  );
}
