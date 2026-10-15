// FEE-1b U1 + U2: contract and terms v1.1 (KOR wording + 5% fee), new signatures store v1.1 with their hash,
// signed v1.0 records and the v1.0 texts stay untouched, and every subscription charges exactly EUR 47 / 97.
import { readFileSync } from 'node:fs'
import { randomBytes, createHash } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { adminClient } from '../fixtures/test-restaurant'
import { createTempRestaurant, type TempRestaurant } from '../fixtures/admin-fixtures'
import { renderContract } from '../../../lib/contracts/render'
import { CURRENT_CONTRACT_VERSION, CURRENT_TERMS_VERSION } from '../../../lib/legal/versions'
import { TIER_MONTHLY_CENTS } from '../../../lib/pricing/subscription'

const db = adminClient()

const KOR_NL = 'The Tafel valt onder de kleineondernemersregeling (KOR); er wordt geen btw in rekening gebracht.'
const KOR_EN = 'The Tafel uses the Dutch small business scheme (KOR); no VAT is charged.'
const FEE_NL =
  'Over online- en afhaalbestellingen die via The Tafel worden betaald, rekent The Tafel 5% van het bedrag voor eten en drinken (incl. btw van het restaurant). Geen kosten over reserveringen, aanbetalingen, betalen aan tafel, bezorgkosten of fooien.'
const FEE_EN =
  "On online and takeaway orders paid through The Tafel, The Tafel charges 5% of the food and drink amount (including the restaurant's VAT). No fee on bookings, deposits, pay-at-table, delivery fees or tips."

const restaurantFixture = {
  legal_name: 'E2E Contract BV', kvk_number: '12345678', btw_number: null,
  legal_address_street: 'Teststraat', legal_address_house_number: '1', legal_address_house_letter: null,
  legal_address_house_number_addition: null, legal_address_postcode: '1234AB', legal_address_city: 'Testdam',
  service_reservations_enabled: true, service_takeaway_enabled: true, service_qr_enabled: false,
  subscription_tier: 'premium' as const,
}
const subscriptionFixture = { tier: 'premium' as const, trial_ends_at: '2026-12-01T00:00:00Z', monthly_amount_cents: 9700 }

test.describe('contract v1.1 text', () => {
  test('current versions are 1.1 and the rendered contract carries version, KOR wording, fee and trial', async () => {
    expect(CURRENT_CONTRACT_VERSION).toBe('1.1')
    expect(CURRENT_TERMS_VERSION).toBe('1.1')
    const nl = await renderContract('nl', restaurantFixture, subscriptionFixture, [])
    const en = await renderContract('en', restaurantFixture, subscriptionFixture, [])

    expect(nl.markdown).toContain('**Versie:** 1.1')
    expect(en.markdown).toContain('**Version:** 1.1')
    expect(nl.markdown).toContain('€47 per maand (Plus) / €97 per maand (Premium). ' + KOR_NL)
    expect(en.markdown).toContain('€47 per month (Plus) / €97 per month (Premium). ' + KOR_EN)
    expect(nl.markdown).toContain(FEE_NL)
    expect(en.markdown).toContain(FEE_EN)
    expect(nl.markdown).toContain('**Proefperiode:** 84 dagen')
    expect(en.markdown).toContain('**Trial:** 84 days')
    for (const c of [nl, en]) {
      expect(c.markdown).not.toMatch(/21% (BTW|VAT)/i)
      expect(c.markdown).not.toMatch(/(exclusief|excluding|excl\.?) BTW/i)
      expect(c.hash).toMatch(/^[0-9a-f]{64}$/)
      expect(c.hash).toBe(createHash('sha256').update(c.markdown, 'utf8').digest('hex'))
    }
    expect(nl.hash).not.toBe(en.hash)
  })

  test('the v1.0 texts are evidence and stay as they were (still say 21% BTW)', () => {
    const v10nl = readFileSync('lib/contracts/v1.0/contract_nl.md', 'utf8')
    const v10en = readFileSync('lib/contracts/v1.0/contract_en.md', 'utf8')
    expect(v10nl).toContain('inclusief 21% BTW')
    expect(v10en).toContain('including 21% BTW')
    expect(readFileSync('lib/legal/terms/v1.0/terms_nl.md', 'utf8')).toContain('brengt 21% BTW in rekening')
    expect(readFileSync('lib/legal/terms/v1.0/terms_en.md', 'utf8')).toContain('charges 21% BTW')
  })
})

test.describe('terms v1.1', () => {
  for (const lang of ['nl', 'en'] as const) {
    test(`${lang}: no 21% / excl. BTW about The Tafel's own prices, KOR and the fee are stated`, () => {
      const t = readFileSync(`lib/legal/terms/v1.1/terms_${lang}.md`, 'utf8')
      expect(t).not.toMatch(/21%/)
      expect(t).not.toMatch(/exclusief BTW|exclusive of BTW/i)
      expect(t).toContain('KOR')
      expect(t).toContain('5%')
      expect(t).toContain(lang === 'nl' ? 'Versie 1.1' : 'Version 1.1')
    })
  }
})

test.describe('signing stores v1.1', () => {
  let temp: TempRestaurant | null = null
  let legacy: TempRestaurant | null = null
  test.afterEach(async () => {
    if (temp) await db.storage.from('contracts').remove([`restaurants/${temp.id}/contract_signature_v1.1.png`])
    // the signing audit row references the owner account; remove it so the temp owner can be deleted
    if (temp) await db.from('audit_logs').delete().eq('actor_user_id', temp.owner.id)
    await temp?.cleanup()
    await legacy?.cleanup()
    temp = legacy = null
  })

  test('a new signature stores version 1.1, terms 1.1 and the hash; a v1.0 record still says 1.0', async ({ page }) => {
    test.setTimeout(240_000)
    // an existing signed v1.0 record (the fixture writes version 1.0 / terms 1.0)
    legacy = await createTempRestaurant({ status: 'live', withContract: true, name: 'E2E Legacy Contract' })
    const { data: before } = await db.from('contracts').select('version, document_hash, terms_version_accepted').eq('restaurant_id', legacy.id).single()
    expect(before).toMatchObject({ version: '1.0', document_hash: 'e2e', terms_version_accepted: '1.0' })

    temp = await createTempRestaurant({ status: 'onboarding', step: 13, name: 'E2E New Contract' })
    await db.from('restaurants').update({ ...restaurantFixture, legal_name: 'E2E New Contract BV' }).eq('id', temp.id)
    const password = `Aa1!${randomBytes(9).toString('base64url')}`
    await db.auth.admin.updateUserById(temp.owner.id, { password })
    const login = await page.request.post('/api/auth/login', { data: { email: temp.owner.email, password } })
    expect(login.ok()).toBe(true)

    const { data: r } = await db.from('restaurants').select('legal_name, kvk_number, btw_number, legal_address_street, legal_address_house_number, legal_address_house_letter, legal_address_house_number_addition, legal_address_postcode, legal_address_city, service_reservations_enabled, service_takeaway_enabled, service_qr_enabled, subscription_tier').eq('id', temp.id).single()
    const { data: s } = await db.from('subscriptions').select('tier, trial_ends_at, monthly_amount_cents').eq('restaurant_id', temp.id).single()
    const rendered = await renderContract('nl', r as never, s as never, [])

    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), randomBytes(300)])
    const res = await page.request.post(`/api/v1/restaurants/${temp.id}/contract`, {
      data: {
        full_name: 'E2E Signer',
        signature_data_url: `data:image/png;base64,${png.toString('base64')}`,
        authority_confirmed: true,
        locale_signed: 'nl',
        contract_version: '1.1',
        document_hash: rendered.hash,
      },
    })
    expect(res.status(), await res.text()).toBeLessThan(300)

    const { data: row } = await db.from('contracts').select('version, document_hash, terms_version_accepted, dpa_version_accepted').eq('restaurant_id', temp.id).single()
    expect(row).toMatchObject({ version: '1.1', document_hash: rendered.hash, terms_version_accepted: '1.1', dpa_version_accepted: '1.0' })

    // a v1.0 literal is no longer accepted for a new signature
    const old = await page.request.post(`/api/v1/restaurants/${temp.id}/contract`, {
      data: { full_name: 'E2E Signer', signature_data_url: `data:image/png;base64,${png.toString('base64')}`, authority_confirmed: true, locale_signed: 'nl', contract_version: '1.0', document_hash: rendered.hash },
    })
    expect(old.status()).toBe(400)

    const { data: after } = await db.from('contracts').select('version, document_hash, terms_version_accepted').eq('restaurant_id', legacy.id).single()
    expect(after).toEqual(before)
  })
})

test.describe('subscriptions charge exactly EUR 47 / 97 (no VAT)', () => {
  test('every paid subscription is at its tier price with VAT 0, and renewals carry that amount', async () => {
    const { data } = await db.from('subscriptions').select('tier, monthly_amount_cents, vat_rate_bps').gt('monthly_amount_cents', 0)
    expect((data ?? []).length).toBeGreaterThan(0)
    for (const s of data ?? []) {
      expect(s.monthly_amount_cents).toBe(TIER_MONTHLY_CENTS[s.tier as 'plus' | 'premium'])
      expect(s.vat_rate_bps).toBe(0)
    }
  })
})
