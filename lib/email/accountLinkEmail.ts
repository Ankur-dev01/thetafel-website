// lib/email/accountLinkEmail.ts
//
// The two e-mails with a one-time account link, in the restaurant's language: activating a new account and
// choosing a new password. Used by /api/signup, /api/auth/resend-magic-link and /api/auth/forgot-password.

import type { SiteLanguage } from '@/lib/language/browserLanguage'

const SITE_URL = 'https://thetafel.nl'

export type AccountLinkKind = 'activate' | 'reset'

type Copy = {
  subject: string
  eyebrow: string
  heading: string
  /** May hold markup; never user input. */
  body: string
  button: string
  fallback: string
  note: string | null
}

const COPY: Record<SiteLanguage, Record<AccountLinkKind, Copy>> = {
  nl: {
    activate: {
      subject: 'Activeer je Tafel account — link geldig voor 1 uur',
      eyebrow: 'Activatielink',
      heading: 'Jouw Tafel account is klaar.',
      body: 'Klik op de knop hieronder om in te loggen. De link is <strong style="color:#1e1508;">1 uur geldig</strong> en kan maar een keer worden gebruikt.',
      button: 'Activeer mijn account',
      fallback: 'Werkt de knop niet? Kopieer deze link:',
      note: null,
    },
    reset: {
      subject: 'Kies een nieuw wachtwoord voor je Tafel account',
      eyebrow: 'Wachtwoord',
      heading: 'Kies een nieuw wachtwoord.',
      body: 'Klik op de knop hieronder om een nieuw wachtwoord in te stellen. De link is <strong style="color:#1e1508;">1 uur geldig</strong> en kan maar een keer worden gebruikt.',
      button: 'Nieuw wachtwoord kiezen',
      fallback: 'Werkt de knop niet? Kopieer deze link:',
      note: 'Heb je dit niet aangevraagd? Dan hoef je niets te doen. Je wachtwoord blijft hetzelfde.',
    },
  },
  en: {
    activate: {
      subject: 'Activate your Tafel account — link valid for 1 hour',
      eyebrow: 'Activation link',
      heading: 'Your Tafel account is ready.',
      body: 'Click the button below to sign in. The link is <strong style="color:#1e1508;">valid for 1 hour</strong> and can only be used once.',
      button: 'Activate my account',
      fallback: 'Button not working? Copy this link:',
      note: null,
    },
    reset: {
      subject: 'Choose a new password for your Tafel account',
      eyebrow: 'Password',
      heading: 'Choose a new password.',
      body: 'Click the button below to set a new password. The link is <strong style="color:#1e1508;">valid for 1 hour</strong> and can only be used once.',
      button: 'Choose a new password',
      fallback: 'Button not working? Copy this link:',
      note: "Didn't ask for this? Then you don't need to do anything. Your password stays the same.",
    },
  },
}

/** Our own confirm page (verifyOtp on the server) instead of Supabase's hosted verify page. */
export function accountLinkUrl(kind: AccountLinkKind, tokenHash: string, language: SiteLanguage): string {
  const prefix = language === 'en' ? '/en' : ''
  const type = kind === 'reset' ? 'recovery' : 'magiclink'
  return `${SITE_URL}${prefix}/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=${type}&locale=${language}`
}

export function renderAccountLinkEmail(
  kind: AccountLinkKind,
  language: SiteLanguage,
  link: string,
): { subject: string; html: string; text: string } {
  const c = COPY[language][kind]
  const html = `<!DOCTYPE html>
<html lang="${language}">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:0;background-color:#f0e8d8;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f0e8d8;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;">
        <tr><td align="center" style="padding:0 0 32px 0;">
          <div style="font-size:9px;font-weight:700;letter-spacing:0.32em;text-transform:uppercase;color:#d4820a;margin-bottom:2px;text-align:center;">THE</div>
          <div style="font-family:Georgia,serif;font-size:28px;font-weight:900;color:#1e1508;text-align:center;">TAFEL</div>
        </td></tr>
        <tr><td style="background-color:#fdfaf5;border-radius:20px;padding:48px;">
          <p style="margin:0 0 16px 0;font-size:11px;font-weight:600;letter-spacing:0.2em;text-transform:uppercase;color:#d4820a;">${c.eyebrow}</p>
          <h1 style="margin:0 0 16px 0;font-family:Georgia,serif;font-size:28px;font-weight:900;color:#1e1508;">${c.heading}</h1>
          <p style="margin:0 0 32px 0;font-size:16px;font-weight:300;line-height:1.75;color:#9c8b6a;">${c.body}</p>
          <table cellpadding="0" cellspacing="0" border="0" style="margin:0 0 32px 0;">
            <tr><td style="border-radius:100px;background:linear-gradient(135deg,#d4820a,#b86d08);">
              <a href="${link}" style="display:inline-block;padding:16px 40px;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#fdfaf5;text-decoration:none;border-radius:100px;">${c.button}</a>
            </td></tr>
          </table>
          <p style="margin:0 0 8px 0;font-size:12px;color:#9c8b6a;">${c.fallback}</p>
          <p style="margin:0;font-size:11px;color:#d4820a;word-break:break-all;">${link}</p>${
            c.note ? `\n          <p style="margin:24px 0 0 0;font-size:12px;color:#9c8b6a;">${c.note}</p>` : ''
          }
        </td></tr>
        <tr><td align="center" style="padding:32px 0 0 0;">
          <p style="margin:0;font-size:12px;color:#9c8b6a;">The Tafel &mdash; KVK: 42027611 &mdash; hello@thetafel.nl</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  const text = [c.heading, '', c.body.replace(/<[^>]+>/g, ''), '', link, ...(c.note ? ['', c.note] : [])].join('\n')
  return { subject: c.subject, html, text }
}
