/**
 * The floor behind the commission section: restaurant tables seen from above, drawn on a canvas. They
 * are barely there until the cursor passes. Then a table lights up, its chairs slide out and a label
 * shows what the guests at it would cost in fees. A wave runs over the floor on a tap and with each new card.
 */

type Box = { left: number; right: number; top: number; bottom: number }
type Point = { x: number; y: number }
type Table = Point & { chairs: number; size: number; angle: number; ink: string; light: number; rest: number }
type Wave = Point & { time: number; strength: number }
type Label = Point & { time: number; text: string }

const REACH = 210 // px around the cursor in which tables light up
/** How visible a table is: on its own, and how much the cursor adds. Low, so the text stays in charge. */
const SHOWN = { rest: 0.07, lit: 0.5 }
/** Light tables on the dark part of the background, dark ones on the white part; halfway they blend. */
const INK = { light: [255, 240, 220], dark: [150, 48, 0], from: 0.34, to: 0.56 }
const WAVE = { speed: 820, width: 95, lasts: 1.8 }
const LABEL = { lasts: 1.25, most: 7, rest: 1.6 }
const TURN = Math.PI * 2

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const smooth = (x: number) => x * x * (3 - 2 * x)
const between = (x: number, from: number, to: number) => clamp((x - from) / (to - from))

export type Floor = ReturnType<typeof createFloor>

export function createFloor(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  const family = getComputedStyle(canvas).fontFamily
  let width = 0
  let height = 0
  let tables: Table[] = []
  let waves: Wave[] = []
  let labels: Label[] = []

  /** Spreads a few tables over the floor, and none inside `quiet` (texts and cards). */
  const layout = (w: number, h: number, quiet: Box[]) => {
    width = w
    height = h
    const density = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(w * density)
    canvas.height = Math.round(h * density)
    ctx?.setTransform(density, 0, 0, density, 0, 0)
    const stepX = clamp(w / 10, 116, 170)
    const stepY = stepX * 0.86
    tables = []
    for (let row = 0, y = stepY / 2; y < h + stepY / 2; y += stepY, row++) {
      for (let column = 0, x = row % 2 ? stepX : stepX / 2; x < w + stepX / 2; x += stepX, column++) {
        const chance = Math.abs(Math.sin(row * 12.9 + column * 78.2) * 43758.5) % 1
        const at = { x: x + Math.sin(chance * 40) * stepX * 0.17, y: y + Math.cos(chance * 57) * stepX * 0.17 }
        if (quiet.some((box) => at.x > box.left - 34 && at.x < box.right + 34 && at.y > box.top - 30 && at.y < box.bottom + 30)) continue
        const mix = smooth(between(at.y / h, INK.from, INK.to))
        tables.push({
          ...at,
          ink: INK.dark.map((value, i) => Math.round(value + (INK.light[i] - value) * mix)).join(', '),
          chairs: chance < 0.3 ? 2 : chance < 0.85 ? 4 : 6,
          size: clamp(w / 1400, 0.85, 1.05),
          angle: chance * TURN,
          light: 0,
          rest: 0,
        })
      }
    }
  }

  const wave = (x: number, y: number, strength: number) => {
    waves.push({ x, y, time: 0, strength })
  }

  /** Draws one frame of `dt` seconds; returns whether anything is still moving. */
  const draw = (dt: number, cursor: Point | null, price: (guests: number) => string) => {
    if (!ctx) return false
    let busy = false
    waves = waves.filter((one) => (one.time += dt) < WAVE.lasts)
    labels = labels.filter((one) => (one.time += dt) < LABEL.lasts)
    ctx.clearRect(0, 0, width, height)
    ctx.lineCap = 'round'

    for (const table of tables) {
      let goal = 0
      if (cursor) {
        const distance = Math.hypot(table.x - cursor.x, table.y - cursor.y) / REACH
        if (distance < 1) goal = smooth(1 - distance) * 1.25
      }
      for (const one of waves) {
        const distance = Math.abs(Math.hypot(table.x - one.x, table.y - one.y) - one.time * WAVE.speed) / WAVE.width
        if (distance < 1) goal = Math.max(goal, smooth(1 - distance) * one.strength * (1 - one.time / WAVE.lasts))
      }
      goal = Math.min(goal, 1)
      const before = table.light
      // Quick to light up, slow to go out, so the cursor leaves a trail.
      table.light += (goal - table.light) * (1 - Math.exp(-dt * (goal > table.light ? 13 : 1.7)))
      if (!goal && table.light < 0.004) table.light = 0
      else busy = true
      table.rest -= dt
      const light = table.light
      if (cursor && light > 0.62 && before <= 0.62 && table.rest <= 0 && labels.length < LABEL.most) {
        table.rest = LABEL.rest
        labels.push({ x: table.x, y: table.y, time: 0, text: price(table.chairs) })
      }

      const radius = (10 + 3 * light) * table.size
      ctx.save()
      ctx.translate(table.x, table.y)
      ctx.rotate(table.angle + light * 1.2)
      ctx.strokeStyle = `rgba(${table.ink}, ${SHOWN.rest + SHOWN.lit * light})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, TURN)
      if (light > 0.02) {
        ctx.fillStyle = `rgba(${table.ink}, ${SHOWN.lit * light})`
        ctx.fill()
      }
      ctx.stroke()
      ctx.lineWidth = (3.4 + light) * table.size
      for (let i = 0; i < table.chairs; i++) {
        const angle = (i / table.chairs) * TURN
        ctx.beginPath()
        ctx.arc(0, 0, radius + (6 + 6 * light) * table.size, angle - 0.27, angle + 0.27)
        ctx.stroke()
      }
      ctx.restore()
    }

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `600 13px ${family}`
    for (const label of labels) {
      const shown = smooth(between(label.time, 0, 0.22))
      const risen = 38 * (1 - (1 - between(label.time, 0, 1)) ** 3)
      ctx.save()
      ctx.translate(label.x, Math.max(18, label.y - risen))
      ctx.scale(0.6 + 0.4 * shown, 0.6 + 0.4 * shown)
      ctx.globalAlpha = shown * (1 - smooth(between(label.time, 0.75, LABEL.lasts)))
      ctx.fillStyle = '#1b0a02'
      ctx.beginPath()
      ctx.roundRect(-20, -13, 40, 26, 13)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.fillText(label.text, 0, 1)
      ctx.restore()
    }
    return busy || waves.length > 0 || labels.length > 0
  }

  return { layout, wave, draw }
}
