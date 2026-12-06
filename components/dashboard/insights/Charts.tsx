'use client';

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/**
 * Brand-styled charts for Insights. Hand-tuned recharts: amber is the single
 * accent (#ff6e0d), ink (#101010) is the secondary series, cream surface, mono
 * labels, no grid lines, no default library tooltip. Always full width of the
 * container (ResponsiveContainer) so phones never scroll horizontally.
 */

export const AMBER = '#ff6e0d';
export const EARTH = '#101010';
const STONE = '#6b6158';

const tick = { fontFamily: 'var(--font-plex-mono), ui-monospace, monospace', fontSize: 11, fill: '#6b6158' } as const;

export type BarDatum = { label: string; value: number; value2?: number; tooltipLabel?: string };

function BrandTooltip({
  active,
  payload,
  names,
  format,
}: { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }>; names: [string, string?]; format?: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as BarDatum;
  return (
    <div
      className="rounded-[16px] bg-ink px-3.5 py-2.5 text-sheet"
    >
      <div className="text-[13px] font-semibold text-sheet">
        {d.tooltipLabel ?? d.label}
      </div>
      <div className="mt-0.5 text-[12px] text-muted-on-dark">
        {names[0]}: <span className="tf-num text-tf-orange">{format ? format(d.value) : d.value}</span>
      </div>
      {names[1] && d.value2 !== undefined && (
        <div className="text-[12px] text-muted-on-dark">
          {names[1]}: <span className="tf-num text-sheet">{d.value2}</span>
        </div>
      )}
    </div>
  );
}

export function BarSeries({
  data,
  names,
  height = 220,
  twoSeries = false,
  xInterval,
  format,
  testId,
}: {
  data: BarDatum[];
  names: [string, string?];
  height?: number;
  twoSeries?: boolean;
  /** Show every Nth x label (long ranges). */
  xInterval?: number;
  format?: (v: number) => string;
  testId?: string;
}) {
  return (
    <div style={{ width: '100%', height }} data-testid={testId} role="img" aria-label={names[0]}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }} barCategoryGap={twoSeries ? '22%' : '28%'}>
          <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: '#eee2d0' }} interval={xInterval ?? 'preserveStartEnd'} />
          <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} width={46} tickFormatter={format} />
          <Tooltip cursor={{ fill: 'rgba(255,110,13,0.1)', radius: 8 }} content={(p) => <BrandTooltip active={p.active} payload={p.payload} names={names} format={format} />} />
          <Bar dataKey="value" fill={AMBER} radius={[6, 6, 6, 6]} isAnimationActive={false} />
          {twoSeries && <Bar dataKey="value2" fill={EARTH} radius={[6, 6, 6, 6]} isAnimationActive={false} />}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal ranked bars (distributions, top dishes). Pure CSS — crisp, accessible, no axis clutter. */
export function RankedBars({
  rows,
  unit,
  testId,
}: {
  rows: { label: string; value: number; display?: string }[];
  unit?: string;
  testId?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2" data-testid={testId}>
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,40%)_1fr_auto] items-center gap-3 text-[14px]">
          <span className="truncate text-ink" title={r.label}>
            {r.label}
          </span>
          <span className="h-3 overflow-hidden rounded-full bg-sheet" aria-hidden="true">
            <span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: AMBER }} />
          </span>
          <span className="tf-num text-ink">
            {r.display ?? r.value}
            {unit ? ` ${unit}` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}

export { STONE };
