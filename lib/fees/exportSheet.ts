// lib/fees/exportSheet.ts: the month download of the fee ledger as an Excel
// sheet (same style as the guest list). Pure.

import type { XlsxSheet } from '@/lib/export/xlsx';
import { monthRange, rowDate, type FeeRow } from './summary';

export type FeeExportRow = FeeRow & { order_ref: string | null };

export type FeeExportLabels = {
  sheet: string;
  date: string;
  order: string;
  base: string;
  fee: string;
  credited: string;
  status: string;
  total: string;
  statuses: Record<string, string>;
};

function day(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date(iso));
}

export function buildFeeSheet(rows: FeeExportRow[], month: string, labels: FeeExportLabels, locale: 'nl' | 'en'): XlsxSheet {
  const r = monthRange(month);
  const sum = { base: 0, fee: 0, credited: 0 };
  for (const row of rows) {
    sum.base += row.base_cents;
    sum.fee += row.total_fee_cents;
    sum.credited += row.reversed_cents;
  }
  return {
    name: `${labels.sheet} ${month}`,
    locale,
    columns: [
      { header: labels.date, kind: 'date' },
      { header: labels.order, kind: 'text' },
      { header: labels.base, kind: 'money' },
      { header: labels.fee, kind: 'money' },
      { header: labels.credited, kind: 'money' },
      { header: labels.status, kind: 'text' },
    ],
    rows: rows.map((row) => [
      day(rowDate(row, r)),
      row.order_ref,
      row.base_cents,
      row.total_fee_cents,
      row.reversed_cents,
      labels.statuses[row.status] ?? row.status,
    ]),
    totals: rows.length > 0 ? [labels.total, null, sum.base, sum.fee, sum.credited, null] : undefined,
  };
}
