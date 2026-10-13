// lib/fees/csv.ts — month export of the fee ledger, same style as the guest export
// (UTF-8 BOM, `;` separator, CRLF, formula-injection safe). Pure.

import { CSV_BOM, csvRow } from '@/lib/dashboard/guests/csv';
import { monthRange, rowDate, type FeeRow } from './summary';

export type FeeCsvRow = FeeRow & { order_ref: string | null };

export type FeeCsvLabels = {
  date: string;
  order: string;
  base: string;
  fee: string;
  credited: string;
  status: string;
  statuses: Record<string, string>;
};

/** `12,50`: decimal comma, no currency symbol (a number column in Dutch Excel). */
function euros(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

function day(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date(iso));
}

export function buildFeeCsv(rows: FeeCsvRow[], month: string, labels: FeeCsvLabels): string {
  const r = monthRange(month);
  const lines = [csvRow([labels.date, labels.order, labels.base, labels.fee, labels.credited, labels.status])];
  for (const row of rows) {
    lines.push(
      csvRow([
        day(rowDate(row, r)),
        row.order_ref,
        euros(row.base_cents),
        euros(row.total_fee_cents),
        euros(row.reversed_cents),
        labels.statuses[row.status] ?? row.status,
      ]),
    );
  }
  return CSV_BOM + lines.join('\r\n') + '\r\n';
}
