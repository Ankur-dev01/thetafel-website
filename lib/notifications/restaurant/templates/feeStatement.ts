import 'server-only'
import { escapeHtml } from '@/lib/consumer/email/escape'
import { wrapEmailLayout, type EmailLocale } from '@/lib/consumer/email/layout'

/**
 * Owner email: monthly transaction-fee statement (template key restaurant.fee_statement), sent on the
 * 1st for the previous month, only when that month had fees. No VAT lines: The Tafel is KOR-exempt.
 */

export type FeeStatementInput = {
  locale: EmailLocale
  restaurantName: string
  /** Month label already formatted for the locale, e.g. "september 2026". */
  monthLabel: string
  collected: string
  reversed: string
  net: string
  billingUrl: string
}

export type RenderedEmail = { subject: string; html: string; text: string }

const COPY = {
  nl: {
    subject: (m: string) => `Je transactiekosten over ${m}`,
    preview: 'Overzicht van de transactiekosten van vorige maand',
    heading: (m: string) => `Transactiekosten ${m}`,
    intro: (name: string) =>
      `Dit is het overzicht van de transactiekosten (5% over online betaalde bestellingen) van ${name}. Er wordt geen btw berekend.`,
    collected: 'Ingehouden',
    reversed: 'Teruggedraaid / gecrediteerd',
    net: 'Netto',
    note: 'De kosten worden door Mollie direct verrekend bij elke betaling. Kosten over terugbetaalde bestellingen worden gecrediteerd.',
    cta: 'Bekijk het overzicht',
  },
  en: {
    subject: (m: string) => `Your transaction fees for ${m}`,
    preview: "Last month's transaction fee summary",
    heading: (m: string) => `Transaction fees ${m}`,
    intro: (name: string) =>
      `Here is the summary of transaction fees (5% on orders paid online) for ${name}. No VAT is charged.`,
    collected: 'Collected',
    reversed: 'Reversed / credited back',
    net: 'Net',
    note: 'Mollie settles the fee directly with every payment. Fees on refunded orders are credited back.',
    cta: 'View the overview',
  },
} as const

export function renderFeeStatement(input: FeeStatementInput): RenderedEmail {
  const c = COPY[input.locale]
  const name = escapeHtml(input.restaurantName)
  const line = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:6px 0;font-size:14px;color:#5f5846;${bold ? 'font-weight:600;color:#0f0d08;' : ''}">${escapeHtml(label)}</td>` +
    `<td style="padding:6px 0;font-size:14px;text-align:right;color:#0f0d08;${bold ? 'font-weight:600;' : ''}">${escapeHtml(value)}</td></tr>`

  const bodyHtml = [
    `<h2 style="margin:0 0 12px;font-size:21px;color:#0f0d08;">${escapeHtml(c.heading(input.monthLabel))}</h2>`,
    `<p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#0f0d08;">${escapeHtml(c.intro(input.restaurantName))}</p>`,
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-top:1px solid #f0e8d8;border-bottom:1px solid #f0e8d8;">',
    line(c.collected, input.collected),
    line(c.reversed, input.reversed),
    line(c.net, input.net, true),
    '</table>',
    `<p style="margin:0 0 24px;font-size:13px;line-height:1.5;color:#5f5846;">${escapeHtml(c.note)}</p>`,
    '<div style="margin-top:8px;text-align:center;">',
    `  <a href="${escapeHtml(input.billingUrl)}" style="display:inline-block;padding:14px 28px;background:#d4820a;color:#fdfaf5;font-size:14px;font-weight:600;letter-spacing:0.02em;text-decoration:none;border-radius:999px;">${escapeHtml(c.cta)}</a>`,
    '</div>',
  ].join('\n')

  const html = wrapEmailLayout({ bodyHtml, preheader: c.preview, restaurantName: name, locale: input.locale })
  const text = [
    c.heading(input.monthLabel),
    '',
    c.intro(input.restaurantName),
    '',
    `${c.collected}: ${input.collected}`,
    `${c.reversed}: ${input.reversed}`,
    `${c.net}: ${input.net}`,
    '',
    c.note,
    '',
    `${c.cta}: ${input.billingUrl}`,
  ].join('\n')

  return { subject: c.subject(input.monthLabel), html, text }
}
