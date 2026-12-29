// Sentry for the mobile app: crashes, uncaught errors and 10% performance traces.
//
// - Reports only from installed builds (preview + store). Never from `expo start` or the web preview.
// - The DSN is a public, write-only address that ships inside every copy of the app, so it lives in
//   code. That way over-the-air updates carry it too: they do not read the `env` blocks in eas.json.
// - No personal data: sendDefaultPii is off (no IP address or user), breadcrumbs are off (they can hold
//   typed text and URLs), no screenshots, no view hierarchy, no session replay, no logs. What is left
//   goes through scrubEvent. Unlike the website (SDK v11), this SDK sends traces as transactions, so
//   `beforeSendTransaction` is the hook that covers them.
// - Crashes in native code are sent by the native SDK without passing through JavaScript. They hold
//   device details and native stack traces only, under the same "off" switches.
// - Readable stack traces need SENTRY_AUTH_TOKEN in the EAS "production" environment
//   (docs/RUNBOOK_MONITORING.md at the repo root).
import * as Sentry from '@sentry/react-native';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { isExpectedError, scrubEvent } from './scrub';

const DSN = 'https://03f2b1642417026586d8c0eb56f6cd09@o4512216895848448.ingest.de.sentry.io/4512684084166737';

/** Names each trace after the screen (e.g. `orders/[id]`), never after a real order or guest id. */
export const navigationIntegration = Sentry.reactNavigationIntegration();

export function initSentry(): void {
  if (__DEV__ || Platform.OS === 'web') return;
  Sentry.init({
    dsn: DSN,
    environment: Updates.channel || 'production',
    tracesSampleRate: 0.1,
    // Send trace headers to our own API only, not to Supabase or Expo.
    tracePropagationTargets: [/^https:\/\/(www\.)?thetafel\.nl\//],
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    integrations: [navigationIntegration],
    beforeSend: (event, hint) => (isExpectedError(hint.originalException) ? null : scrubEvent(event)),
    beforeSendTransaction: (event) => scrubEvent(event),
  });
}
