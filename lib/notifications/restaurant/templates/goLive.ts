import 'server-only'
import { escapeHtml } from '@/lib/consumer/email/escape'
import { wrapEmailLayout, type EmailLocale } from '@/lib/consumer/email/layout'

/**
 * Owner email: "Your restaurant is live" (template key restaurant.go_live), sent when an admin
 * approves a restaurant. nl + en. Booking link carries the READABLE slug.
 */

export type RestaurantGoLiveInput = {
  locale: EmailLocale
  restaurantName: string
  /** Absolute booking link, e.g. https://www.thetafel.nl/r/ots-eindhoven */
  bookingUrl: string
  /** Absolute dashboard URL. */
  dashboardUrl: string
  /** Absolute URL to /dashboard/settings/payments (the Mollie step). */
  paymentsUrl: string
  /** Absolute URL to /dashboard/settings/qr (the QR step). */
  qrUrl: string
  /** Trial end, already formatted for the locale, or null when there is no trial to mention. */
  trialEndsOn: string | null
}

export type RenderedEmail = { subject: string; html: string; text: string }

const COPY = {
  nl: {
    subject: 'Je restaurant staat live op The Tafel',
    preview: 'Gasten kunnen nu reserveren en bestellen',
    heading: 'Je restaurant staat live',
    intro: (name: string) => `Goed nieuws: ${name} is goedgekeurd. Gasten kunnen nu reserveren en bestellen.`,
    linkLabel: 'Jouw boekingslink',
    stepsHeading: 'Drie dingen om nu te doen',
    steps: [
      'Zet de QR-code in je raam of op de tafels. Je downloadt hem in je dashboard onder Instellingen → QR.',
      'Zet je boekingslink in je Instagram-bio en op je Google Bedrijfsprofiel.',
      'Koppel Mollie als je dat nog niet hebt gedaan, zodat gasten vooraf kunnen betalen.',
    ],
    stepLinks: ['QR-instellingen', '', 'Mollie koppelen'],
    trial: (date: string) => `Je gratis proefperiode loopt tot ${date}.`,
    cta: 'Naar je dashboard',
  },
  en: {
    subject: 'Your restaurant is live on The Tafel',
    preview: 'Guests can now book and order',
    heading: 'Your restaurant is live',
    intro: (name: string) => `Good news: ${name} has been approved. Guests can now book and order.`,
    linkLabel: 'Your booking link',
    stepsHeading: 'Three things to do now',
    steps: [
      'Put the QR code in your window or on the tables. Download it in your dashboard under Settings → QR.',
      'Add your booking link to your Instagram bio and your Google Business profile.',
      "Connect Mollie if you haven't yet, so guests can pay upfront.",
    ],
    stepLinks: ['QR settings', '', 'Connect Mollie'],
    trial: (date: string) => `Your free trial runs until ${date}.`,
    cta: 'Go to your dashboard',
  },
} as const

export function renderRestaurantGoLive(input: RestaurantGoLiveInput): RenderedEmail {
  const c = COPY[input.locale]
  const name = escapeHtml(input.restaurantName)
  const stepUrls = [input.qrUrl, '', input.paymentsUrl]

  const stepsHtml = c.steps
    .map((step, i) => {
      const link = c.stepLinks[i] && stepUrls[i]
        ? ` <a href="${escapeHtml(stepUrls[i])}" style="color:#b86f00;text-decoration:underline;">${escapeHtml(c.stepLinks[i])}</a>`
        : ''
      return `<li style="margin:0 0 8px;">${escapeHtml(step)}${link}</li>`
    })
    .join('\n')

  const bodyHtml = [
    `<h2 style="margin:0 0 12px;font-size:21px;color:#0f0d08;">${escapeHtml(c.heading)}</h2>`,
    `<p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#0f0d08;">${escapeHtml(c.intro(input.restaurantName))}</p>`,
    '<div style="margin:0 0 24px;padding:14px 16px;background:#faf6ee;border:1px solid #f0e8d8;">',
    `  <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#9c8b6a;">${escapeHtml(c.linkLabel)}</div>`,
    `  <a href="${escapeHtml(input.bookingUrl)}" style="display:block;margin-top:4px;font-size:15px;font-weight:600;color:#0f0d08;word-break:break-all;">${escapeHtml(input.bookingUrl)}</a>`,
    '</div>',
    `<h3 style="margin:0 0 10px;font-size:14px;letter-spacing:0.04em;color:#0f0d08;">${escapeHtml(c.stepsHeading)}</h3>`,
    `<ol style="margin:0 0 20px;padding-left:20px;font-size:14px;line-height:1.5;color:#0f0d08;">`,
    stepsHtml,
    '</ol>',
    input.trialEndsOn ? `<p style="margin:0 0 24px;font-size:13px;line-height:1.5;color:#5f5846;">${escapeHtml(c.trial(input.trialEndsOn))}</p>` : '',
    '<div style="margin-top:8px;text-align:center;">',
    `  <a href="${escapeHtml(input.dashboardUrl)}" style="display:inline-block;padding:14px 28px;background:#d4820a;color:#fdfaf5;font-size:14px;font-weight:600;letter-spacing:0.02em;text-decoration:none;border-radius:999px;">${escapeHtml(c.cta)}</a>`,
    '</div>',
  ].join('\n')

  const html = wrapEmailLayout({ bodyHtml, preheader: c.preview, restaurantName: name, locale: input.locale })

  const text = [
    c.heading,
    '',
    c.intro(input.restaurantName),
    '',
    `${c.linkLabel}: ${input.bookingUrl}`,
    '',
    `${c.stepsHeading}:`,
    ...c.steps.map((step, i) => `${i + 1}. ${step}${c.stepLinks[i] && stepUrls[i] ? ` ${stepUrls[i]}` : ''}`),
    '',
    ...(input.trialEndsOn ? [c.trial(input.trialEndsOn), ''] : []),
    `${c.cta}: ${input.dashboardUrl}`,
  ].join('\n')

  return { subject: c.subject, html, text }
}
