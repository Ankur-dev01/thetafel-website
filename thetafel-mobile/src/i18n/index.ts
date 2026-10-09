/* eslint-disable import/no-named-as-default-member -- i18next's documented
   pattern is to call methods on the default export (i18n.use, i18n.init,
   i18n.changeLanguage). Named imports are available but unidiomatic. */
// i18n runtime. Dutch is the default; English is the only other language.
//
// Language order per contract:
//   1. me.user.language (if set) — resolved asynchronously via setLanguageFromMe.
//   2. device language if it is 'en' (any locale whose primary tag is 'en').
//   3. 'nl'.
//
// The device locale is also consulted for date/time/money formatting; all
// times render in Europe/Amsterdam.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import i18n, { type i18n as I18nType } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import en from './en.json';
import nl from './nl.json';

export type AppLocale = 'nl' | 'en';
const SUPPORTED: readonly AppLocale[] = ['nl', 'en'] as const;
const DEFAULT_LOCALE: AppLocale = 'nl';
const STORAGE_KEY = 'tafel.locale.v1';
export const TIMEZONE = 'Europe/Amsterdam';

export function pickInitialLocale(): AppLocale {
  // Device language — use expo-localization's primary locale (BCP47).
  const device = Localization.getLocales()[0]?.languageCode;
  if (device === 'en') return 'en';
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
  // Done asynchronously; the UI starts in the device-derived language and
  // flips if a saved preference comes back different.
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (raw === 'nl' || raw === 'en') {
        if (i18n.language !== raw) i18n.changeLanguage(raw);
      }
    })
    .catch(() => {
      // Storage failure is not fatal; the device default stands.
    });

  return i18n;
}

/** Persist a user-chosen locale and switch i18n to it. Also calls
 *  `POST /api/dashboard/account/language` so the preference follows the
 *  user across devices. The server call is best-effort — a failure
 *  (offline, rate limit, 401) does NOT block the local switch. */
export async function setLocale(next: AppLocale): Promise<void> {
  if (i18n.language !== next) await i18n.changeLanguage(next);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Non-fatal: next cold start re-derives.
  }
  // Fire-and-forget server sync. Dynamic require so this module doesn't
  // pull the authenticated api client into app boot (circular-import guard).
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { apiRequest } = require('@/api/client') as typeof import('@/api/client');
    await apiRequest('/api/dashboard/account/language', {
      method: 'POST',
      body: { locale: next },
    });
  } catch {
    // Non-fatal; the device setting still applies.
  }
}

/** Apply the server-side preference `me.user.language` once /me resolves.
 *  TODO(P0-2): wire this to the useMe() store so it fires automatically. */
export async function setLanguageFromMe(serverLocale: string | null | undefined): Promise<void> {
  if (!serverLocale) return;
  if (serverLocale !== 'nl' && serverLocale !== 'en') return;
  await setLocale(serverLocale);
}

export function getLocale(): AppLocale {
  const lng = (i18n.language ?? DEFAULT_LOCALE).slice(0, 2);
  return lng === 'en' ? 'en' : 'nl';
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
