/* eslint-disable import/no-named-as-default-member -- i18next's documented
   pattern is to call methods on the default export (i18n.use, i18n.init,
   i18n.changeLanguage). Named imports are available but unidiomatic. */
// i18n runtime. Dutch is the default; English is the only other language.
//
// Language order:
//   1. a language picked on this phone that the account doesn't have yet
//      (on the sign-in screen, or while offline).
//   2. me.user.language (if set) — resolved asynchronously via setLanguageFromMe.
//   3. the language last used on this phone (AsyncStorage).
//   4. 'nl'.
//
// The device language is NOT used: Dutch is the default everywhere and
// English is always a choice the person makes (sign-in screen or
// Settings → Language), never the default. Before, a phone set to English started the app in English.
// All times render in Europe/Amsterdam.

import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n, { type i18n as I18nType } from 'i18next';
import { useSyncExternalStore } from 'react';
import { initReactI18next, useTranslation } from 'react-i18next';

import en from './en.json';
import nl from './nl.json';

export type AppLocale = 'nl' | 'en';
const SUPPORTED: readonly AppLocale[] = ['nl', 'en'] as const;
const DEFAULT_LOCALE: AppLocale = 'nl';
const STORAGE_KEY = 'tafel.locale.v1';
const PENDING_KEY = 'tafel.locale.pending.v1';
export const TIMEZONE = 'Europe/Amsterdam';

export function pickInitialLocale(): AppLocale {
  return DEFAULT_LOCALE;
}

let initialised = false;

export function initI18n(): I18nType {
  if (initialised) return i18n;
  initialised = true;

  const initialLocale = pickInitialLocale();

  i18n
    .use(initReactI18next)
    .init({
      resources: {
        nl: { translation: nl },
        en: { translation: en },
      },
      lng: initialLocale,
      fallbackLng: DEFAULT_LOCALE,
      supportedLngs: SUPPORTED as unknown as string[],
      // React already escapes.
      interpolation: { escapeValue: false },
      returnNull: false,
    });

  // Load a persisted override if present (user chose a language earlier).
  // Done asynchronously; the UI starts in Dutch and flips if a saved
  // preference comes back different.
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (raw === 'nl' || raw === 'en') {
        if (i18n.language !== raw) i18n.changeLanguage(raw);
      }
    })
    .catch(() => {
      // Storage failure is not fatal; Dutch stands.
    });

  return i18n;
}

/** Show and remember `next` on this phone. */
async function applyLocale(next: AppLocale): Promise<void> {
  if (i18n.language !== next) await i18n.changeLanguage(next);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Non-fatal: next cold start re-derives.
  }
}

/** A choice the account doesn't have yet: made while signed out, or offline. */
async function pendingLocale(): Promise<AppLocale | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    return raw === 'nl' || raw === 'en' ? raw : null;
  } catch {
    return null;
  }
}

/** Save the choice to the account, so e-mails and push messages follow it and
 *  other devices do too. Best effort: on failure it stays pending and the next
 *  `setLanguageFromMe` tries again. */
async function syncLocaleToAccount(next: AppLocale): Promise<void> {
  // Dynamic require so this module doesn't pull the authenticated api client
  // into app boot (circular-import guard).
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { apiRequest } = require('@/api/client') as typeof import('@/api/client');
    await apiRequest('/api/dashboard/account/language', {
      method: 'POST',
      body: { locale: next },
    });
    // Unless another language was picked meanwhile.
    if ((await pendingLocale()) === next) await AsyncStorage.removeItem(PENDING_KEY);
  } catch {
    // Non-fatal; the choice on this phone still applies.
  }
}

/** The person picked a language. Applies at once on this phone. Signed in, it
 *  is also saved to the account; on the sign-in screen that waits until they
 *  have signed in (`signedIn: false`). */
export async function setLocale(next: AppLocale, { signedIn = true } = {}): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_KEY, next);
  } catch {
    // Non-fatal: the account then keeps its own language.
  }
  await applyLocale(next);
  if (signedIn) await syncLocaleToAccount(next);
}

/** Called each time /me resolves. The account language applies, unless the
 *  person picked one the account doesn't have yet: that pick wins. */
export async function setLanguageFromMe(serverLocale: string | null | undefined): Promise<void> {
  const pending = await pendingLocale();
  if (pending) {
    await applyLocale(pending);
    if (pending === serverLocale) await AsyncStorage.removeItem(PENDING_KEY).catch(() => {});
    else await syncLocaleToAccount(pending);
    return;
  }
  if (serverLocale === 'nl' || serverLocale === 'en') await applyLocale(serverLocale);
}

export function getLocale(): AppLocale {
  const lng = (i18n.language ?? DEFAULT_LOCALE).slice(0, 2);
  return lng === 'en' ? 'en' : 'nl';
}

/** The current language, for components that show which one is selected. A
 *  plain getLocale() during render is memoised by the React Compiler. */
export function useLocale(): AppLocale {
  return useSyncExternalStore(subscribeToLocale, getLocale, getLocale);
}

function subscribeToLocale(onChange: () => void): () => void {
  i18n.on('languageChanged', onChange);
  return () => i18n.off('languageChanged', onChange);
}

// ─── Formatting ─────────────────────────────────────────────────────────────
// All times render in Europe/Amsterdam. Money follows the active locale:
// Dutch uses "€ 15,00" (space + comma); English uses "€15.00".

/** "di 6 okt" / "Tue 6 Oct" — short weekday + day + short month. */
export function formatDate(date: Date | string, locale: AppLocale = getLocale()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const tag = locale === 'nl' ? 'nl-NL' : 'en-GB';
  return new Intl.DateTimeFormat(tag, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: TIMEZONE,
  }).format(d);
}

/** 24-hour "HH:mm" in Europe/Amsterdam. */
export function formatTime(date: Date | string, locale: AppLocale = getLocale()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const tag = locale === 'nl' ? 'nl-NL' : 'en-GB';
  return new Intl.DateTimeFormat(tag, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TIMEZONE,
  }).format(d);
}

/** EUR amount from cents. nl: "€ 15,00"; en: "€15.00". */
export function formatMoneyCents(amountCents: number, locale: AppLocale = getLocale()): string {
  const amount = amountCents / 100;
  if (locale === 'nl') {
    // Intl's nl-NL EUR output is "€ 15,00" (narrow nbsp between symbol and
    // amount). We normalise to a regular space for consistent rendering.
    const raw = new Intl.NumberFormat('nl-NL', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return raw.replace(/\s+/g, ' ');
  }
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Convenience hook: `const { t, i18n } = useT()`. */
export { useTranslation as useT };
export default i18n;
