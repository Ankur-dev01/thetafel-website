// LAUNCH-2 U3: the Starter booking limit and the trial length come from lib/pricing/subscription.ts,
// never from literals in the message files. Guards against the numbers drifting from the billing code.
import { test, expect } from '@playwright/test'
import { createTranslator } from 'next-intl'
import nl from '../../../messages/nl.json'
import en from '../../../messages/en.json'
import { STARTER_MONTHLY_BOOKING_LIMIT, TRIAL_DAYS } from '../../../lib/pricing/subscription'

type Json = { [k: string]: Json | string }
type T = (key: string, values?: Record<string, string | number>) => string
const catalogs = { nl: nl as unknown as Json, en: en as unknown as Json }

function* strings(o: Json | string, path = ''): Generator<[string, string]> {
  if (typeof o === 'string') yield [path, o]
  else for (const [k, v] of Object.entries(o)) yield* strings(v, path ? `${path}.${k}` : k)
}

// A literal limit/trial number next to words that talk about bookings or the trial.
const LIMIT_LITERAL = /\b30\b[^.]{0,40}(reserv|booking|boeking)|(reserv|booking|boeking)[^.]{0,40}\b30\b/i
const TRIAL_LITERAL = /\b(84|85)\b[^.]{0,30}(dag|day)|(dag|day)\s+(84|85)\b/i

for (const locale of ['nl', 'en'] as const) {
  test.describe(`${locale}: no hard-coded limit / trial numbers`, () => {
    test('messages talking about the Starter limit or the trial use variables', () => {
      const offenders: string[] = []
      for (const [path, text] of strings(catalogs[locale])) {
        // The slug cooldown ("once per 30 days") and lead-time buckets are unrelated 30s.
        if (path.startsWith('dashboard.insights') || path.startsWith('onboarding.rules') || path.includes('slug.')) continue
        if (LIMIT_LITERAL.test(text) || TRIAL_LITERAL.test(text)) offenders.push(`${path}: ${text}`)
      }
      expect(offenders).toEqual([])
    })

    test('the real strings render with the billing constants', () => {
      const t = createTranslator({ locale, messages: catalogs[locale] as never, namespace: 'onboarding.subscription' as never }) as unknown as T
      const chargeDay = TRIAL_DAYS + 1
      expect(t('features.reservationsLimited', { limit: STARTER_MONTHLY_BOOKING_LIMIT })).toContain(String(STARTER_MONTHLY_BOOKING_LIMIT))
      expect(t('tiers.starter.tagline', { limit: STARTER_MONTHLY_BOOKING_LIMIT })).toContain(String(STARTER_MONTHLY_BOOKING_LIMIT))
      const trial = t('trialInfo', { trialDays: TRIAL_DAYS, chargeDay, monthly: '€47' })
      expect(trial).toContain(String(TRIAL_DAYS))
      expect(trial).toContain(String(chargeDay))
      const desc = t('description', { trialDays: TRIAL_DAYS, chargeDay })
      expect(desc).toContain(String(TRIAL_DAYS))
      expect(desc).toContain(String(chargeDay))

      const home = createTranslator({ locale, messages: catalogs[locale] as never, namespace: 'home.faq' as never }) as unknown as T
      const a1 = home('a1', { limit: STARTER_MONTHLY_BOOKING_LIMIT, days: TRIAL_DAYS })
      expect(a1).toContain(String(STARTER_MONTHLY_BOOKING_LIMIT))
      expect(a1).toContain(String(TRIAL_DAYS))
    })
  })
}
