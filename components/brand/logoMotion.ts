/**
 * The Tafel logo animation, as plain shapes. `logoPose(t)` gives every shape at t seconds, in the units of
 * the mark (648.2 x 583.1). From LOGO_END on it is the mark exactly as drawn in the brandbook.
 *
 * It is one camera move around a small model of a table. We look down on a round table. Two people pull up
 * a chair, one after the other, and the table is laid for both. Then the eye sinks to the height of the
 * table: the round top turns into the bar of the logo, and the chairs into the two sides that carry it.
 */
export const LOGO_BOX = '0 0 648.2 583.1'
export const LOGO_BAR =
  'M596.1 93.2H51.2C22.7 93.2 .5 70.3 0 44.2V0H648.1L648.2 44.2C647.7 70.7 625.1 93.3 596.1 93.3V93.2Z'
export const LOGO_RIGHT =
  'M402.1 253.9C400.8 291 439.7 327.8 467.5 350.3C491.5 369.8 517.1 386 544.4 401.2C551.2 405 552.4 415.3 547.8 421.1C524.2 450.6 475 490.9 444.1 515.1L360.5 580.4C357 583.1 350.5 582 347.2 580.1C343.5 578.1 341.3 574.1 341.3 568.9V218.4C341.3 207.1 344.4 197 349 187.2C361.6 160 390.6 146.2 421.4 146.2L635.1 146.1C639.7 146.1 643.3 147.8 645.2 150.9C646.9 153.7 647.9 158.6 645.2 161.8L562.3 262.1C559.6 265.4 556.9 268.1 553.8 268.7C549.2 269.5 544.9 268.9 541.9 265.9C518.6 241.7 490.8 220.4 455.3 216.7C445.2 215.7 435.3 216.3 426.2 220.2C411.8 226.3 402.6 238.8 402.1 254V253.9Z'
export const LOGO_LEFT =
  'M106.4 401.5C145.8 378.8 180.6 357.3 212 324.7C230.2 305.9 248.8 280.4 248.3 254C247.9 234.5 233.6 219.3 213.4 216.8C186.9 213.5 160.4 224.9 139.4 239.4C127.9 247.3 118.2 256.1 107.9 265.3C103.9 268.9 95.7 269 92 264.7L69 237.6L5.8 164.5C2.6 160.7 .5 157.2 2.7 152C4.2 148.7 8.2 146.1 13.5 146.1L230 146.2C262.6 146.2 293.2 160.7 304.1 190.7C307.2 199.3 309.1 207.9 309.1 217.5V569.8C309.1 574.9 306.2 578.7 302.8 580.3C298.5 582.4 292.8 582.4 289 579.4L206.4 514.2C174.2 488.8 128.4 452.2 103.4 421.3C98.7 415.6 99.8 405.3 106.3 401.5H106.4Z'

/** The shapes, from back to front. */
export const LOGO_PARTS = ['left', 'right', 'backLeft', 'backRight', 'edge', 'top', 'plates', 'rims', 'glasses', 'cutlery'] as const
export type LogoPart = (typeof LOGO_PARTS)[number]
export type LogoPose = {
  paths: Partial<Record<LogoPart, string>>
  /** From 1, the colours of the table, to 0, the one colour of the logo. */
  heat: number
  /** From 0, seen from above, to 1, seen from the side. */
  down: number
}

const SIT = [0.3, 0.5] // the chairs come
const LAID = [0.78, 0.92] // the places are laid
const DOWN = 1.42 // the eye starts to sink
const TILT = 1.1 // and takes this long
export const LOGO_END = 3.1

// The model: x to the right, h up from the floor, z towards us. The mark stands in the plane z = 0.
const R = 324.1
const TOP = 583.1
const THICK = 93.2
const ROUND = 49 // the lower corners of the bar

const SEAT = 'M-122 -78C-122 -104 -104 -112 -84 -112H64C84 -112 94 -102 94 -84V84C94 102 84 112 64 112H-84C-104 112 -122 104 -122 78Z'
const FORK =
  'M84 0C84 6 78 7 74 7L-8 4.5C-16 5 -20 22 -34 22H-84C-90 22 -90 14 -84 14H-44V4H-88C-94 4 -94 -4 -88 -4H-44V-14H-84C-90 -14 -90 -22 -84 -22H-34C-20 -22 -16 -5 -8 -4.5L74 -7C78 -7 84 -6 84 0Z'
const KNIFE = 'M84 0C84 6 78 7 74 7H4L0 13H-66C-82 13 -92 2 -96 -7H74C78 -7 84 -6 84 0Z'

type Point = [number, number]
/** A point on a side of the mark (x, h), and the point (u, v) on the chair that it comes from. */
type Pair = { x: number; h: number; u: number; v: number }

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const ease = (x: number) => (clamp(x) < 0.5 ? 4 * clamp(x) ** 3 : 1 - (2 - 2 * clamp(x)) ** 3 / 2)
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const toPath = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`

/** A spring from 0 to rest at 1, `hz` swings a second; with `calm` 1 it does not overshoot. */
function springAt(t: number, hz: number, calm: number) {
  if (t <= 0) return 0
  const w = hz * 2 * Math.PI
  const d = w * Math.sqrt(1 - calm * calm)
  return 1 - Math.exp(-calm * w * t) * (Math.cos(d * t) + ((calm * w) / d) * Math.sin(d * t))
}

/** `count` points at equal distances along a path. */
function sample(d: string, count: number): Point[] {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  const length = path.getTotalLength()
  return range(count).map((i) => {
    const at = path.getPointAtLength((length * i) / count)
    return [at.x, at.y]
  })
}

const turning = (points: Point[]) =>
  points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]
    return sum + x * nextY - nextX * y
  }, 0)

/** Lines the seat up with a side of the mark, so that every point has a short way to go. */
function pairUp(side: Point[], outline: Point[]): Pair[] {
  const n = side.length
  const seat = turning(side) * turning(outline) < 0 ? [...outline].reverse() : outline
  const midX = side.reduce((sum, p) => sum + p[0], 0) / n
  const midY = side.reduce((sum, p) => sum + p[1], 0) / n
  let shift = 0
  let least = Infinity
  for (let from = 0; from < n; from += 3) {
    let apart = 0
    for (let i = 0; i < n; i += 6) {
      const [u, v] = seat[(i + from) % n]
      apart += (side[i][0] - midX - u * 1.4) ** 2 + (side[i][1] - midY - v * 1.4) ** 2
    }
    if (apart < least) {
      least = apart
      shift = from
    }
  }
  return side.map(([x, y], i) => {
    const [u, v] = seat[(i + shift) % n]
    return { x: x - R, h: TOP - y, u, v }
  })
}

function build() {
  const seat = sample(SEAT, 360)
  return {
    sides: [pairUp(sample(LOGO_LEFT, 360), seat), pairUp(sample(LOGO_RIGHT, 360), seat.map(([u, v]): Point => [-u, v]))],
    fork: sample(FORK, 150),
    knife: sample(KNIFE, 80),
  }
}
let model: ReturnType<typeof build> | undefined

const RIM = range(97).map((i) => (i / 96) * Math.PI)

export function logoPose(t: number): LogoPose {
  if (t <= 0) return { paths: {}, heat: 1, down: 0 }
  if (t >= LOGO_END) return { paths: { left: LOGO_LEFT, right: LOGO_RIGHT, edge: LOGO_BAR }, heat: 0, down: 1 }
  const { sides, fork, knife } = (model ??= build())

  const down = ease((t - DOWN) / TILT)
  const tilt = ((1 - down) * Math.PI) / 2
  const sin = Math.sin(tilt)
  const cos = Math.cos(tilt)
  const yaw = -(1 - ease((t - DOWN + 0.25) / (TILT + 0.25))) * 0.62 - (1 - smooth(t / 1.6)) * 0.22
  const yawCos = Math.cos(yaw)
  const yawSin = Math.sin(yaw)
  const zoom = mix(0.74, 1, down)
  // The eye looks at the middle of the table from above, and at the middle of the mark from the side.
  const look = mix(TOP, TOP / 2, down)
  const see = (x: number, h: number, z: number): Point => [
    R + (x * yawCos - z * yawSin) * zoom,
    TOP / 2 + (-(h - look) * cos + (x * yawSin + z * yawCos) * sin) * zoom,
  ]
  const paths: LogoPose['paths'] = {}
  const add = (part: LogoPart, path: string) => {
    paths[part] = (paths[part] ?? '') + path
  }

  // The table: its top, and below that its rounded edge.
  const r = R * mix(0.02, 1, springAt(t, 1.25, 0.66))
  const middle = see(0, TOP, 0)[1]
  const far = RIM.map((a): Point => [R - Math.cos(a) * r * zoom, middle - Math.sin(a) * r * sin * zoom])
  const near = RIM.map((a): Point => [R + Math.cos(a) * r * zoom, middle + Math.sin(a) * r * sin * zoom])
  const thick = RIM.map((a) => {
    const inCorner = (Math.abs(Math.cos(a)) * R - R + ROUND) / ROUND
    return (inCorner < 0 ? THICK : THICK - ROUND + ROUND * Math.sqrt(Math.max(0, 1 - inCorner ** 2))) * cos * zoom
  })
  add('edge', toPath([...far, ...near.map(([x, y], i): Point => [x, y + thick[i]])]))
  if (sin > 0.004) add('top', toPath([...far, ...near]))

  const fold = ease((t - DOWN + 0.05) / (TILT * 0.94))
  sides.forEach((side, i) => {
    if (t < SIT[i]) return
    const s = i ? 1 : -1

    // The chair, which folds down into its side of the mark.
    const at = s * mix(R + 300, R + 30, springAt(t - SIT[i], 1.05, 0.72))
    const size = mix(0.2, 1, springAt(t - SIT[i], 1.6, 0.8))
    const onChair = (u: number, v: number, x: number, h: number) =>
      see(mix(at + u * size, x, fold), mix(TOP * 0.5, h, fold), mix(v * size, 0, fold))
    add(i ? 'right' : 'left', toPath(side.map((p) => onChair(p.u, p.v, p.x, p.h))))

    // Its back, a bent rail, which goes into the seat as the chair folds.
    if (fold < 0.3) {
      const away = smooth(fold / 0.3)
      const arc = (radius: number, way: 1 | -1) =>
        range(25).map((j) => {
          const a = way * (j / 24 - 0.5) * 1.02
          return onChair(s * mix(radius * Math.cos(a) - 88, 60, away), radius * Math.sin(a) * (1 - away * 0.5), s * 190, TOP - 180)
        })
      add(i ? 'backRight' : 'backLeft', toPath([...arc(266, 1), ...arc(232, -1)]))
    }

    // The place laid for it.
    const laid = springAt(t - LAID[i], 1.4, 0.62)
    if (laid <= 0 || sin < 0.012) return
    const put = (x: number, z: number) => see(s * (188 + x * laid), TOP, s * z * laid)
    const ring = (x: number, z: number, radius: number) =>
      range(40).map((j) => {
        const a = (j / 40) * 2 * Math.PI
        return put(x + Math.cos(a) * radius, z + Math.sin(a) * radius)
      })
    add('plates', toPath(ring(0, 0, 88)))
    add('rims', toPath(ring(0, 0, 60)) + toPath(ring(0, 0, 53).reverse()))
    add('glasses', toPath(ring(-122, -82, 28)))
    add('cutlery', toPath(fork.map(([x, z]) => put(x, z + 124))) + toPath(knife.map(([x, z]) => put(x, z - 120))))
  })
  return { paths, heat: 1 - smooth((t - 2.2) / 0.65), down }
}
