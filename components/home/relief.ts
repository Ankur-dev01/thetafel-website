/**
 * Drawings with thickness, for the 3D scene of cloche.ts: the answers that are served on the plate, and the fork
 * and knife beside it. Each is drawn flat in white on black first; inflate() then works out how high a drop of
 * glaze in exactly that shape would stand.
 */

export type Relief = {
  drawing: HTMLCanvasElement
  /** The height of every cell, in the same unit as `width`, row by row from the top. */
  heights: Float32Array
  columns: number
  rows: number
}

/** How much of the scene a drawing covers, in plate radii. */
export const DISH_SIZE = 1.6
export const CUTLERY_SIZE = { width: 0.5, height: 2 }

const DISH = { pixels: 1024, cells: 512 }
const CUTLERY = { pixels: 256, cells: 256 }

const sheet = (width: number, height: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) throw new Error('No 2D canvas')
  pen.fillStyle = '#000'
  pen.fillRect(0, 0, width, height)
  pen.fillStyle = pen.strokeStyle = '#fff'
  return { canvas, pen }
}

/** The shape of a drop: a film that bulges between its edges. `width` is the width of the drawing in the scene. */
function inflate(drawing: HTMLCanvasElement, columns: number, width: number): Relief {
  const rows = Math.round((columns * drawing.height) / drawing.width)
  const { pen } = sheet(columns, rows)
  pen.drawImage(drawing, 0, 0, columns, rows)
  const pixels = pen.getImageData(0, 0, columns, rows).data
  const inside: number[] = []
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < columns - 1; x++) if (pixels[(y * columns + x) * 4] > 8) inside.push(y * columns + x)
  }
  const film = new Float32Array(columns * rows)
  const cover = Float32Array.from(inside, (i) => pixels[i * 4] / 1020)
  for (let round = 0; round < 90; round++) {
    for (let k = 0; k < inside.length; k++) {
      const i = inside[k]
      film[i] += 1.86 * (cover[k] * (film[i - 1] + film[i + 1] + film[i - columns] + film[i + columns] + 1) - film[i])
    }
  }
  const cell = width / columns
  let heights = new Float32Array(film.length)
  for (const i of inside) heights[i] = Math.sqrt(2 * film[i]) * cell
  // The cells are coarse: smooth their steps away.
  for (const next of [1, columns, 1, columns, 1, columns]) {
    const smoothed = new Float32Array(heights.length)
    for (let i = next; i < heights.length - next; i++) smoothed[i] = 0.5 * heights[i] + 0.25 * (heights[i - next] + heights[i + next])
    heights = smoothed
  }
  return { drawing, heights, columns, rows }
}

/** The ways to break a text into `count` lines. */
function breaks(words: string[], count: number): string[][] {
  if (count === 1) return [[words.join(' ')]]
  return words.slice(count - 1).flatMap((_, i) => breaks(words.slice(i + 1), count - 1).map((rest) => [words.slice(0, i + 1).join(' '), ...rest]))
}

/** A short text in letters of glaze, as large as the plate allows, with a few drops beside it. */
export function serveText(text: string, font: string, turn: number): Relief {
  const { canvas, pen } = sheet(DISH.pixels, DISH.pixels)
  const unit = DISH.pixels / DISH_SIZE
  const middle = DISH.pixels / 2
  const words = text.split(/\s+/).filter(Boolean)
  const LINE = 0.98
  const PROBE = 100
  pen.font = `600 ${PROBE}px ${font}`
  pen.letterSpacing = '-1px'
  let best = { size: 0, lines: [text] }
  for (let count = 1; count <= Math.min(3, words.length); count++) {
    for (const lines of breaks(words, count)) {
      // Every line has to fit in the round of the plate at its own height.
      const size = Math.min(0.45, ...lines.map((words, i) => {
        const wide = pen.measureText(words).width / PROBE / 2
        const high = Math.abs(i - (count - 1) / 2) * LINE + 0.33
        return 0.65 / Math.hypot(wide, high)
      }))
      if (size > best.size * 1.04) best = { size, lines }
    }
  }
  pen.font = `600 ${best.size * unit}px ${font}`
  pen.letterSpacing = `${-0.01 * best.size * unit}px`
  pen.textAlign = 'center'
  pen.textBaseline = 'alphabetic'
  best.lines.forEach((line, i) => pen.fillText(line, middle, middle + ((i - (best.lines.length - 1) / 2) * LINE + 0.34) * best.size * unit))

  // Drops along the edge of the well, smaller and smaller.
  ;[0.032, 0.026, 0.02, 0.0145, 0.01].forEach((radius, i) => {
    const angle = turn + i * 0.15 - i * i * 0.008
    pen.beginPath()
    pen.arc(middle + Math.cos(angle) * 0.67 * unit, middle + Math.sin(angle) * 0.67 * unit, radius * unit, 0, 7)
    pen.fill()
  })
  return inflate(canvas, DISH.cells, DISH_SIZE)
}

function cutlery(draw: (pen: CanvasRenderingContext2D) => void): Relief {
  const { canvas, pen } = sheet(CUTLERY.pixels, CUTLERY.pixels * (CUTLERY_SIZE.height / CUTLERY_SIZE.width))
  const unit = CUTLERY.pixels / CUTLERY_SIZE.width
  pen.setTransform(unit, 0, 0, unit, canvas.width / 2, canvas.height / 2)
  pen.lineCap = pen.lineJoin = 'round'
  draw(pen)
  return inflate(canvas, CUTLERY.cells, CUTLERY_SIZE.width)
}

export const layFork = () => cutlery((pen) => {
  pen.lineWidth = 0.03
  for (const x of [-0.0825, -0.0275, 0.0275, 0.0825]) {
    pen.beginPath()
    pen.moveTo(x * 0.98, -0.93)
    pen.lineTo(x, -0.5)
    pen.stroke()
  }
  pen.beginPath()
  pen.moveTo(-0.0975, -0.56)
  pen.bezierCurveTo(-0.099, -0.36, -0.026, -0.34, -0.021, -0.2)
  pen.bezierCurveTo(-0.018, 0.05, -0.03, 0.4, -0.046, 0.84)
  pen.bezierCurveTo(-0.046, 0.96, 0.046, 0.96, 0.046, 0.84)
  pen.bezierCurveTo(0.03, 0.4, 0.018, 0.05, 0.021, -0.2)
  pen.bezierCurveTo(0.026, -0.34, 0.099, -0.36, 0.0975, -0.56)
  pen.closePath()
  pen.fill()
})

export const layKnife = () => cutlery((pen) => {
  pen.beginPath()
  pen.moveTo(0.036, -0.06)
  pen.lineTo(0.04, -0.93)
  pen.bezierCurveTo(-0.03, -0.9, -0.064, -0.72, -0.062, -0.5)
  pen.lineTo(-0.056, -0.14)
  pen.bezierCurveTo(-0.055, -0.09, -0.028, -0.09, -0.027, -0.05)
  pen.bezierCurveTo(-0.03, 0.3, -0.036, 0.6, -0.044, 0.86)
  pen.bezierCurveTo(-0.044, 0.97, 0.05, 0.97, 0.05, 0.86)
  pen.bezierCurveTo(0.044, 0.6, 0.038, 0.3, 0.036, -0.06)
  pen.closePath()
  pen.fill()
})
