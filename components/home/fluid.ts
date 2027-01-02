/**
 * A small pool of liquid on a coarse grid, stirred by the cursor. Each cell knows how fast the liquid
 * moves there, how far the picture under it has been carried from its place, and how warm it is (a glow
 * that the cursor leaves behind). The picture slowly finds its way back. Distances are in cells.
 */

/** How quickly things fade, per second. */
const FADE = { speed: 1.5, carried: 0.75, warmth: 1.25 }
/** Rounds that make the liquid flow around instead of piling up; more is rounder and slower. */
const ROUNDS = 14
/** The furthest the picture is carried, as a part of the grid's width. */
export const REACH = 0.3

export type Fluid = ReturnType<typeof createFluid>

export function createFluid(nx: number, ny: number) {
  const size = nx * ny
  const make = () => new Float32Array(size)
  let [vx, vy, dx, dy, heat] = [make(), make(), make(), make(), make()]
  let [vx2, vy2, dx2, dy2, heat2] = [make(), make(), make(), make(), make()]
  const pressure = make()
  const spread = make()
  const pixels = new Uint8Array(size * 4)
  const limit = nx * REACH
  let moving = false

  /** Pushes the liquid along the line from a to b at (px, py) cells per second. */
  const stir = (ax: number, ay: number, bx: number, by: number, px: number, py: number, radius: number, warmth: number) => {
    moving = true
    const far = radius * 2.6
    const lx = bx - ax
    const ly = by - ay
    const length = lx * lx + ly * ly || 1
    const x1 = Math.min(nx - 1, Math.ceil(Math.max(ax, bx) + far))
    const y1 = Math.min(ny - 1, Math.ceil(Math.max(ay, by) + far))
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - far)); y <= y1; y++) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - far)); x <= x1; x++) {
        const t = Math.min(1, Math.max(0, ((x - ax) * lx + (y - ay) * ly) / length))
        const qx = x - ax - lx * t
        const qy = y - ay - ly * t
        const near = Math.exp(-(qx * qx + qy * qy) / (radius * radius))
        const i = y * nx + x
        vx[i] += (px - vx[i]) * near * 0.55
        vy[i] += (py - vy[i]) * near * 0.55
        heat[i] += (1 - heat[i]) * near * warmth
      }
    }
  }

  /** A tap: pushes the liquid away from one point. */
  const drop = (cx: number, cy: number, radius: number, force: number) => {
    moving = true
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const qx = x - cx
        const qy = y - cy
        const r = Math.hypot(qx, qy) / radius
        if (r > 3) continue
        const i = y * nx + x
        const near = Math.exp(-r * r)
        // Turning as it goes, because a plain push outwards is something a full pool can't do.
        vx[i] += ((qx * 0.4 - qy) / radius) * near * force
        vy[i] += ((qy * 0.4 + qx) / radius) * near * force
        heat[i] += (1 - heat[i]) * near * 0.9
      }
    }
  }

  /** Lets `dt` seconds pass. */
  const step = (dt: number) => {
    // Keep as much flowing out of every cell as flows in, which is what makes it swirl.
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1, i = y * nx + 1; x < nx - 1; x++, i++) {
        spread[i] = 0.5 * (vx[i + 1] - vx[i - 1] + vy[i + nx] - vy[i - nx])
        pressure[i] *= 0.8
      }
    }
    for (let round = 0; round < ROUNDS; round++) {
      for (let y = 1; y < ny - 1; y++) {
        for (let x = 1, i = y * nx + 1; x < nx - 1; x++, i++) {
          pressure[i] = (pressure[i - 1] + pressure[i + 1] + pressure[i - nx] + pressure[i + nx] - spread[i]) * 0.25
        }
      }
    }
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1, i = y * nx + 1; x < nx - 1; x++, i++) {
        vx[i] -= 0.5 * (pressure[i + 1] - pressure[i - 1])
        vy[i] -= 0.5 * (pressure[i + nx] - pressure[i - nx])
      }
    }

    // Everything drifts along with the liquid.
    const slow = Math.exp(-FADE.speed * dt)
    const back = Math.exp(-FADE.carried * dt)
    const cool = Math.exp(-FADE.warmth * dt)
    let most = 0
    for (let y = 0, i = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, i++) {
        const mx = vx[i] * dt
        const my = vy[i] * dt
        const sx = Math.min(nx - 1.001, Math.max(0, x - mx))
        const sy = Math.min(ny - 1.001, Math.max(0, y - my))
        const fx = sx | 0
        const fy = sy | 0
        const rx = sx - fx
        const ry = sy - fy
        const a = fy * nx + fx
        const w0 = (1 - rx) * (1 - ry)
        const w1 = rx * (1 - ry)
        const w2 = (1 - rx) * ry
        const w3 = rx * ry
        const from = (f: Float32Array) => f[a] * w0 + f[a + 1] * w1 + f[a + nx] * w2 + f[a + nx + 1] * w3
        vx2[i] = from(vx) * slow
        vy2[i] = from(vy) * slow
        dx2[i] = Math.min(limit, Math.max(-limit, (from(dx) - mx) * back))
        dy2[i] = Math.min(limit, Math.max(-limit, (from(dy) - my) * back))
        heat2[i] = from(heat) * cool
        most = Math.max(most, Math.abs(dx2[i]), Math.abs(dy2[i]), heat2[i] * 8)
      }
    }
    ;[vx, vx2, vy, vy2, dx, dx2, dy, dy2, heat, heat2] = [vx2, vx, vy2, vy, dx2, dx, dy2, dy, heat2, heat]

    if (most < 0.03) {
      moving = false
      for (const field of [vx, vy, dx, dy, heat, pressure]) field.fill(0)
    }
  }

  /** The pool as a picture: how far carried in red and green, warmth in blue. */
  const picture = () => {
    for (let i = 0, p = 0; i < size; i++, p += 4) {
      pixels[p] = 127.5 + (dx[i] / limit) * 127.5 + 0.5
      pixels[p + 1] = 127.5 + (dy[i] / limit) * 127.5 + 0.5
      pixels[p + 2] = heat[i] * 255
      pixels[p + 3] = 255
    }
    return pixels
  }

  /** False once the liquid has come to rest; the next step can then be skipped. */
  return { nx, ny, stir, drop, step, picture, moving: () => moving }
}
