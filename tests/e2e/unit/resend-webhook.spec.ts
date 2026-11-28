// LAUNCH-5 U1: Resend bounce / complaint webhook rules (lib/email/resendWebhook.ts).
import { createHmac, randomBytes } from 'node:crypto'
import { test, expect } from '@playwright/test'
import {
  extractAddress,
  isHardBounce,
  sendDecision,
  suppressionFromEvent,
  suppressionToClearOnSave,
  verifyResendWebhook,
} from '../../../lib/email/resendWebhook'

// Sign exactly like Resend / Svix (Standard Webhooks): base64 HMAC-SHA256 of `${id}.${ts}.${body}` with
// the base64-decoded part of "whsec_<base64>", sent as "v1,<sig>".
const SECRET = `whsec_${randomBytes(24).toString('base64')}`
function sign(body: string, secret = SECRET, ts = Math.floor(Date.now() / 1000)) {
  const id = `msg_${randomBytes(6).toString('hex')}`
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const sig = createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64')
  return { id, timestamp: String(ts), signature: `v1,${sig}` }
}

const bounce = (type: string) =>
  JSON.stringify({
    type: 'email.bounced',
    created_at: new Date().toISOString(),
    data: {
      email_id: 're_123',
      to: ['Gast <Guest@Example.NL>'],
      from: 'The Tafel <hallo@thetafel.nl>',
      subject: 'x',
      created_at: new Date().toISOString(),
      message_id: 'm',
      bounce: { type, subType: 'General', message: 'x' },
    },
  })

test.describe('signature', () => {
  test('a correctly signed payload is accepted and parsed', () => {
    const body = bounce('Permanent')
    const event = verifyResendWebhook(body, sign(body), SECRET)
    expect(event?.type).toBe('email.bounced')
  })
  test('tampered body, wrong secret, missing headers, stale timestamp → rejected', () => {
    const body = bounce('Permanent')
    const h = sign(body)
    expect(verifyResendWebhook(body.replace('Permanent', 'Transient'), h, SECRET)).toBeNull()
    expect(verifyResendWebhook(body, h, `whsec_${randomBytes(24).toString('base64')}`)).toBeNull()
    expect(verifyResendWebhook(body, { ...h, signature: null }, SECRET)).toBeNull()
    expect(verifyResendWebhook(body, { ...h, id: null }, SECRET)).toBeNull()
    expect(verifyResendWebhook(body, h, '')).toBeNull()
    const old = sign(body, SECRET, Math.floor(Date.now() / 1000) - 60 * 60) // an hour old: replay
    expect(verifyResendWebhook(body, old, SECRET)).toBeNull()
  })
})

test.describe('what gets suppressed', () => {
  test('hard bounce (Permanent) suppresses the lower-cased recipient address', () => {
    expect(suppressionFromEvent(JSON.parse(bounce('Permanent')))).toEqual({
      reason: 'hard_bounce',
      emails: ['guest@example.nl'],
      resendEmailId: 're_123',
    })
  })
  test('soft bounces never suppress', () => {
    expect(isHardBounce({ type: 'Transient' })).toBe(false)
    expect(isHardBounce({ type: 'Undetermined' })).toBe(false)
    expect(isHardBounce(undefined)).toBe(false)
    expect(suppressionFromEvent(JSON.parse(bounce('Transient')))).toBeNull()
    expect(suppressionFromEvent(JSON.parse(bounce('Undetermined')))).toBeNull()
  })
  test('a spam complaint suppresses', () => {
    expect(
      suppressionFromEvent({ type: 'email.complained', data: { email_id: 're_9', to: ['a@b.nl', 'A@B.nl'] } }),
    ).toEqual({ reason: 'complaint', emails: ['a@b.nl'], resendEmailId: 're_9' })
  })
  test('every other event type is ignored', () => {
    for (const type of ['email.sent', 'email.delivered', 'email.delivery_delayed', 'email.opened', 'email.clicked']) {
      expect(suppressionFromEvent({ type, data: { to: ['a@b.nl'] } }), type).toBeNull()
    }
  })
  test('addresses are extracted from "Name <addr>" and junk is dropped', () => {
    expect(extractAddress('Gast <Guest@Example.NL>')).toBe('guest@example.nl')
    expect(extractAddress(' plain@x.nl ')).toBe('plain@x.nl')
    expect(extractAddress('no-at-sign')).toBeNull()
    expect(suppressionFromEvent({ type: 'email.complained', data: { to: ['no-at-sign'] } })).toBeNull()
  })
})

test.describe('send path', () => {
  test('a suppressed address is skipped; unknown or failed lookups still send', () => {
    expect(sendDecision({ ok: true, suppressed: true })).toBe('skip')
    expect(sendDecision({ ok: true, suppressed: false })).toBe('send')
    expect(sendDecision({ ok: false, code: 'PGRST205' })).toBe('send') // lookup failure never blocks mail
  })
})

test.describe('Settings → Business save', () => {
  test('a changed contact address clears that address; re-saving the same one clears nothing', () => {
    expect(suppressionToClearOnSave('old@x.nl', 'New@X.nl')).toBe('new@x.nl')
    expect(suppressionToClearOnSave('same@x.nl', ' SAME@x.nl ')).toBeNull()
    expect(suppressionToClearOnSave('old@x.nl', '')).toBeNull()
    expect(suppressionToClearOnSave(null, 'first@x.nl')).toBe('first@x.nl')
  })
})
