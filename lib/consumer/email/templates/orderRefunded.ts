import 'server-only'
import { escapeHtml, firstNameOf } from '../escape'
import { wrapEmailLayout, type EmailLocale } from '../layout'

/**
 * "Your payment has been refunded" email (templateKey `order.refunded`).
 * Sent after the restaurant refunds a paid takeaway order from the dashboard.
 * Transactional — there is deliberately no restaurant toggle for it.
 */

export type OrderRefundedInput = {
  locale: EmailLocale
  guestFullName: string
  restaurantName: string
  orderRef: string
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
    subject: (r: string) => `Je betaling is teruggestort — ${r}`,
    greeting: (n: string) => `Hi ${n},`,
    intro: (a: string, ref: string) =>
      `Je betaling van ${a} voor bestelling ${ref} is teruggestort.`,
    timing: 'De terugbetaling duurt 1–3 werkdagen via Mollie en komt terug op de betaalmethode waarmee je hebt betaald.',
    questions: 'Vragen? Beantwoord deze e-mail om contact op te nemen met het restaurant.',
    refLabel: 'Bestelcode',
    amountLabel: 'Teruggestort',
    preheader: 'Je betaling is teruggestort.',
  },
  en: {
    subject: (r: string) => `Your payment has been refunded — ${r}`,
    greeting: (n: string) => `Hi ${n},`,
    intro: (a: string, ref: string) =>
      `Your payment of ${a} for order ${ref} has been refunded.`,
    timing: 'Refunds take 1–3 business days via Mollie and go back to the payment method you paid with.',
    questions: 'Questions? Reply to this email to reach the restaurant.',
    refLabel: 'Order code',
    amountLabel: 'Refunded',
    preheader: 'Your payment has been refunded.',
  },
} as const

function formatMoney(cents: number, currency: string, locale: EmailLocale): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    style: 'currency',
    currency: currency || 'EUR',
    minimumFractionDigits: 2,
  }).format(cents / 100)
}

export function renderOrderRefunded(input: OrderRefundedInput): RenderedEmail {
  const c = COPY[input.locale]
  const firstName = firstNameOf(input.guestFullName, input.locale === 'en' ? 'there' : 'daar')
  const amount = formatMoney(input.amountCents, input.currency, input.locale)
  const intro = c.intro(amount, input.orderRef)

  const bodyHtml = [
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#0f0d08;">${escapeHtml(c.greeting(firstName))}</p>`,
    `<p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#0f0d08;">${escapeHtml(intro)}</p>`,
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8f2e6;padding:18px 20px;margin:0 0 22px;">',
    `<tr><td style="padding:6px 0;font-size:13px;color:#9c8b6a;width:140px;">${escapeHtml(c.refLabel)}</td><td style="padding:6px 0;font-size:14px;color:#0f0d08;font-weight:500;">${escapeHtml(input.orderRef)}</td></tr>`,
    `<tr><td style="padding:6px 0;font-size:13px;color:#9c8b6a;">${escapeHtml(c.amountLabel)}</td><td style="padding:6px 0;font-size:14px;color:#0f0d08;font-weight:500;">${escapeHtml(amount)}</td></tr>`,
    '</table>',
    `<p style="font-size:15px;color:#0f0d08;line-height:1.5;margin:0 0 20px;">${escapeHtml(c.timing)}</p>`,
    `<p style="font-size:14px;color:#6f6353;line-height:1.5;margin:0;">${escapeHtml(c.questions)}</p>`,
  ].join('\n')

  const html = wrapEmailLayout({
    bodyHtml,
    preheader: c.preheader,
    restaurantName: escapeHtml(input.restaurantName),
    locale: input.locale,
  })

  const text = [
    c.greeting(firstName),
    '',
    intro,
    `${c.refLabel}: ${input.orderRef}`,
    `${c.amountLabel}: ${amount}`,
    '',
    c.timing,
    '',
    c.questions,
  ].join('\n')

  return { subject: c.subject(input.restaurantName), html, text }
}
