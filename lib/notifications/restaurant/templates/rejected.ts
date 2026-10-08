import 'server-only'
import { escapeHtml } from '@/lib/consumer/email/escape'
import { wrapEmailLayout, type EmailLocale } from '@/lib/consumer/email/layout'

/**
 * Owner email: "we need a few changes" (template key restaurant.rejected), sent when an admin sends a
 * restaurant back from review to onboarding. Carries the admin's reason (escaped). nl + en.
 */

export type RestaurantRejectedInput = {
  locale: EmailLocale
  restaurantName: string
  /** What the admin wrote (max 500 characters). Shown as plain text. */
  reason: string
  /** Absolute URL where the owner continues (the onboarding flow). */
  continueUrl: string
}

export type RenderedEmail = { subject: string; html: string; text: string }

const COPY = {
  nl: {
    subject: 'We hebben nog wat aanpassingen nodig voor je restaurant',
    preview: 'Pas een paar dingen aan en dien opnieuw in',
    heading: 'We hebben nog een paar aanpassingen nodig',
    intro: (name: string) =>
      `We hebben de aanvraag van ${name} bekeken. Voordat we je restaurant live kunnen zetten, moet er nog iets aangepast worden:`,
    reasonLabel: 'Wat we nodig hebben',
    outro: 'Pas dit aan in je gegevens en dien je aanvraag opnieuw in. Vragen? Beantwoord deze e-mail, dan helpen we je verder.',
    cta: 'Gegevens aanpassen',
  },
  en: {
    subject: 'We need a few changes for your restaurant',
    preview: 'Update a few things and submit again',
    heading: 'We need a few changes',
    intro: (name: string) =>
      `We reviewed the application for ${name}. Before we can put your restaurant live, something needs to change:`,
    reasonLabel: 'What we need',
    outro: 'Update this in your details and submit your application again. Questions? Reply to this email and we will help.',
    cta: 'Update your details',
  },
} as const

export function renderRestaurantRejected(input: RestaurantRejectedInput): RenderedEmail {
  const c = COPY[input.locale]
  const reasonHtml = escapeHtml(input.reason).replace(/\r?\n/g, '<br />')

  const bodyHtml = [
    `<h2 style="margin:0 0 12px;font-size:21px;color:#0f0d08;">${escapeHtml(c.heading)}</h2>`,
    `<p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#0f0d08;">${escapeHtml(c.intro(input.restaurantName))}</p>`,
    '<div style="margin:0 0 20px;padding:14px 16px;background:#faf6ee;border-left:3px solid #d4820a;">',
    `  <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#9c8b6a;">${escapeHtml(c.reasonLabel)}</div>`,
    `  <p style="margin:6px 0 0;font-size:14px;line-height:1.5;color:#0f0d08;">${reasonHtml}</p>`,
    '</div>',
    `<p style="margin:0 0 24px;font-size:14px;line-height:1.5;color:#0f0d08;">${escapeHtml(c.outro)}</p>`,
    '<div style="margin-top:8px;text-align:center;">',
    `  <a href="${escapeHtml(input.continueUrl)}" style="display:inline-block;padding:14px 28px;background:#d4820a;color:#fdfaf5;font-size:14px;font-weight:600;letter-spacing:0.02em;text-decoration:none;border-radius:999px;">${escapeHtml(c.cta)}</a>`,
    '</div>',
  ].join('\n')

  const html = wrapEmailLayout({
    bodyHtml,
    preheader: c.preview,
    restaurantName: escapeHtml(input.restaurantName),
    locale: input.locale,
  })

  const text = [
    c.heading,
    '',
    c.intro(input.restaurantName),
    '',
    `${c.reasonLabel}:`,
    input.reason,
    '',
    c.outro,
    '',
    `${c.cta}: ${input.continueUrl}`,
  ].join('\n')

  return { subject: c.subject, html, text }
}
