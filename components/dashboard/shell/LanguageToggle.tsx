'use client';

import { useState, useEffect, useTransition } from 'react';
import { usePathname, useRouter } from '@/i18n/routing';
import { updateLocalePreference } from '@/app/actions/setLocale';
import { rememberLanguage } from '@/lib/language/browserLanguage';

/**
 * Dashboard language toggle — same instant-optimistic behaviour as the
 * onboarding LanguageToggle, restyled as a pill toggle on the dark header (redesign).
 */

type LanguageToggleProps = {
  locale: 'nl' | 'en';
};

export default function LanguageToggle({ locale }: LanguageToggleProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [optimisticLocale, setOptimisticLocale] = useState<'nl' | 'en'>(locale);

  useEffect(() => {
    setOptimisticLocale(locale);
  }, [locale]);

  const switchTo = (target: 'nl' | 'en') => {
    if (target === optimisticLocale) return;
    setOptimisticLocale(target);
    rememberLanguage(target);
    void updateLocalePreference(target);
    startTransition(() => {
      router.replace(pathname, { locale: target });
    });
  };

  return (
    <div role="group" aria-label="Language" className="flex h-10 items-center gap-0.5 rounded-full bg-ink-2 p-1 md:h-11">
      {(['nl', 'en'] as const).map((option) => {
        const isActive = option === optimisticLocale;
        return (
          <button
            key={option}
            type="button"
            onClick={() => switchTo(option)}
            disabled={isPending && option !== optimisticLocale}
            className={
              'tafel-tap tf-num h-full rounded-full px-3 text-[13px] uppercase transition-colors ' +
              (isActive ? 'bg-sheet text-ink' : 'text-muted-on-dark hover:text-sheet')
            }
            aria-label={option === 'nl' ? 'Switch to Dutch' : 'Switch to English'}
            aria-pressed={isActive}
          >
            {option.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
