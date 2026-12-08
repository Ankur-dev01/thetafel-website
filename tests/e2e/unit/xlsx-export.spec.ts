// Pure checks for the Excel downloads (guest list, fees, monthly report): the
// workbook is a valid zip with typed cells, a bold header and no formulas.
import { test, expect } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import { buildXlsx, columnLetter, excelDateSerial, safeSheetName } from '../../../lib/export/xlsx'
import { buildGuestSheet, type GuestExportLabels } from '../../../lib/dashboard/guests/exportSheet'

const labels: GuestExportLabels = {
  sheet: 'Gasten', name: 'Naam', email: 'E-mail', phone: 'Telefoon', visits: 'Bezoeken', lastVisit: 'Laatste bezoek',
  totalSpend: 'Totaal besteed', marketingConsent: 'Marketingtoestemming', marketingConsentDate: 'Toestemming sinds',
  vip: 'VIP', yes: 'ja', no: 'nee',
}

const guest = {
  name: 'Jan & "Piet" <de Vries>',
  email: 'jan@example.nl',
  phone: '+31612345678',
  visits: 3,
  lastVisit: '2026-12-03T22:30:00Z', // 23:30 in Amsterdam, still Dec 3
  spendCents: 12345,
  marketingConsent: true,
  marketingConsentAt: '2026-10-11T10:00:00Z',
  vip: true,
}

function unpack(bytes: Uint8Array) {
  const files = unzipSync(bytes)
  return {
    names: Object.keys(files).sort(),
    sheet: strFromU8(files['xl/worksheets/sheet1.xml']),
    styles: strFromU8(files['xl/styles.xml']),
    workbook: strFromU8(files['xl/workbook.xml']),
  }
}

test.describe('xlsx writer', () => {
  test('column letters and date serials', () => {
    expect(columnLetter(0)).toBe('A')
    expect(columnLetter(25)).toBe('Z')
    expect(columnLetter(26)).toBe('AA')
    expect(excelDateSerial('1900-03-01')).toBe(61)
    expect(excelDateSerial('2026-12-03')).toBe(46359)
    expect(excelDateSerial('not a date')).toBeNull()
    expect(safeSheetName('Maandrapport 2026/11 [test]: very long name here')).toHaveLength(31)
  })

  test('guest list: all parts, header, typed cells, escaped text', () => {
    const sheet = buildGuestSheet([guest], labels, { includeVip: true, locale: 'nl' })
    const x = unpack(buildXlsx(sheet))
    expect(x.names).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml',
    ])
    expect(x.workbook).toContain('<sheet name="Gasten"')
    // Header row, bold style 1
    expect(x.sheet).toContain('<c r="A1" t="inlineStr" s="1"><is><t xml:space="preserve">Naam</t></is></c>')
    expect(x.sheet).toContain('>Laatste bezoek<')
    // Text escaped, phone kept as text (no scientific notation, no lost +)
    expect(x.sheet).toContain('Jan &amp; &quot;Piet&quot; &lt;de Vries&gt;')
    expect(x.sheet).toContain('<c r="C2" t="inlineStr" s="0"><is><t xml:space="preserve">+31612345678</t></is></c>')
    // Visits a number, last visit a real date (Amsterdam day), spend in euros
    expect(x.sheet).toContain('<c r="D2" s="4"><v>3</v></c>')
    expect(x.sheet).toContain('<c r="E2" s="3"><v>46359</v></c>')
    expect(x.sheet).toContain('<c r="F2" s="2"><v>123.45</v></c>')
    expect(x.sheet).toContain('>ja<')
    // Frozen header and filter
    expect(x.sheet).toContain('state="frozen"')
    expect(x.sheet).toContain('<autoFilter ref="A1:I2"/>')
    expect(x.styles).toContain('formatCode="dd-mm-yyyy"')
    expect(x.sheet).not.toContain('<f>')
  })

  test('English labels and date format; no VIP column below Premium', () => {
    const sheet = buildGuestSheet([{ ...guest, marketingConsent: false }], { ...labels, name: 'Name' }, { includeVip: false, locale: 'en' })
    expect(sheet.columns).toHaveLength(8)
    expect(sheet.rows[0][7]).toBeNull()
    const x = unpack(buildXlsx(sheet))
    expect(x.styles).toContain('formatCode="dd/mm/yyyy"')
    expect(x.sheet).toContain('>Name<')
  })

  test('an empty list still has its header row', () => {
    const x = unpack(buildXlsx(buildGuestSheet([], labels, { includeVip: false, locale: 'nl' })))
    expect(x.sheet).toContain('<row r="1">')
    expect(x.sheet).not.toContain('<row r="2">')
  })
})
