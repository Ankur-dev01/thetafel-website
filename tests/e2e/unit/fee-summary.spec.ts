// Pure checks for the transaction-fee month views, Excel download and statement window (no browser, DB or Mollie).
import { test, expect } from '@playwright/test'
import { addMonths, amsterdamMonthOf, monthRange, rowTouchesMonth, summariseFees, type FeeRow } from '../../../lib/fees/summary'
import { buildFeeSheet } from '../../../lib/fees/exportSheet'
import { buildXlsx } from '../../../lib/export/xlsx'
import { strFromU8, unzipSync } from 'fflate'
import { isStatementWindow } from '../../../lib/fees/sendFeeStatements.window'

const row = (over: Partial<FeeRow>): FeeRow => ({
  id: 'x',
  order_id: null,
  base_cents: 4000,
  total_fee_cents: 200,
  reversed_cents: 0,
  status: 'collected',
  created_at: '2026-09-10T10:00:00Z',
  collected_at: '2026-09-10T10:01:00Z',
  reversed_at: null,
  ...over,
})

test.describe('month ranges (Europe/Amsterdam)', () => {
  test('winter and summer offsets', () => {
    expect(monthRange('2026-01')).toMatchObject({ startIso: '2025-12-31T23:00:00.000Z', endIso: '2026-01-31T23:00:00.000Z' })
    expect(monthRange('2026-09')).toMatchObject({ startIso: '2026-08-31T22:00:00.000Z', endIso: '2026-09-30T22:00:00.000Z' })
  })
  test('year wrap and month maths', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(amsterdamMonthOf(new Date('2026-09-30T22:30:00Z'))).toBe('2026-10') // already Oct 1 in Amsterdam
  })
})

test.describe('summariseFees', () => {
  const sep = monthRange('2026-09')
  test('collected, credited and net', () => {
    const rows = [
      row({ id: 'a' }),
      row({ id: 'b', total_fee_cents: 185 }),
      row({ id: 'c', status: 'owed_to_restaurant', reversed_cents: 200, reversed_at: '2026-09-20T09:00:00Z' }),
    ]
    expect(summariseFees(rows, sep)).toEqual({ collectedCents: 585, reversedCents: 200, netCents: 385 })
  })
  test('a credit in a later month does not change the earlier month', () => {
    const r = row({ status: 'owed_to_restaurant', reversed_cents: 200, reversed_at: '2026-10-02T09:00:00Z' })
    expect(summariseFees([r], sep)).toEqual({ collectedCents: 200, reversedCents: 0, netCents: 200 })
    expect(summariseFees([r], monthRange('2026-10'))).toEqual({ collectedCents: 0, reversedCents: 200, netCents: -200 })
  })
  test('a fee reversed before it was collected counts nowhere', () => {
    const r = row({ status: 'reversed', collected_at: null, reversed_cents: 200, reversed_at: '2026-09-11T09:00:00Z' })
    expect(summariseFees([r], sep)).toEqual({ collectedCents: 0, reversedCents: 0, netCents: 0 })
    expect(rowTouchesMonth(r, sep)).toBe(false)
  })
  test('an empty month is all zeros', () => {
    expect(summariseFees([], sep)).toEqual({ collectedCents: 0, reversedCents: 0, netCents: 0 })
  })
})

test.describe('fee Excel download', () => {
  const labels = {
    sheet: 'Transactiekosten', date: 'Datum', order: 'Bestelling', base: 'Bestelbedrag', fee: 'Kosten', credited: 'Gecrediteerd',
    status: 'Status', total: 'Totaal', statuses: { collected: 'Ingehouden' },
  }
  test('typed columns: a real date, euros as numbers, a totals row', () => {
    const sheet = buildFeeSheet([{ ...row({}), order_ref: 'PU-AB12CD34' }], '2026-09', labels, 'nl')
    expect(sheet.columns.map((c) => c.header)).toEqual(['Datum', 'Bestelling', 'Bestelbedrag', 'Kosten', 'Gecrediteerd', 'Status'])
    expect(sheet.columns.map((c) => c.kind)).toEqual(['date', 'text', 'money', 'money', 'money', 'text'])
    expect(sheet.rows[0]).toEqual(['2026-09-10', 'PU-AB12CD34', 4000, 200, 0, 'Ingehouden'])
    expect(sheet.totals).toEqual(['Totaal', null, 4000, 200, 0, null])
    const xml = strFromU8(unzipSync(buildXlsx(sheet))['xl/worksheets/sheet1.xml'])
    expect(xml).toContain('<c r="C2" s="2"><v>40</v></c>')
  })
  test('a formula-looking order ref stays plain text', () => {
    const sheet = buildFeeSheet([{ ...row({}), order_ref: '=HYPERLINK("http://x")' }], '2026-09', labels, 'nl')
    const xml = strFromU8(unzipSync(buildXlsx(sheet))['xl/worksheets/sheet1.xml'])
    expect(xml).toContain('t="inlineStr"')
    expect(xml).toContain('=HYPERLINK(&quot;http://x&quot;)')
    expect(xml).not.toContain('<f>')
  })
})

test.describe('statement window', () => {
  test('only the first days of the month (Amsterdam)', () => {
    expect(isStatementWindow(new Date('2026-10-01T05:00:00Z'))).toBe(true)
    expect(isStatementWindow(new Date('2026-10-03T12:00:00Z'))).toBe(true)
    expect(isStatementWindow(new Date('2026-10-04T12:00:00Z'))).toBe(false)
    expect(isStatementWindow(new Date('2026-10-13T12:00:00Z'))).toBe(false)
    expect(isStatementWindow(new Date('2026-09-30T22:30:00Z'))).toBe(true) // 00:30 on Oct 1 in Amsterdam
  })
})
