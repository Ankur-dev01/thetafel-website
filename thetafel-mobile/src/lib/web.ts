// Links from the app to pages on the Tafel website, opened in the in-app
// browser. The website uses next-intl with `localePrefix: 'as-needed'`:
// Dutch (default) has no prefix, English lives under `/en`.

import * as WebBrowser from 'expo-web-browser';

export const WEBSITE_ORIGIN = 'https://www.thetafel.nl';

export const WEB_PATHS = {
  account: '/dashboard/settings/account',
  accountDelete: '/dashboard/settings/account/delete',
  staff: '/dashboard/settings/staff',
  business: '/dashboard/settings/business',
  billing: '/dashboard/settings/billing',
  privacy: '/dashboard/settings/privacy',
  branding: '/dashboard/settings/branding',
  privacyPolicy: '/privacybeleid',
  terms: '/algemene-voorwaarden',
} as const;

/** Absolute website URL for `path` in the app's current language. */
export function websiteUrl(path: string, language: string | undefined): string {
  const prefix = language?.startsWith('en') ? '/en' : '';
  return `${WEBSITE_ORIGIN}${prefix}${path}`;
}

/** Open a website page in the in-app browser, matching the app language. */
export function openWebsite(path: string, language: string | undefined): void {
  WebBrowser.openBrowserAsync(websiteUrl(path, language)).catch(() => {});
}
