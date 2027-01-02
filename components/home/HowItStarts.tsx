'use client'

import { Fragment, useEffect, useRef } from 'react'
import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { cx } from './layout'
import { pull, spring } from './spring'
import { useHeroHover } from './useHeroHover'
import { useStill } from './useStill'
import HoverText from './HoverText'
import s from './howitstarts.module.css'

/**
 * "Live by tonight". Three cards hang from a string of terrace lights. A light runs along the cable, and each
 * card it reaches plays its step: the sign-up form fills itself in, the restaurant's name lands in the widget
 * code, the first booking comes in. Meanwhile the page stands still. Scrolling on, evening falls until the
 * background is the black of the pricing section.
 *
 * The section arrives as the sheet of paper of the guest list (GuestList.tsx moves it with inline styles), so
 * its first screen has to be white. Positions are in screens scrolled since it has landed.
 */

const LANDED = -0.08 // the sheet covers the screen (GROW in GuestList.tsx)
const LEFT = -0.3 // scrolling back, the story rewinds from here
const SEEN = -0.8 // before this it lies hidden behind the guest list
const READ = 1.05 // the story should be done by here
const NIGHT = { from: 1.15, to: 1.8 }

/** The story in seconds: the light's way along the four stretches of cable, and when it wakes each card. */
const RUNS = [[0.15, 0.75], [2.45, 3.1], [4.95, 5.6], [6.6, 7.3]] as const
const WAKE = [0.75, 3.1, 5.6] as const
const END = 7.5

const REST = [-5, 1.2, 5.4] // how the cards hang, in degrees

/** Where the bulbs hang along each stretch of cable, as a part of it. */
const BULBS = {
  row: [[0.3, 0.58, 0.84], [0.14, 0.32, 0.5, 0.68, 0.86], [0.14, 0.32, 0.5, 0.68, 0.86], [0.16, 0.42, 0.7]],
  one: [[0.25, 0.5, 0.75], [0.16, 0.33, 0.5, 0.67, 0.84], [0.16, 0.33, 0.5, 0.67, 0.84], [0.25, 0.5, 0.75]],
}

const UPRIGHT = '(max-aspect-ratio: 11/10)'
const SIDEWAYS = '(max-height: 500px) and (min-aspect-ratio: 11/10)'
const FRAME = 1000 / 60

// An example restaurant, and the example guest of the section above.
const OWNER = 'Anna'
const RESTAURANT = 'Bistro Linde'
const SLUG = 'bistro-linde'
const CITY = 'Utrecht'
const GUEST = 'Sanne de Vries'

type Point = readonly [number, number]

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const between = (x: number, from: number, to: number) => clamp((x - from) / (to - from))
const smooth = (x: number) => x * x * (3 - 2 * x)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blend = (a: readonly number[], b: readonly number[], t: number) => `rgb(${a.map((from, i) => Math.round(mix(from, b[i], t))).join(' ')})`

/** Text that is typed letter by letter. */
function Typed({ children }: { children: string }) {
  return (
    <span className={s.typed} data-typed="">
      {[...children].map((letter, i) => <i key={i}>{letter}</i>)}
    </span>
  )
}

function Account() {
  const t = useTranslations('home.howItStarts')
  return (
    <>
      {([['name', OWNER], ['restaurant', RESTAURANT], ['city', CITY]] as const).map(([field, value]) => (
        <div key={field} className={s.field}><small>{t(field)}</small><b><Typed>{value}</Typed></b></div>
      ))}
      <div className={s.go}><span>{t('signUp')}</span><span>{t('welcome', { name: RESTAURANT })}</span></div>
    </>
  )
}

function Website() {
  const t = useTranslations('home.howItStarts')
  return (
    <>
      <div className={s.code}>
        {'<'}<em>script</em>{'\n  src="thetafel.nl/widget.js"\n  data-restaurant="'}
        <span className={s.slot}><Typed>{SLUG}</Typed></span>
        {'">\n</'}<em>script</em>{'>'}
      </div>
      <div className={s.site}>
        <p>{RESTAURANT}</p>
        <div />
        <div />
        <span className={s.tafel}>{t('bookTable')}</span>
        <span className={s.tap} />
      </div>
    </>
  )
}

function Booking() {
  const t = useTranslations('home.howItStarts')
  return (
    <>
      <div className={s.bell}>
        <div className={s.swap}><span>{t('noBookings')}</span><span>{t('newBooking')}</span></div>
        <small>{t('now')}</small>
      </div>
      <div className={s.seat}>
        {/* A table for two seen from above, drawn the way the logo animation draws it. */}
        <svg viewBox="0 0 150 100">
          <path d="M41.8 31.3A39 39 0 0 0 41.8 68.7" />
          <path d="M108.2 31.3A39 39 0 0 1 108.2 68.7" />
          <circle cx="75" cy="50" r="27" />
          <text x="75" y="55">19:30</text>
        </svg>
      </div>
      <div className={s.who}>
        {[GUEST, t('party'), t('wishes')].map((line, i) => <span key={i} style={{ '--n': i + 1 } as React.CSSProperties}>{line}</span>)}
      </div>
    </>
  )
}

const CARDS = [
  { key: 'account', Inside: Account },
  { key: 'website', Inside: Website },
  { key: 'booking', Inside: Booking },
] as const

export default function HowItStarts() {
  const t = useTranslations('home.howItStarts')
  const locale = useLocale()
  const still = useStill()

  const trackRef = useRef<HTMLElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const inRef = useRef<HTMLDivElement>(null)
  const skyRef = useRef<HTMLDivElement>(null)
  const wireRef = useRef<HTMLCanvasElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const cardsRef = useRef<HTMLOListElement>(null)

  const split = useHeroHover(pinRef, still, locale)

  useEffect(() => {
    const track = trackRef.current
    const pin = pinRef.current
    const inner = inRef.current
    const sky = skyRef.current
    const wire = wireRef.current
    const head = headRef.current
    const list = cardsRef.current
    const pen = wire?.getContext('2d')
    if (still || !track || !pin || !inner || !sky || !wire || !head || !list || !pen) return

    const cards = [...list.children].map((element, i) => ({
      element: element as HTMLElement,
      tilt: element.querySelector<HTMLElement>('[data-tilt]')!,
      face: element.querySelector<HTMLElement>('[data-face]')!,
      picture: element.querySelector<HTMLElement>('img')!,
      typed: [...element.querySelectorAll('[data-typed]')].map((text) => [...text.children]),
      on: false,
      touched: false,
      swing: spring(REST[i]),
      drop: spring(), // the cable gives a little when its card wakes up
      tiltX: spring(),
      tiltY: spring(),
      near: spring(),
    }))
    const upright = window.matchMedia(UPRIGHT)
    const sideways = window.matchMedia(SIDEWAYS)
    const camera = spring() // on small screens the view follows the light from card to card

    let bulbs: { stretch: number; at: number; off: boolean; phase: number; swing: ReturnType<typeof spring>; glow: ReturnType<typeof spring> }[] = []
    let screen = 1
    let vw = 1
    let vh = 1
    let u = 1 // 1px on a card of 360 x 412
    let gap = 1 // from one card to the next
    let hang = 1 // how high the cable holds them
    let middle = 1 // where on the screen the camera looks
    let edge = 1 // where the cable leaves the screen
    let wasRow: boolean | null = null

    let scrolled = -9
    let time = 0
    let clock = 0
    let drift = 0 // everything that hangs sways along with the scrolling
    let active = 0
    let picked = false // by a swipe or a tap
    let mouse: { x: number; y: number; dx: number; on: Element | null } | null = null

    const isRow = () => !upright.matches && !sideways.matches
    const look = () => (isRow() ? 0 : (active - 1) * gap)

    /* ---------- The cable ---------- */

    const knots = (): Point[] => {
      const end = hang - (isRow() ? 128 : 70) * u
      return [[-edge, end], ...cards.map((card, i): Point => [(i - 1) * gap, hang + card.drop.at]), [edge, end]]
    }
    /** A point on one stretch of the cable, `at` from 0 to 1. */
    const along = (points: Point[], stretch: number, at: number): Point => {
      const [ax, ay] = points[stretch]
      const [bx, by] = points[stretch + 1]
      const sag = (stretch === 0 || stretch === 3 ? 34 : 26) * u
      const bend = (a: number, c: number, b: number) => (1 - at) ** 2 * a + 2 * at * (1 - at) * c + at * at * b
      return [bend(ax, (ax + bx) / 2, bx), bend(ay, (ay + by) / 2 + sag, by)]
    }
    const toScreen = (x: number) => x - camera.at + middle

    const glowAt = (x: number, y: number, inside: number, radius: number, stops: [number, string][]) => {
      const light = pen.createRadialGradient(x, y, inside, x, y, radius)
      stops.forEach(([at, color]) => light.addColorStop(at, color))
      pen.fillStyle = light
      pen.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
    }

    const drawBulb = (size: number, lit: number, dark: number) => {
      const center = size * 2.3
      if (lit > 0.02) {
        glowAt(0, center, size * 0.5, size * (5.2 + dark * 3), [
          [0, `rgba(255, ${mix(160, 190, dark)}, 80, ${0.6 * lit})`],
          [0.35, `rgba(255, 140, 40, ${0.24 * lit})`],
          [1, 'rgba(255, 120, 20, 0)'],
        ])
      }
      pen.fillStyle = blend([46, 28, 16], [96, 66, 40], dark)
      pen.fillRect(-1, 0, 2, size * 0.6)
      pen.beginPath()
      pen.rect(-size * 0.42, size * 0.45, size * 0.84, size * 0.95)
      pen.fill()

      pen.beginPath()
      pen.moveTo(-size * 0.4, size * 1.35)
      pen.bezierCurveTo(-size * 1.25, size * 1.9, -size * 1.05, size * 3.35, 0, size * 3.35)
      pen.bezierCurveTo(size * 1.05, size * 3.35, size * 1.25, size * 1.9, size * 0.4, size * 1.35)
      pen.closePath()
      const glass = pen.createRadialGradient(0, center, 0, 0, center, size * 1.15)
      const full = clamp(lit)
      if (lit > 0.02) {
        glass.addColorStop(0, `rgba(255, 250, 228, ${mix(0.5, 1, full)})`)
        glass.addColorStop(0.5, `rgba(255, 214, 130, ${mix(0.35, 1, full)})`)
        glass.addColorStop(1, `rgba(255, ${mix(200, 150, full)}, ${mix(150, 50, full)}, ${mix(0.4, 1, full)})`)
      } else {
        glass.addColorStop(0, 'rgba(255, 236, 212, 0.35)')
        glass.addColorStop(1, 'rgba(214, 170, 128, 0.5)')
      }
      pen.fillStyle = glass
      pen.fill()
      pen.lineWidth = 1
      pen.strokeStyle = lit > 0.4 ? 'rgba(255, 170, 70, 0.7)' : 'rgba(120, 76, 44, 0.65)'
      pen.stroke()
      pen.strokeStyle = lit > 0.3 ? '#fff' : 'rgba(120, 70, 36, 0.7)'
      pen.beginPath()
      ;[[-0.25, 1.5], [-0.2, 2.3], [0, 2], [0.2, 2.3], [0.25, 1.5]].forEach(([x, y]) => pen.lineTo(x * size, y * size))
      pen.stroke()
    }

    const drawWire = (steps: number, day: number, top: number) => {
      const points = knots()
      const dark = smooth(between(day, 0.5, 0.9))
      const thick = Math.max(1.6, 2.2 * u)
      pen.clearRect(0, 0, vw, vh)
      pen.lineCap = pen.lineJoin = 'round'
      pen.lineWidth = thick
      pen.strokeStyle = blend([46, 28, 16], [150, 110, 74], dark)
      pen.beginPath()
      for (let stretch = 0; stretch < 4; stretch++) {
        for (let i = 0; i <= 16; i++) {
          const [x, y] = along(points, stretch, i / 16)
          pen.lineTo(toScreen(x), y)
        }
      }
      pen.stroke()

      // The light: on its way along one stretch, or waiting at the card before the next.
      const next = RUNS.findIndex(([, until]) => time < until)
      const stretch = next < 0 ? RUNS.length : next
      const run = next < 0 ? 0 : smooth(between(time, RUNS[next][0], RUNS[next][1]))
      if (run > 0) {
        const [x, y] = along(points, stretch, run)
        glowAt(toScreen(x), y, 0, 46 * u, [[0, 'rgba(255, 170, 60, 0.95)'], [0.25, 'rgba(255, 125, 20, 0.5)'], [1, 'rgba(255, 110, 13, 0)']])
        pen.strokeStyle = '#ff8d34'
        pen.lineWidth = thick * 1.7
        pen.beginPath()
        for (let i = 0; i <= 10; i++) {
          const [tx, ty] = along(points, stretch, clamp(run - 0.22 + 0.022 * i))
          pen.lineTo(toScreen(tx), ty)
        }
        pen.stroke()
      }

      const size = Math.max(8.5, 10.5 * u)
      for (const bulb of bulbs) {
        const [wx, y] = along(points, bulb.stretch, bulb.at)
        const x = toScreen(wx)
        const lit = !bulb.off && (stretch > bulb.stretch || (stretch === bulb.stretch && run >= bulb.at))
        if (mouse && Math.hypot(mouse.x - x, mouse.y - top - y - size * 2) < 70) bulb.swing.speed += clamp(mouse.dx * 0.0016, -0.05, 0.05)
        for (let n = 0; n < steps; n++) {
          pull(bulb.swing, Math.sin(clock * 1.1 + bulb.phase) * 0.045 + drift * 0.5, 0.03, 0.965, 0)
          pull(bulb.glow, lit ? 1 : 0, lit ? 0.16 : 0.1, lit ? 0.74 : 0.7, 0.001)
        }
        if (x < -60 || x > vw + 60) continue
        pen.save()
        pen.translate(x, y)
        pen.rotate(-bulb.swing.at)
        drawBulb(size, clamp(bulb.glow.at, 0, 1.25), dark)
        pen.restore()
      }
    }

    /* ---------- The story ---------- */

    const type = (letters: Element[], from: number, pace: number) => {
      const reached = Math.floor((time - from) / pace)
      const last = letters.length - 1
      letters.forEach((letter, i) => {
        letter.toggleAttribute('data-there', i <= reached)
        // The cursor waits a moment after the last letter.
        letter.toggleAttribute('data-cursor', i === reached || (i === last && reached > last && reached < last + 4))
      })
    }
    const tell = () => {
      const [account, website, booking] = WAKE
      const states: Record<string, boolean>[] = [
        { on: time >= account, press: time > account + 1.28 && time < account + 1.48, sent: time > account + 1.4 },
        { on: time >= website, filled: time > website + 0.72, has: time > website + 0.95, tapped: time > website + 1.5 },
        { on: time >= booking, in: time >= booking + 0.12 },
      ]
      states.forEach((state, i) => {
        for (const [name, yes] of Object.entries(state)) cards[i].element.toggleAttribute(`data-${name}`, yes)
      })
      const [owner, restaurant, city] = cards[0].typed
      type(owner, account + 0.12, 0.06)
      type(restaurant, account + 0.4, 0.045)
      type(city, account + 0.94, 0.045)
      type(cards[1].typed[0], website + 0.12, 0.05)
      if (!picked) active = time >= booking - 0.35 ? 2 : time >= website - 0.35 ? 1 : 0
    }

    /* ---------- Everything together ---------- */

    const draw = (steps: number) => {
      const row = isRow()
      const day = mix(smooth(between(time, 1, END)) * 0.235, 1, easeInOut(between(scrolled, NIGHT.from, NIGHT.to)))
      sky.style.transform = `translateY(${(-day * 75).toFixed(3)}%)`
      head.style.setProperty('--night', `${Math.round(smooth(between(day, 0.56, 0.64)) * 100)}%`)
      drawWire(steps, day, mouse ? inner.getBoundingClientRect().top : 0)

      cards.forEach((card, i) => {
        const on = time >= WAKE[i]
        if (on && !card.on) {
          card.drop.speed += 3.2 * u
          card.swing.speed += [-0.45, -0.35, 0.45][i]
        }
        card.on = on
        const hot = mouse?.on === card.element
        const box = hot ? card.tilt.getBoundingClientRect() : null
        const mx = box && mouse ? clamp((mouse.x - box.left) / box.width) : 0.5
        const my = box && mouse ? clamp((mouse.y - box.top) / box.height) : 0.5
        if (hot && mouse && !card.touched) card.swing.speed += clamp(mouse.dx * 0.02, -0.32, 0.32)
        card.touched = hot
        const lean = REST[i] * (upright.matches ? 0.55 : 1)
        for (let n = 0; n < steps; n++) {
          pull(card.swing, lean + Math.sin(clock * 0.8 + i * 2) * 0.35 + drift * 6, 0.011, 0.972, 0)
          pull(card.drop, on ? 5 * u : 0, 0.05, 0.88, 0.01)
          pull(card.tiltX, (0.5 - my) * 12, 0.09, 0.78, 0.01)
          pull(card.tiltY, (mx - 0.5) * 15, 0.09, 0.78, 0.01)
          pull(card.near, hot ? 1 : 0, 0.1, 0.76, 0.001)
        }
        const x = (i - 1) * gap - camera.at
        const near = clamp(card.near.at)
        // On a phone held sideways the cards leave towards the headline, so they fade.
        const seen = sideways.matches ? clamp(1 + x / (gap * 0.8)) : 1
        card.element.style.transform = `translate(${(x + middle - vw / 2).toFixed(2)}px, ${(hang + card.drop.at).toFixed(2)}px) rotate(${card.swing.at.toFixed(3)}deg)`
        card.element.style.opacity = seen.toFixed(3)
        card.element.style.visibility = seen < 0.02 ? 'hidden' : ''
        card.tilt.style.transform = `rotateX(${card.tiltX.at.toFixed(2)}deg) rotateY(${card.tiltY.at.toFixed(2)}deg) scale(${(1 + card.near.at * 0.018).toFixed(4)})`
        card.picture.style.transform = `translate(${(-card.tiltY.at * 0.16).toFixed(2)}%, ${(card.tiltX.at * 0.16).toFixed(2)}%)`
        card.face.style.setProperty('--gx', `${(mix(0.2, mx, near) * 100).toFixed(1)}%`)
        card.face.style.setProperty('--gy', `${(mix(0, my, near) * 100).toFixed(1)}%`)
        card.face.style.setProperty('--near', near.toFixed(3))
      })
      for (let n = 0; n < steps; n++) pull(camera, row ? 0 : look(), 0.022, 0.84, 0.01)
      if (mouse) mouse.dx *= 0.6
    }

    /** Not the section's own box, which the guest list moves about while it is a sheet of paper. */
    const page = track.offsetParent ?? document.body
    const read = () => -(page.getBoundingClientRect().top + track.offsetTop) / screen
    /** Something hangs and sways here, so it keeps drawing for as long as the section is on the screen. */
    const visible = (at: number) => at > SEEN && at < track.offsetHeight / screen + 0.05

    let frame = 0
    let last = 0
    const tick = (now: number) => {
      // Fixed steps, so the springs feel the same on a 60 Hz and a 120 Hz screen.
      const steps = Math.min(4, Math.floor((now - last) / FRAME + 0.1))
      if (steps < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      last = Math.max(last + steps * FRAME, now - FRAME)
      const seconds = (steps * FRAME) / 1000
      const at = read()
      if (!visible(at)) {
        frame = 0
        return
      }
      const speed = clamp((at - scrolled) / seconds / 6, -1, 1)
      drift += (speed * 0.35 - drift) * 0.12
      scrolled = at
      clock += seconds

      // It plays by itself once it has landed. Whoever scrolls on gets it faster, whoever goes back rewinds it.
      if (scrolled >= LANDED && time < END) {
        const due = between(scrolled, 0, READ) * END
        time = Math.min(END, time + seconds * (time < due ? clamp(1 + (due - time) * 1.2, 1, 3.2) : 1))
      } else if (scrolled < LEFT && time > 0) {
        time = Math.max(0, time - seconds * 6)
        picked = false
      }
      tell()
      draw(steps)
      frame = requestAnimationFrame(tick)
    }
    const wake = () => {
      if (frame) return
      const at = read()
      // Coming back up from further down the page, or landing there: it has already happened.
      if (at > NIGHT.from) time = END
      if (!visible(at)) return
      scrolled = at
      last = performance.now() - FRAME
      frame = requestAnimationFrame(tick)
    }

    const measure = () => {
      const row = isRow()
      const width = cards[0].element.offsetWidth
      vw = inner.clientWidth
      vh = inner.clientHeight
      screen = pin.clientHeight
      u = width / 360
      gap = row ? Math.min(width * 1.2, (vw * 0.9 - width) / 2) : width * 1.13
      middle = vw * (sideways.matches ? 0.73 : 0.5)
      edge = gap + Math.max(vw / 2 - gap, width * 0.8) + 30
      const under = head.offsetTop + head.offsetHeight
      const height = (412 + 74) * u
      hang = sideways.matches ? 8 : row ? Math.min(under + 40 * u, vh - height - 22) : under + (vh - under - height) * 0.46
      const density = Math.min(window.devicePixelRatio || 1, 2)
      wire.width = Math.round(vw * density)
      wire.height = Math.round(vh * density)
      pen.setTransform(density, 0, 0, density, 0, 0)
      if (row !== wasRow) {
        wasRow = row
        bulbs = (row ? BULBS.row : BULBS.one).flatMap((places, stretch) => places.map((at) => ({ stretch, at })))
          .map((place, i) => ({ ...place, off: false, phase: i * 1.7, swing: spring(), glow: spring() }))
      }
      camera.at = look()
      draw(0)
      wake()
    }

    const cardAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest('[data-step]') ?? null
    const onScroll = () => {
      if (mouse) mouse.on = cardAt(mouse.x, mouse.y)
      wake()
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      mouse = { x: e.clientX, y: e.clientY, dx: mouse ? e.clientX - mouse.x : 0, on: (e.target as Element).closest('[data-step]') }
    }
    const onLeave = () => {
      mouse = null
    }

    /* A click plays a step again or switches a bulb; a swipe or a tap brings another card to the front. */
    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY }
    }
    const onCancel = () => {
      down = null
    }
    const onUp = (e: PointerEvent) => {
      const moved = down && { x: e.clientX - down.x, y: e.clientY - down.y }
      down = null
      if (!moved || time < END || scrolled < LANDED) return
      if (!isRow() && Math.abs(moved.x) > 36 && Math.abs(moved.x) > Math.abs(moved.y)) {
        picked = true
        active = clamp(active - Math.sign(moved.x), 0, 2)
        return
      }
      if (Math.hypot(moved.x, moved.y) > 10) return
      const i = cards.findIndex((card) => card.element === (e.target as Element).closest('[data-step]'))
      if (i >= 0 && !isRow() && i !== active) {
        picked = true
        active = i
      } else if (i >= 0) {
        picked = false
        time = WAKE[i] - 0.01
      } else {
        const points = knots()
        const top = inner.getBoundingClientRect().top
        const bulb = bulbs.find((one) => {
          const [x, y] = along(points, one.stretch, one.at)
          return Math.hypot(e.clientX - toScreen(x), e.clientY - top - y - 20) < 26
        })
        if (!bulb) return
        bulb.off = !bulb.off
        bulb.swing.speed += 0.05
      }
    }

    const observer = new ResizeObserver(measure)
    observer.observe(inner)
    observer.observe(head)
    observer.observe(cards[0].element)
    tell()
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    pin.addEventListener('pointermove', onMove)
    pin.addEventListener('pointerleave', onLeave)
    pin.addEventListener('pointerdown', onDown)
    pin.addEventListener('pointerup', onUp)
    pin.addEventListener('pointercancel', onCancel)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      pin.removeEventListener('pointermove', onMove)
      pin.removeEventListener('pointerleave', onLeave)
      pin.removeEventListener('pointerdown', onDown)
      pin.removeEventListener('pointerup', onUp)
      pin.removeEventListener('pointercancel', onCancel)
      for (const element of [sky, head, ...cards.flatMap((card) => [card.element, card.tilt, card.face])]) element.removeAttribute('style')
      for (const card of cards) card.picture.style.transform = ''
    }
  }, [still, locale])

  return (
    <section id="how-it-works" ref={trackRef} className={s.track} data-after-guests="" aria-labelledby="how-title">
      {/* As long as this is behind the navbar, the page there is light. */}
      <span id="how-light" className={s.light} aria-hidden="true" />
      <div ref={pinRef} className={s.pin}>
        <div ref={skyRef} className={s.sky} />
        <div ref={inRef} className={s.in}>
          <canvas ref={wireRef} className={s.wire} aria-hidden="true" />
          <div ref={headRef} className={s.head}>
            <h2 id="how-title"><HoverText split={split}>{t('title')}</HoverText></h2>
            <div className={s.sub}><HoverText split={split}>{t('sub')}</HoverText></div>
          </div>
          <ol ref={cardsRef} className={s.cards} data-testid="steps">
            {CARDS.map(({ key, Inside }, i) => (
              <li key={key} className={cx(s.card, s[key])} data-step="">
                <svg className={s.clip} viewBox="0 0 26 92" aria-hidden="true">
                  <defs>
                    <linearGradient id={`brass-${key}`}>
                      <stop stopColor="#b8651a" />
                      <stop offset="0.35" stopColor="#ffdca6" />
                      <stop offset="0.6" stopColor="#f0a04a" />
                      <stop offset="1" stopColor="#9a4a0c" />
                    </linearGradient>
                  </defs>
                  <path d="M13 0V70" stroke="#3a2414" strokeWidth="2" />
                  <rect x="5" y="64" width="16" height="24" rx="4" fill={`url(#brass-${key})`} />
                  <rect x="5" y="74" width="16" height="2" fill="#7a3c08" opacity="0.5" />
                </svg>
                <div className={s.tilt} data-tilt="">
                  <div className={s.face} data-face="">
                    <div className={s.picture}><Image src={`/images/home/steps/card${i + 1}.webp`} alt="" width={720} height={824} unoptimized /></div>
                    <h3><HoverText split={split}>{t(`${key}Title`)}</HoverText></h3>
                    <div className={s.what}><HoverText split={split}>{t(`${key}Text`)}</HoverText></div>
                    {/* An illustration of the step, which the title and text above already say. */}
                    <div className={s.glass} aria-hidden="true"><Inside /></div>
                    <div className={s.gleam} />
                  </div>
                  <div className={s.shade} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
