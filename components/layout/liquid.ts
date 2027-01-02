/**
 * The outline of the navbar's glass, drawn as liquid. One number, p, runs from 0 (nothing there) to
 * 1 (the finished pills): a drop swells at the top edge of the screen and falls, runs out sideways,
 * and breaks into separate pills. Running p back to 0 plays the same thing in reverse, so the bar can
 * turn round at any moment.
 */

/** A lying pill (or a circle when `half` is 0) at `at` along the line the outline is drawn on. */
type Blob = { at: number; half: number; r: number }
export type Pill = { center: number; width: number }

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const part = (v: number, from: number, to: number) => clamp((v - from) / (to - from))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)
const settle = (t: number) => 1 - (1 - t) ** 4
const overshoot = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2

const DROP = 15
/** Part of the whole that the fall takes; here the drop has reached the line of the bar. */
export const FALL = 0.3

/** Joins two distances; within `k` of each other the shapes pull a neck between them. */
function join(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0)
  return Math.min(a, b) - (k > 0 ? (h * h) / (4 * k) : 0)
}

/** Where `inside` flips between a (true) and b (false). */
function edge(inside: (v: number) => boolean, a: number, b: number) {
  for (let i = 0; i < 13; i++) {
    const m = (a + b) / 2
    if (inside(m)) a = m
    else b = m
  }
  return a
}

/**
 * Traces a shape that is mirrored in the line `axis`. `dist(along, off)` is below 0 inside it. Returns
 * one closed outline for every separate piece between `from` and `to`.
 */
function trace(dist: (along: number, off: number) => number, from: number, to: number, axis: number, upright: boolean) {
  const on = (v: number) => dist(v, 0) < 0
  const pieces: [number, number][] = []
  let start: number | null = on(from) ? from : null
  for (let v = from; v < to; v += 3) {
    const next = Math.min(v + 3, to)
    if (start === null && on(next)) start = edge(on, next, v)
    else if (start !== null && !on(next)) {
      pieces.push([start, edge(on, v, next)])
      start = null
    }
  }
  if (start !== null) pieces.push([start, to])

  return pieces
    .filter(([a, b]) => b - a > 0.5)
    .map(([a, b]) => {
      // Close together at the round ends, where the outline turns fastest.
      const cap = Math.min(30, (b - a) / 2)
      const at: number[] = []
      for (let i = 0; i <= 14; i++) at.push(a + cap * (1 - Math.cos((i / 14) * (Math.PI / 2))))
      for (let v = a + cap + 5; v < b - cap - 2; v += 5) at.push(v)
      for (let i = 14; i >= 0; i--) at.push(b - cap * (1 - Math.cos((i / 14) * (Math.PI / 2))))
      const off = at.map((v) => (on(v) ? edge((o) => dist(v, o) < 0, 0, 80) : 0))
      const point = (v: number, o: number) => (upright ? `${(axis + o).toFixed(2)} ${v.toFixed(2)}` : `${v.toFixed(2)} ${(axis + o).toFixed(2)}`)
      return `M${[...at.map((v, i) => point(v, -off[i])), ...at.map((v, i) => point(v, off[i])).reverse()].join('L')}Z`
    })
    .join('')
}

/** The outline at `p` for pills of height `height` whose middle lies at `line`, with y = 0 the top of the screen. */
export function liquidPath(p: number, pills: Pill[], line: number, height: number) {
  if (p <= 0 || !pills.length) return ''
  const middle = (pills[0].center - pills[0].width / 2 + pills[pills.length - 1].center + pills[pills.length - 1].width / 2) / 2

  if (p < FALL) {
    const t = p / FALL
    const drop: Blob = { at: mix(-DROP, line, t ** 1.7), half: 0, r: mix(8, DROP, t) }
    // The top edge of the screen bulges, lets the drop go and flattens again.
    const rim = 11 * smooth(part(t, 0, 0.3)) * (1 - smooth(part(t, 0.5, 0.95)))
    return trace(
      (y, x) => {
        const d = Math.hypot(y - drop.at, x) - drop.r
        return rim > 0.1 ? join(d, Math.hypot(y + 50, x) - 50 - rim, 20) : d
      },
      0,
      line + 30,
      middle,
      true
    )
  }

  const t = (p - FALL) / (1 - FALL)
  const run = settle(part(t, 0, 0.72))
  const grow = smooth(part(t, 0.06, 0.66))
  const r = mix(DROP, height / 2, overshoot(part(t, 0.12, 0.72)))
  const blobs: Blob[] = pills.map(({ center, width }) => ({
    at: mix(middle, center, run),
    half: (width - height) * 0.5 * grow,
    r,
  }))
  // The film of liquid that the pills leave between them while they run out.
  const film = mix(DROP, 3.5, smooth(part(t, 0, 0.4))) * (1 - part(t, 0.62, 0.8))
  if (film > 0.2) {
    const first = blobs[0]
    const last = blobs[blobs.length - 1]
    const [a, b] = [first.at - first.half, last.at + last.half]
    blobs.push({ at: (a + b) / 2, half: (b - a) / 2, r: film })
  }
  const k = 34 * part(t, 0, 0.16) * (1 - smooth(part(t, 0.62, 1)))
  const reach = Math.max(...blobs.map((b) => b.half + b.r + Math.abs(b.at - middle))) + 12
  return trace(
    (x, y) => blobs.reduce((d, b) => join(d, Math.hypot(Math.max(Math.abs(x - b.at) - b.half, 0), y) - b.r, k), 1e4),
    middle - reach,
    middle + reach,
    line,
    false
  )
}

/** How much of the drop's orange glow is left at `p`. */
export const liquidGlow = (p: number) => 1 - smooth(part(p, FALL * 0.8, 0.62))
