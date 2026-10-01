import 'server-only'
import { escapeHtml, firstNameOf } from '../escape'
import { wrapEmailLayout, type EmailLocale } from '../layout'

/**
 * Sent to the guest when the restaurant marks a booking with a paid deposit as
 * a no-show (templateKey `booking.no_show_deposit_kept`). Polite, states the
 * amount that was kept per the restaurant's policy. Reply-To is the restaurant.
 */

export type BookingNoShowDepositKeptInput = {
  locale: EmailLocale
  guestFullName: string
  restaurantName: string
  bookingRef: string
  slotTime: Date | string
  partySize: number
  amountCents: number
  currency: string
}

export type RenderedEmail = {
  subject: string
  html: string
  text: string
}

const COPY = {
  nl: {
    subject: (r: string) => `Je reservering bij ${r}: aanbetaling ingehouden`,
    greeting: (n: string) => `Hi ${n},`,
    intro: 'We hebben je gemist bij je reservering. Hieronder de details:',
    refLabel: 'Referentie',
    whenLabel: 'Datum en tijd',
    partyLabel: 'Aantal personen',
    keptHeading: 'Aanbetaling',
    keptLine: (a: string, r: string) =>
      `Volgens het beleid van ${r} blijft je aanbetaling van ${a} bij het restaurant als je niet komt opdagen. Er volgt geen terugbetaling.`,
    questions: 'Denk je dat dit niet klopt? Beantwoord deze e-mail om contact op te nemen met het restaurant.',
    closing: 'Hopelijk zien we je een andere keer.',
    preview: (ref: string) => `Reservering ${ref}: aanbetaling ingehouden`,
  },
  en: {
    subject: (r: string) => `Your booking at ${r}: deposit kept`,
    greeting: (n: string) => `Hi ${n},`,
    intro: 'We missed you at your reservation. Here are the details:',
    refLabel: 'Reference',
    whenLabel: 'Date and time',
    partyLabel: 'Party size',
    keptHeading: 'Deposit',
    keptLine: (a: string, r: string) =>
      `Under ${r}'s policy, your deposit of ${a} stays with the restaurant when you don't show up. It won't be refunded.`,
    questions: "Think this isn't right? Reply to this email to contact the restaurant.",
    closing: 'We hope to see you another time.',
    preview: (ref: string) => `Booking ${ref}: deposit kept`,
  },
} as const

function formatSlot(slot: Date | string, locale: EmailLocale): string {
  const d = typeof slot === 'string' ? new Date(slot) : slot
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    timeZone: 'Europe/Amsterdam',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

function formatMoney(cents: number, currency: string, locale: EmailLocale): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    style: 'currency',
    currency: currency || 'EUR',
    minimumFractionDigits: 2,
  }).format(cents / 100)
}

export function renderBookingNoShowDepositKept(input: BookingNoShowDepositKeptInput): RenderedEmail {
  const c = COPY[input.locale]
  const firstName = firstNameOf(input.guestFullName, input.locale === 'en' ? 'there' : 'daar')
  const amount = formatMoney(input.amountCents, input.currency, input.locale)
  const slotStr = formatSlot(input.slotTime, input.locale)
  const keptLine = c.keptLine(amount, input.restaurantName)

  const rows: Array<[string, string]> = [
    [c.refLabel, input.bookingRef],
    [c.whenLabel, slotStr],
    [c.partyLabel, String(input.partySize)],
  ]

  const bodyHtml = [
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#0f0d08;">${escapeHtml(c.greeting(firstName))}</p>`,
    `<p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#0f0d08;">${escapeHtml(c.intro)}</p>`,
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8f2e6;padding:18px 20px;margin:0 0 22px;">',
    rows
      .map(
        ([k, v]) =>
          `<tr><td style="padding:6px 0;font-size:13px;color:#9c8b6a;width:140px;">${escapeHtml(k)}</td><td style="padding:6px 0;font-size:14px;color:#0f0d08;font-weight:500;">${escapeHtml(v)}</td></tr>`,
      )
      .join(''),
    '</table>',
    `<h3 style="font-size:18px;color:#0f0d08;margin:28px 0 8px;">${escapeHtml(c.keptHeading)}</h3>`,
    `<p style="font-size:15px;color:#0f0d08;line-height:1.5;margin:0 0 20px;">${escapeHtml(keptLine)}</p>`,
    `<p style="font-size:14px;color:#6f6353;line-height:1.5;margin:0 0 16px;">${escapeHtml(c.questions)}</p>`,
    `<p style="font-size:15px;color:#0f0d08;line-height:1.5;margin:0;">${escapeHtml(c.closing)}</p>`,
  ].join('\n')

  const html = wrapEmailLayout({
    bodyHtml,
    preheader: c.preview(input.bookingRef),
    restaurantName: escapeHtml(input.restaurantName),
    locale: input.locale,
  })

  const text = [
    c.greeting(firstName),
    '',
    c.intro,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    c.keptHeading,
    keptLine,
    '',
    c.questions,
    '',
    c.closing,
  ].join('\n')

  return { subject: c.subject(input.restaurantName), html, text }
}
