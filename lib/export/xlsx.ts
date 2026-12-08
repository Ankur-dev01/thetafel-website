// lib/export/xlsx.ts: a small, dependency-light Excel (.xlsx) writer for the
// dashboard downloads (guest list, transaction fees, monthly report).
//
// Why xlsx and not CSV: a CSV only splits into columns when its separator
// matches the computer's regional setting. A `;` file opens as one jammed
// column on an English Windows, a `,` file does the same on a Dutch one, and
// money with a decimal comma turns into text. An .xlsx has real columns,
// real numbers, real dates and a bold header on every computer, and also opens
// in Google Sheets, Numbers and LibreOffice.
//
// Text is always written as an inline string, which Excel never evaluates, so
// guest-typed values like "=HYPERLINK(...)" stay harmless text. Pure: returns
// bytes, unit-testable without a server.

import { strToU8, zipSync } from 'fflate'

export type XlsxColumnKind = 'text' | 'int' | 'money' | 'date'

export type XlsxColumn = {
  header: string
  kind: XlsxColumnKind
  /** Width in characters. Worked out from the content when left out. */
  width?: number
}

/**
 * One cell value, read by its column's kind:
 * text: string; int: number; money: whole cents; date: 'YYYY-MM-DD'.
 * null / undefined / '' leave the cell empty.
 */
export type XlsxValue = string | number | null | undefined

export type XlsxSheet = {
  /** Tab name. Trimmed to Excel's 31 characters, forbidden characters removed. */
  name: string
  columns: XlsxColumn[]
  rows: XlsxValue[][]
  /** Optional bold last row, e.g. ['Totaal', 2, 6, ...]. Same kinds as the columns. */
  totals?: XlsxValue[]
  locale: 'nl' | 'en'
}

export const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

// Style ids, matching cellXfs in stylesXml() below.
const S = {
  text: 0,
  header: 1,
  money: 2,
  date: 3,
  int: 4,
  totalText: 5,
  totalMoney: 6,
  totalInt: 7,
} as const

function escapeXml(s: string): string {
  return (
    s
      // Control characters are not allowed in XML 1.0 (tab, LF and CR are).
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  )
}

export function columnLetter(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const r = (n - 1) % 26
    out = String.fromCharCode(65 + r) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** Excel date serial (days since 1899-12-30) for 'YYYY-MM-DD', or null. */
export function excelDateSerial(ymd: string): number | null {
  const m = DATE_RE.exec(ymd)
  if (!m) return null
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (!Number.isFinite(utc)) return null
  return Math.round((utc - Date.UTC(1899, 11, 30)) / 86_400_000)
}

export function safeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim()
  return (cleaned || 'Sheet1').slice(0, 31)
}

function isEmpty(v: XlsxValue): boolean {
  return v === null || v === undefined || v === ''
}

function textCell(ref: string, value: string, style: number): string {
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
}

function numberCell(ref: string, value: number, style: number): string {
  return `<c r="${ref}" s="${style}"><v>${value}</v></c>`
}

function cellXml(ref: string, kind: XlsxColumnKind, value: XlsxValue, total: boolean): string {
  if (isEmpty(value)) return ''
  switch (kind) {
    case 'money': {
      const cents = typeof value === 'number' ? value : Number(value)
      if (!Number.isFinite(cents)) return textCell(ref, String(value), total ? S.totalText : S.text)
      return numberCell(ref, Math.round(cents) / 100, total ? S.totalMoney : S.money)
    }
    case 'int': {
      const n = typeof value === 'number' ? value : Number(value)
      if (!Number.isFinite(n)) return textCell(ref, String(value), total ? S.totalText : S.text)
      return numberCell(ref, n, total ? S.totalInt : S.int)
    }
    case 'date': {
      const serial = typeof value === 'string' ? excelDateSerial(value) : null
      if (serial === null) return textCell(ref, String(value), total ? S.totalText : S.text)
      return numberCell(ref, serial, S.date)
    }
    default:
      return textCell(ref, String(value), total ? S.totalText : S.text)
  }
}

/** Display length of a value, to size its column. */
function displayLength(kind: XlsxColumnKind, value: XlsxValue): number {
  if (isEmpty(value)) return 0
  if (kind === 'money') return String(Math.round(Number(value) / 100)).length + 6 // "€ 1.234,56"
  if (kind === 'date') return 10
  return String(value).length
}

function columnWidths(sheet: XlsxSheet): number[] {
  return sheet.columns.map((col, i) => {
    if (col.width) return col.width
    let max = col.header.length + 2 // room for the filter arrow
    for (const row of sheet.rows) max = Math.max(max, displayLength(col.kind, row[i]))
    if (sheet.totals) max = Math.max(max, displayLength(col.kind, sheet.totals[i]))
    return Math.min(Math.max(max + 2, 10), 60)
  })
}

function sheetXml(sheet: XlsxSheet): string {
  const cols = sheet.columns
  const lastCol = columnLetter(Math.max(cols.length - 1, 0))
  const rows: string[] = []

  rows.push(
    `<row r="1">${cols.map((c, i) => textCell(`${columnLetter(i)}1`, c.header, S.header)).join('')}</row>`,
  )
  sheet.rows.forEach((row, r) => {
    const n = r + 2
    rows.push(`<row r="${n}">${cols.map((c, i) => cellXml(`${columnLetter(i)}${n}`, c.kind, row[i], false)).join('')}</row>`)
  })
  const dataLastRow = sheet.rows.length + 1
  if (sheet.totals) {
    const n = dataLastRow + 1
    rows.push(
      `<row r="${n}">${cols
        .map((c, i) => cellXml(`${columnLetter(i)}${n}`, i === 0 ? 'text' : c.kind, sheet.totals![i], true))
        .join('')}</row>`,
    )
  }

  const widths = columnWidths(sheet)
  const colsXml = widths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('')

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    // Printing fits all columns on one landscape page width.
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    `<dimension ref="A1:${lastCol}${Math.max(dataLastRow + (sheet.totals ? 1 : 0), 1)}"/>` +
    '<sheetViews><sheetView workbookViewId="0" tabSelected="1">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' +
    '</sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${rows.join('')}</sheetData>` +
    // Filter arrows on the header, over the data rows only (not the totals row).
    `<autoFilter ref="A1:${lastCol}${dataLastRow}"/>` +
    '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>' +
    '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
    '</worksheet>'
  )
}

function stylesXml(locale: 'nl' | 'en'): string {
  // Number format codes are stored the same everywhere; Excel shows the
  // thousands and decimal separators of the reader's own computer.
  const dateFmt = locale === 'en' ? 'dd/mm/yyyy' : 'dd-mm-yyyy'
  const moneyFmt = '&quot;€&quot; #,##0.00;&quot;€&quot; -#,##0.00'
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<numFmts count="2"><numFmt numFmtId="164" formatCode="${moneyFmt}"/><numFmt numFmtId="165" formatCode="${dateFmt}"/></numFmts>` +
    '<fonts count="2">' +
    '<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>' +
    '<font><b/><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>' +
    '</fonts>' +
    '<fills count="3">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFFBE3C4"/><bgColor indexed="64"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left/><right/><top style="thin"><color auto="1"/></top><bottom/><diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="8">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' + // 0 text
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' + // 1 header
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' + // 2 money
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' + // 3 date
    '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' + // 4 int
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>' + // 5 total text
    '<xf numFmtId="164" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>' + // 6 total money
    '<xf numFmtId="3" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>' + // 7 total int
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>'
  )
}

/** Build a one-sheet .xlsx workbook. */
export function buildXlsx(sheet: XlsxSheet): Uint8Array {
  const name = escapeXml(safeSheetName(sheet.name))
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        '</Types>',
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
    ),
    'xl/workbook.xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets>` +
        `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${name.replace(/'/g, "''")}'!$A$1:$${columnLetter(Math.max(sheet.columns.length - 1, 0))}$${sheet.rows.length + 1}</definedName></definedNames>` +
        '</workbook>',
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        '</Relationships>',
    ),
    'xl/styles.xml': strToU8(stylesXml(sheet.locale)),
    'xl/worksheets/sheet1.xml': strToU8(sheetXml(sheet)),
  }
  return zipSync(files, { level: 6 })
}
