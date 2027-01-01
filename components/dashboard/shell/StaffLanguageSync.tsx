'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from '@/i18n/routing';
import { updateLocalePreference } from '@/app/actions/setLocale';
import { hasRememberedLanguage, languageFromTag } from '@/lib/language/browserLanguage';

/**
 * Per-staff language (PRD §2.1): after login, land in the staff member's own
 * language (restaurant_staff.language) when the URL locale differs. Runs ONCE
 * per browser-tab session (sessionStorage flag) so a later manual NL/EN toggle
 * is never fought.
 *
 * An account whose language was never chosen follows the browser: the detected
 * language is saved, so e-mails and notifications match the dashboard.
 */
const FLAG = 'tafel_staff_lang_synced';

export default function StaffLanguageSync({
  locale,
  staffLanguage,
  languageSettled,
}: {
  locale: 'nl' | 'en';
  staffLanguage: 'nl' | 'en';
  languageSettled: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(FLAG)) return;
      window.sessionStorage.setItem(FLAG, '1');
    } catch {
      return; // storage blocked: never redirect-loop
    }
    // The cookie covers a choice made moments ago that the session doesn't show yet.
    const followBrowser = !languageSettled && !hasRememberedLanguage() && !!navigator.language;
    const target = followBrowser ? languageFromTag(navigator.language) : staffLanguage;
    if (target !== staffLanguage) void updateLocalePreference(target, true);
    if (target !== locale) {
      router.replace(pathname, { locale: target });
    }
  }, [locale, staffLanguage, languageSettled, pathname, router]);

  return null;
}
