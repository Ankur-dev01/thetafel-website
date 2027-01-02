'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import pill from '@/components/ui/pill.module.css'
import { useModal } from '@/components/ui/ModalContext'
import { TIER_MONTHLY_CENTS } from '@/lib/pricing/subscription'
import { useInView, rv } from './motion'
import { magnet } from './magnet'
import { pull, spring } from './spring'
import { sweep, useHeroHover } from './useHeroHover'
import { useStill } from './useStill'
import HoverText from './HoverText'
import h from './home.module.css'
import s from './pricing.module.css'
import { box, cbox, cx, type Box } from './layout'

/**
 * Pricing. The cards swing open like doors, one after the other, and the light inside their pictures comes on.
 * They never lie quite still: they float a little and a light wanders through their pictures. The card under
 * the cursor comes forward, tilts, lights up there and runs a wave through its letters, its picture moves
 * behind the glass, and the other cards make room. A tap does the same on a touch screen.
 *
 * The way out goes through the last card. Its picture is a gap of light between two walls: the other cards
 * close, that one grows until it fills the screen, and the walls slide apart. What is behind them is the real
 * next part of the page ([data-after-pricing]), which begins behind the last screen of this section.
 *
 * Positions are in screens scrolled since the section stands still. That is when its end has reached the
 * bottom of the screen, so a section that is taller than the screen (on a phone) is first read as usual.
 */

const HOLD = 0.7 // all of it just stands there, to read and to play with
const PINNED = HOLD + 1.5
const CLOSE = { from: HOLD + 0.06, to: HOLD + 0.34, step: 0.05 } // the other cards, one after the other
const TEXT = { from: HOLD + 0.05, to: HOLD + 0.22 } // the text on the last card goes
const GROW = { from: HOLD + 0.2, to: HOLD + 0.86 }
const OPEN = { from: HOLD + 0.78, to: HOLD + 1.46 }

/** The picture in the last card as a part of that card, and its shape (pricing/gate.webp). */
const GATE = { x: 0, y: 6 / 806, w: 593 / 617, h: 800 / 806, ratio: 800 / 593 }
/** The same picture with more of the scene to the left and right, for a whole screen (pricing/gate-wide.webp). Parts of GATE's width. */
const WIDE = { left: 130 / 593, width: 873 / 593 }
/** The gap between the walls as parts of that picture: left and right, and the corners of the light in it. */
const GAP = { left: 284 / 593, right: 334 / 593, topLeft: 449 / 800, topRight: 413 / 800, bottomRight: 478 / 800, bottomLeft: 465 / 800 }

/** How far the walls of the last card part under the cursor, as a part of the picture. */
const AJAR = 0.05
const TAP = 1600 // ms a card stays picked up after a tap
const DOOR_STEP = 150 // ms between two cards that open
const FRAME = 1000 / 60

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const between = (x: number, from: number, to: number) => clamp((x - from) / (to - from))
const smooth = (x: number) => x * x * (3 - 2 * x)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
/** From 0 to 1 and back, without ever standing still. */
const drift = (now: number, seconds: number, phase: number) => Math.sin((now / 1000 / seconds) * 2 * Math.PI + phase)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

const euro = (cents: number) => `€${Math.round(cents / 100)}`

type Text = { box: Box; color: string }

type CardSpec = {
  key: 'starter' | 'plus' | 'premium' | 'enterprise'
  wrap: Box
  base: [number, number]
  bg: { src: string; w: number; h: number; box: Box }
  /** The glass: the part of the picture inside the rim, and how round its corners are. */
  glass: { box: Box; round: number }
  num: Text & { value: string }
  name: Text
  price: Text
  /** "per month" caption directly under the price (none for the price-less Enterprise card). */
  note?: Text
  tags: Text
  badge?: Box
}

const CARDS: CardSpec[] = [
  {
    key: 'starter',
    wrap: { x: 54, y: 323.7, w: 312.8 },
    base: [312.8, 397.3],
    bg: { src: '/images/home/pricing-1.png', w: 626, h: 795, box: { x: 0, y: 0, w: 312.8, h: 397.3 } },
    glass: { box: { x: 0, y: 0, w: 312.8, h: 397.3 }, round: 24 },
    num: { value: '01', box: { x: 29, y: 31, fs: 17 }, color: '#aaaaaa' },
    name: { box: { x: 30, y: 65, fs: 31 }, color: '#ffffff' },
    price: { box: { x: 28, y: 104.8, fs: 62 }, color: '#ffffff' },
    note: { box: { x: 30, y: 169.5, fs: 10.5, lh: 12 }, color: '#aaaaaa' },
    tags: { box: { x: 30, y: 183.7, fs: 12, lh: 22 }, color: '#aaaaaa' },
  },
  {
    key: 'plus',
    wrap: { x: 389.8, y: 323.7, w: 312.8 },
    base: [312.8, 397.4],
    bg: { src: '/images/home/pricing-2.png', w: 626, h: 795, box: { x: 0, y: 0, w: 312.8, h: 397.4 } },
    glass: { box: { x: 0, y: 0, w: 312.8, h: 397.4 }, round: 24 },
    num: { value: '02', box: { x: 28.2, y: 23, fs: 17 }, color: '#777777' },
    name: { box: { x: 30.2, y: 58.1, fs: 31 }, color: '#111111' },
    price: { box: { x: 27.2, y: 97.8, fs: 62 }, color: '#111111' },
    note: { box: { x: 29.2, y: 163, fs: 10.5, lh: 12 }, color: '#555555' },
    tags: { box: { x: 29.2, y: 185.7, fs: 12, lh: 22 }, color: '#555555' },
  },
  {
    key: 'premium',
    wrap: { x: 725.6, y: 318, w: 321.6 },
    base: [321.6, 408.7],
    bg: { src: '/images/home/pricing-3.png', w: 714, h: 888, box: { x: -17.6, y: -18.6, w: 356.8, h: 443.9 } },
    glass: { box: { x: 0, y: 0, w: 321.6, h: 408.7 }, round: 29 },
    // #ff9a68/#c9a996 below are picked for contrast against this card's
    // background photo (pricing-3.png), not brand accents — intentionally
    // left off the --tafel-primary-* token ramp.
    num: { value: '03', box: { x: 22.4, y: 26.8, fs: 16 }, color: '#ff9a68' },
    name: { box: { x: 24.4, y: 57, fs: 29.23 }, color: '#ffffff' },
    price: { box: { x: 22.4, y: 96, fs: 58.47 }, color: '#ffffff' },
    note: { box: { x: 23.4, y: 157.5, fs: 10, lh: 11.5 }, color: '#c9a996' },
    tags: { box: { x: 23.4, y: 174.8, fs: 11.32, lh: 20.7 }, color: '#c9a996' },
    badge: { x: 174.2, y: 357.1, w: 130.3, h: 37 },
  },
  {
    key: 'enterprise',
    wrap: { x: 1070.2, y: 320.8, w: 308.7 },
    base: [308.7, 403.1],
    bg: { src: '/images/home/pricing/gate.webp', w: 1186, h: 1600, box: { x: 0, y: 3, w: 296.7, h: 400.1 } },
    glass: { box: { x: 0, y: 3, w: 296.7, h: 400.1 }, round: 24 },
    num: { value: '04', box: { x: 15.8, y: 25.9, fs: 17 }, color: '#aaaaaa' },
    name: { box: { x: 17.8, y: 53, fs: 31 }, color: '#ffffff' },
    price: { box: { x: 16.8, y: 92.7, fs: 58.47 }, color: '#ffffff' },
    tags: { box: { x: 15.8, y: 167.6, fs: 12, lh: 22 }, color: '#aaaaaa' },
  },
]
const LAST = CARDS.length - 1

/** A price whose figures roll into place like a counter. */
function Price({ cents }: { cents: number }) {
  const price = euro(cents)
  return (
    <>
      <span className={s.srOnly}>{price}</span>
      <span className={s.letters} data-hover-text="" aria-hidden="true">
        <span className={s.letter} data-letter="">€</span>
        {[...price.slice(1)].map((figure, i) => {
          const end = 10 + Number(figure) // always a whole turn, also for a 0
          return (
            <span key={i} className={cx(s.letter, s.figure)} data-letter="" style={{ '--end': end, '--n': i } as CSSProperties}>
              <span className={s.hold}>{figure}</span>
              <span className={s.reel} data-reel={end}>{Array.from({ length: end + 1 }, (_, n) => <span key={n}>{n % 10}</span>)}</span>
            </span>
          )
        })}
      </span>
    </>
  )
}

export default function Pricing() {
  const t = useTranslations('home.pricing')
  const locale = useLocale()
  const still = useStill()
  const { openModal } = useModal()
  const [titleRef, headingIn] = useInView<HTMLHeadingElement>()

  const trackRef = useRef<HTMLElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const footRef = useRef<HTMLDivElement>(null)
  const exitRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const split = useHeroHover(pinRef, still, locale)

  useEffect(() => {
    const button = buttonRef.current
    return still || !button ? undefined : magnet(button)
  }, [still])

  useEffect(() => {
    const track = trackRef.current
    const pin = pinRef.current
    const head = headingRef.current
    const grid = gridRef.current
    const foot = footRef.current
    const exit = exitRef.current
    const next = document.querySelector<HTMLElement>('[data-after-pricing]')
    if (still || !track || !pin || !head || !grid || !foot || !exit || !next) return
    const [gate, glow, light] = [...exit.children] as HTMLElement[]
    const [gap, leftWall, rightWall] = [...gate.children] as HTMLElement[]
    const tone = next.querySelector<HTMLElement>('[data-tone]')

    const cards = [...grid.children].map((element) => ({
      element: element as HTMLElement,
      card: element.firstElementChild as HTMLElement,
      lit: element.querySelector<HTMLElement>('[data-lit]')!,
      inside: element.querySelector<HTMLElement>('[data-inside]')!,
      edge: element.querySelector<HTMLElement>('[data-edge]')!,
      reels: [...element.querySelectorAll<HTMLElement>('[data-reel]')],
      rolledAt: 0,
      open: false,
      door: spring(),
      tiltX: spring(),
      tiltY: spring(),
      lift: spring(),
      away: spring(), // makes room for the card that is picked up
      back: spring(), // and steps back into the dark
      lightX: spring(0.5),
      lightY: spring(0.5),
      near: spring(),
    }))

    let vw = 1
    let screen = 1
    let tall = 1 // height of the section itself
    let row = true
    let from = { x: 0, y: 0, w: 1 } // the picture of the last card, seen from the screen once the section stands still
    let full = { x: 0, y: 0, w: 1 } // and when it fills the screen
    let scrolled = -9
    let scrolledAt = -1e4
    let openedAt = 0
    let landed = false
    let tapped = 0 // the timer that puts a tapped card down again
    let mouse: { x: number; y: number; on: Element | null } | null = null

    /* ---------- The way out ---------- */

    const drawExit = () => {
      const grow = easeInOut(between(scrolled, GROW.from, GROW.to))
      const part = between(scrolled, OPEN.from, OPEN.to)
      const open = part * part * (1.6 - 0.6 * part)
      exit.style.visibility = scrolled > GROW.from && scrolled < PINNED ? 'visible' : 'hidden'

      // The picture, and a step closer to the gap while the walls part.
      const closer = 1 + open * 0.3
      const width = from.w * (full.w / from.w) ** grow * closer
      const height = width * GATE.ratio
      const middle = (GAP.left + GAP.right) / 2
      const level = (GAP.topLeft + GAP.bottomRight) / 2
      const fromX = from.x + from.w * middle
      const fromY = from.y + from.w * GATE.ratio * level
      const x = mix(fromX, vw / 2, grow) - width * middle
      const y = mix(fromY, screen / 2, grow) - height * level
      const gapLeft = x + width * GAP.left
      const gapRight = x + width * GAP.right
      const left = mix(gapLeft, -4, open)
      const right = mix(gapRight, vw + 4, open)
      gate.style.transform = `translate(${(x - width * WIDE.left).toFixed(2)}px, ${y.toFixed(2)}px) scale(${(width / full.w).toFixed(5)})`
      // The card itself opens up, round corners and all, until it is the screen. Seen from the picture:
      const zoom = width / full.w
      const inset = (at: number) => `${Math.max(0, at / zoom).toFixed(1)}px`
      const atLeft = x - width * WIDE.left
      gate.style.clipPath = grow === 1
        ? ''
        : `inset(${inset(mix(from.y, 0, grow) - y)} ${inset(atLeft + width * WIDE.width - mix(from.x + from.w, vw, grow))} ${inset(y + height - mix(from.y + from.w * GATE.ratio, screen, grow))} ${inset(mix(from.x, 0, grow) - atLeft)} round ${inset(from.w * 0.081 * (1 - grow) ** 0.5)})`
      // What is seen between the walls gets wider with them, or their old edges would stay behind.
      gap.style.transform = `translateX(${(((left + right - gapLeft - gapRight) / 2) / zoom).toFixed(2)}px) scaleX(${((right - left) / (gapRight - gapLeft) * 1.06).toFixed(4)})`
      leftWall.style.transform = `translateX(${(((left - gapLeft) * full.w) / width).toFixed(2)}px)`
      rightWall.style.transform = `translateX(${(((right - gapRight) * full.w) / width).toFixed(2)}px)`

      // The light in the gap reaches the floor and the sky first, then it gets wider.
      const reach = smooth(between(part, 0, 0.45))
      const corner = (at: number, to: number) => mix(y + height * at, to, reach)
      const shape: [number, number][] = [
        [left, corner(GAP.topLeft, -screen * 0.1)],
        [right, corner(GAP.topRight, -screen * 0.1)],
        [right, corner(GAP.bottomRight, screen * 1.1)],
        [left, corner(GAP.bottomLeft, screen * 1.1)],
      ]
      const polygon = (place: (point: [number, number]) => [number, number]) =>
        `polygon(${shape.map((point) => place(point).map((n) => `${n.toFixed(1)}px`).join(' ')).join(', ')})`
      light.style.clipPath = polygon((point) => point)
      light.style.opacity = `${between(part, 0, 0.1)}`
      glow.style.opacity = `${smooth(between(grow, 0.3, 1)) * 0.55 + between(part, 0, 0.3) * 0.45}`
      glow.style.transform = `translate(${((left + right) / 2).toFixed(1)}px, ${(screen / 2).toFixed(1)}px) scale(${(mix(0.35, 1, grow) + (right - left) / vw).toFixed(3)}, ${(mix(0.3, 0.9, grow) + reach * 0.9).toFixed(3)})`

      // The next part of the page stands behind the walls.
      tone?.toggleAttribute('hidden', scrolled < PINNED && part < 0.55)
      if (scrolled >= PINNED) {
        next.style.opacity = next.style.transform = next.style.clipPath = next.style.pointerEvents = next.style.boxShadow = ''
        if (!landed) {
          landed = true
          const title = next.querySelector('h2')
          if (title && scrolled < PINNED + 0.3) sweep(title)
        }
        return
      }
      if (scrolled < OPEN.from) landed = false
      next.style.pointerEvents = 'none'
      next.style.boxShadow = `0 ${(screen * 0.2).toFixed(0)}px #000` // it ends in black, also where it is still too small for the screen
      if (part === 0) {
        next.style.opacity = '0'
        next.style.transform = next.style.clipPath = ''
        return
      }
      const size = mix(0.84, 1, smooth(part))
      const nextX = (vw * (1 - size)) / 2
      const above = (PINNED - scrolled) * screen // it still has this far to scroll
      next.style.transform = `translate(${nextX.toFixed(2)}px, ${(-above).toFixed(2)}px) scale(${size.toFixed(5)})`
      next.style.clipPath = polygon(([px, py]) => [(px - nextX) / size, py / size])
      next.style.opacity = `${between(part, 0.16, 0.5)}`
    }

    /* ---------- The cards ---------- */

    /** Only while the section is on the screen do the cards float. */
    const onScreen = () => {
      const bounds = track.getBoundingClientRect()
      return bounds.top < screen * 1.1 && bounds.bottom > 0
    }

    const roll = (one: (typeof cards)[number], now: number) => {
      if (now - one.rolledAt < 1700) return
      one.rolledAt = now
      one.reels.forEach((reel, i) => {
        const end = Number(reel.dataset.reel)
        reel.animate([{ transform: `translateY(${10 - end}em)` }, { transform: `translateY(${-end}em)` }], { duration: 1100 + i * 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
      })
    }

    const draw = (steps: number, now: number) => {
      let busy = false
      const move = (...args: Parameters<typeof pull>) => {
        for (let n = 0; n < steps; n++) busy = pull(...args) || busy
      }
      const over = mouse && scrolled < CLOSE.from ? cards.findIndex((one) => one.element === mouse?.on) : -1
      const away = smooth(between(scrolled, CLOSE.from, CLOSE.to))
      head.style.opacity = foot.style.opacity = away ? `${1 - away}` : ''
      head.style.translate = away ? `0 ${(-away * 40).toFixed(1)}px` : ''
      foot.style.translate = away ? `0 ${(away * 40).toFixed(1)}px` : ''
      // Far away keyboards and cursors should not find what cannot be seen.
      foot.style.visibility = away === 1 ? 'hidden' : ''
      pin.toggleAttribute('data-asleep', away > 0)
      const calm = 1 - between(scrolled, HOLD - 0.15, CLOSE.from) // they stop floating before they close

      cards.forEach((one, i) => {
        // A card opens as soon as it is well on the screen, and never two at the same time.
        const top = one.element.getBoundingClientRect().top
        if (!one.open && top < screen * 0.8 && now - openedAt > DOOR_STEP) {
          one.open = true
          one.rolledAt = now
          openedAt = now
          one.element.removeAttribute('data-dark')
        } else if (one.open && top > screen * 1.05) {
          one.open = false
          one.element.setAttribute('data-dark', '')
        }
        if (!one.open && top < screen * 0.8) busy = true

        const hot = over === i && one.open
        const bounds = hot ? one.element.getBoundingClientRect() : null
        const mx = bounds && mouse ? clamp((mouse.x - bounds.left) / bounds.width) : 0.5
        const my = bounds && mouse ? clamp((mouse.y - bounds.top) / bounds.height) : 0.5
        move(one.door, one.open ? 1 : 0, 0.022, 0.87, 0.0005)
        move(one.tiltX, (0.5 - my) * 24, 0.09, 0.78, 0.01)
        move(one.tiltY, (mx - 0.5) * 32, 0.09, 0.78, 0.01)
        move(one.lift, hot ? 1 : 0, 0.09, 0.76, 0.001)
        move(one.away, row && over >= 0 && !hot ? Math.sign(i - over) : 0, 0.07, 0.78, 0.001)
        move(one.back, over >= 0 && !hot ? 1 : 0, 0.07, 0.78, 0.001)
        move(one.lightX, hot ? mx : 0.5, 0.14, 0.72, 0.001)
        move(one.lightY, hot ? my : 0.5, 0.14, 0.72, 0.001)
        move(one.near, hot ? 1 : 0, 0.1, 0.76, 0.001)

        // Like a door on its left post. On the way out they close again, except for the last one.
        const shut = i === LAST ? 0 : smooth(between(scrolled, CLOSE.from + i * CLOSE.step, CLOSE.to + i * CLOSE.step))
        const door = one.door.at * (1 - shut)
        const width = one.element.offsetWidth
        const lift = one.lift.at
        const near = clamp(one.near.at)
        const float = calm * smooth(door > 0 ? Math.min(1, door) : 0) * (1 - near * 0.8)
        const up = float * drift(now, 6.4, -i * 1.1) * 0.02 - lift * 0.05
        const nod = one.tiltX.at + float * drift(now, 7.9, i * 1.7) * 2.2
        const turn = one.tiltY.at + one.away.at * 7 + float * drift(now, 9.3, 1 - i * 1.3) * 4.5
        one.card.style.transform =
          `perspective(${(width * 3.4).toFixed(0)}px) translate3d(${(one.away.at * width * 0.055).toFixed(2)}px, ${(up * width).toFixed(2)}px, ${((lift * (row ? 0.3 : 0.14) - one.back.at * 0.16) * width).toFixed(1)}px) ` +
          `translateX(-50%) rotateY(${((door - 1) * 104).toFixed(2)}deg) translateX(50%) rotateX(${nod.toFixed(2)}deg) rotateY(${turn.toFixed(2)}deg)`
        one.element.style.zIndex = lift > 0.05 ? '2' : ''
        one.card.style.setProperty('--lift', clamp(lift).toFixed(3))
        one.card.style.setProperty('--deep', clamp(door * 2 - 1).toFixed(3))
        // The last one is now the picture that grows (drawExit).
        one.card.style.opacity = i === LAST && scrolled > GROW.from ? '0' : `${(clamp(door * 5) * (1 - clamp(one.back.at) * 0.45)).toFixed(3)}`

        // The picture moves behind the glass, against the cursor, and in the last one the walls part.
        const shift = (at: number) => ((0.5 - at) * 9 * near).toFixed(2)
        one.inside.style.transform = `translate(${shift(one.lightX.at)}%, ${shift(one.lightY.at)}%) scale(${(1.001 + near * 0.13 + float * 0.02 * (1 + drift(now, 8.3, i))).toFixed(4)})`
        if (i === LAST) one.card.style.setProperty('--ajar', (near * AJAR).toFixed(4))

        // The light in it is where the cursor is, and otherwise wanders about.
        const wander = float * (0.5 + 0.3 * drift(now, 5.3, i * 2.1))
        const lx = `${(mix(0.5 + 0.42 * drift(now, 11, i * 1.9), one.lightX.at, near) * 100).toFixed(1)}%`
        const ly = `${(mix(0.55 + 0.4 * drift(now, 7.3, i * 2.7), one.lightY.at, near) * 100).toFixed(1)}%`
        one.lit.style.opacity = Math.max(near, wander).toFixed(3)
        one.edge.style.opacity = near.toFixed(3)
        one.card.style.setProperty('--lx', lx)
        one.card.style.setProperty('--ly', ly)
      })
      const last = cards[LAST].element
      last.style.setProperty('--text', `${1 - between(scrolled, TEXT.from, TEXT.to)}`)
      drawExit()
      return busy || (calm > 0 && onScreen())
    }

    /* ---------- Running it ---------- */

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
      frame = draw(steps, now) || now - scrolledAt < 120 ? requestAnimationFrame(tick) : 0
    }
    const wake = () => {
      if (frame) return
      last = performance.now() - FRAME
      frame = requestAnimationFrame(tick)
    }
    const read = () => {
      const to = clamp((-track.getBoundingClientRect().top - (tall - screen)) / screen, -(tall / screen) - 0.2, PINNED + 0.5)
      if (to === scrolled) return false // elsewhere on the page, or not moved
      scrolled = to
      scrolledAt = performance.now()
      return true
    }
    const onScroll = () => {
      if (!read()) return
      if (mouse) mouse.on = document.elementFromPoint(mouse.x, mouse.y)?.closest('[data-plan]') ?? null
      // At once, not a frame later: the next section must never be seen out of its place.
      draw(0, performance.now())
      wake()
    }
    const measure = () => {
      vw = pin.clientWidth
      screen = exit.offsetHeight
      tall = pin.offsetHeight
      track.style.setProperty('--tall', `${tall}px`)
      row = cards[0].element.offsetTop < cards[LAST].element.offsetTop + 40 && cards[LAST].element.offsetTop < cards[0].element.offsetTop + 40
      let x = 0
      let y = 0
      for (let element: HTMLElement | null = cards[LAST].element; element && element !== pin; element = element.offsetParent as HTMLElement | null) {
        x += element.offsetLeft
        y += element.offsetTop
      }
      const width = cards[LAST].element.offsetWidth
      const height = cards[LAST].element.offsetHeight
      from = { x: x + GATE.x * width, y: y - (tall - screen) + GATE.y * height, w: width * GATE.w }
      // Large enough to fill the screen with the gap in the middle of it.
      const middle = (GAP.left + GAP.right) / 2
      const aside = Math.min(middle + WIDE.left, WIDE.width - WIDE.left - middle)
      const level = (GAP.topLeft + GAP.bottomRight) / 2
      full = { x: 0, y: 0, w: Math.max(vw / 2 / aside, screen / 2 / Math.min(level, 1 - level) / GATE.ratio) * 1.02 }
      gate.style.width = `${full.w * WIDE.width}px`
      gate.style.height = `${full.w * GATE.ratio}px`
      read()
      draw(0, performance.now())
      wake()
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pick(e, (e.target as Element).closest('[data-plan]'))
    }
    /** The card under the cursor: its figures roll and a wave runs through its letters. */
    const pick = (e: PointerEvent, on: Element | null) => {
      const one = on !== mouse?.on && cards.find((card) => card.element === on)
      if (one && one.open && scrolled < CLOSE.from) {
        roll(one, performance.now())
        sweep(one.element)
      }
      mouse = { x: e.clientX, y: e.clientY, on }
      wake()
    }
    const onTap = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return
      const on = (e.target as Element).closest('[data-plan]')
      if (!on) return
      pick(e, on)
      window.clearTimeout(tapped)
      tapped = window.setTimeout(onLeave, TAP)
    }
    const onLeave = (e?: PointerEvent) => {
      if (e && e.pointerType !== 'mouse') return
      mouse = null
      wake()
    }

    cards.forEach((one) => one.element.setAttribute('data-dark', ''))
    // The large picture is fetched two screens before this section comes up.
    const coming = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      track.setAttribute('data-near', '')
      coming.disconnect()
    }, { rootMargin: '200% 0px' })
    coming.observe(track)
    const observer = new ResizeObserver(measure)
    observer.observe(pin)
    observer.observe(exit)
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    pin.addEventListener('pointermove', onMove)
    pin.addEventListener('pointerleave', onLeave)
    pin.addEventListener('click', onTap)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(tapped)
      observer.disconnect()
      coming.disconnect()
      window.removeEventListener('scroll', onScroll)
      pin.removeEventListener('pointermove', onMove)
      pin.removeEventListener('pointerleave', onLeave)
      pin.removeEventListener('click', onTap)
      track.style.removeProperty('--tall')
      head.style.opacity = head.style.translate = foot.style.opacity = foot.style.translate = foot.style.visibility = ''
      pin.removeAttribute('data-asleep')
      tone?.removeAttribute('hidden')
      for (const element of [exit, gate, glow, light, gap, leftWall, rightWall, next]) element.removeAttribute('style')
      for (const one of cards) {
        one.element.removeAttribute('data-dark')
        one.element.style.removeProperty('--text')
        one.element.style.zIndex = ''
        one.card.style.transform = one.card.style.opacity = one.inside.style.transform = one.lit.style.opacity = one.edge.style.opacity = ''
        for (const name of ['--deep', '--lift', '--ajar', '--lx', '--ly']) one.card.style.removeProperty(name)
      }
    }
  }, [still, locale])

  const text = (value: string) => <HoverText split={split}>{value}</HoverText>
  const small = (value: string) => <HoverText split={split} small>{value}</HoverText>

  return (
    <section ref={trackRef} id="pricing" className={s.track}>
      <span id="proof" className={h.anchor} aria-hidden="true" />
      <div ref={pinRef} className={s.pin}>
        <div className={cx(h.stage, s.stage)}>
          <div ref={headingRef}>
            <p
              className={cx(h.abs, h.t, h.pricingEyebrow, h.rv, headingIn && h.rvIn)}
              style={box({ x: 220, y: 94.4, w: 1000, fs: 19.3 }, rv({ ty: 16 }))}
            >
              {text(t('eyebrow'))}
            </p>
            <h2
              ref={titleRef}
              className={cx(h.abs, h.t, h.pricingTitle, s.title, h.rv, headingIn && h.rvIn)}
              style={box({ x: 220, y: 124.8, w: 1000, fs: 82 }, rv({ ty: 24, delay: 80 }))}
            >
              <span>{text(t('title'))}</span> <span className={h.accentPrice}>{text(`${euro(TIER_MONTHLY_CENTS.starter)}.`)}</span>
            </h2>
            <div
              className={cx(h.abs, h.t, h.pricingSub, h.rv, headingIn && h.rvIn)}
              style={box({ x: 220, y: 223.7, w: 1000, fs: 24 }, rv({ ty: 18, delay: 160 }))}
            >
              {text(t('sub'))}
            </div>
          </div>

          <div ref={gridRef} className={cx(h.abs, h.priceGrid)} style={box({ x: 0, y: 0, w: 1440, h: 900 })} data-testid="plans">
            {CARDS.map((card) => {
              const picture = (
                <Image
                  src={card.bg.src}
                  alt=""
                  width={card.bg.w}
                  height={card.bg.h}
                  sizes="(max-width: 1199px) 50vw, 360px"
                />
              )
              const behind = { ...card.bg.box, x: (card.bg.box.x ?? 0) - (card.glass.box.x ?? 0), y: (card.bg.box.y ?? 0) - (card.glass.box.y ?? 0) }
              return (
                <div key={card.key} className={cx(h.abs, h.priceWrap, s.plan, s[card.key])} style={box(card.wrap)} data-plan="">
                  <div
                    className={cx(h.priceCard, s.card)}
                    style={{ '--base': card.base[0], '--ar': `${card.base[0]} / ${card.base[1]}` } as CSSProperties}
                  >
                    {/* The rim; the last card has none that is worth keeping. */}
                    {card.key !== 'enterprise' && <div className={cx(h.ca, s.picture)} style={cbox(card.bg.box)}>{picture}</div>}
                    <div className={cx(h.ca, s.glass)} style={cbox(card.glass.box, { '--round': card.glass.round } as CSSProperties)}>
                      <div className={s.inside} data-inside="">
                        <div className={cx(h.ca, s.picture)} style={cbox(behind)}>{picture}</div>
                        {/* The same picture with its light turned up, seen only where the light is. */}
                        <div className={cx(h.ca, s.lit)} style={cbox(behind)} data-lit="">{picture}</div>
                        {card.key === 'enterprise' && <><div className={s.gapAjar} /><div className={s.leftAjar} /><div className={s.rightAjar} /></>}
                      </div>
                    </div>
                    <div className={cx(h.ca, s.edge)} style={cbox(card.glass.box, { '--round': card.glass.round } as CSSProperties)} data-edge="" />
                    {card.key === 'premium' && <div className={s.ring}><div /></div>}
                    <p className={cx(h.ca, h.ct, h.priceNum, s.text)} style={cbox(card.num.box, { color: card.num.color })}>
                      {small(card.num.value)}
                    </p>
                    <h3 className={cx(h.ca, h.ct, h.priceName, s.text)} style={cbox(card.name.box, { color: card.name.color })}>
                      {text(t(card.key))}
                    </h3>
                    <p className={cx(h.ca, h.ct, h.pricePrice, s.text, s.price)} style={cbox(card.price.box, { color: card.price.color })}>
                      {card.key === 'enterprise' ? text(t('custom')) : <Price cents={TIER_MONTHLY_CENTS[card.key]} />}
                    </p>
                    {card.note && (
                      <p className={cx(h.ca, h.ct, h.priceNote, s.text)} style={cbox(card.note.box, { color: card.note.color })} data-testid={`price-note-${card.key}`}>
                        {small(t('priceNote'))}
                      </p>
                    )}
                    <p className={cx(h.ca, h.ct, h.priceTags, s.text)} style={cbox(card.tags.box, { color: card.tags.color })}>
                      {small(t(`${card.key}Tag1`))} {small(t(`${card.key}Tag2`))}
                    </p>
                    {card.badge && <span className={cx(h.ca, h.priceBadge, s.badge)} style={cbox(card.badge)}>{small(t('mostPopular'))}</span>}
                  </div>
                </div>
              )
            })}
          </div>

          <div ref={footRef} className={cx(h.abs, h.pricingFoot)} style={box({ x: 0, y: 0, w: 1440, h: 900 })}>
            <div className={cx(h.abs, h.t, h.pricingNote)} style={box({ x: 71, y: 776.3, w: 240, fs: 20, lh: 24 })}>
              {text(t('ownData1'))} {text(t('ownData2'))}
            </div>
            <div className={cx(h.abs, s.button)} style={box({ x: 585, y: 763, w: 271, h: 72 })}>
              <button ref={buttonRef} type="button" onClick={openModal} className={cx(pill.btn, pill.fill, pill.toWhite, h.seeAll, s.seeAll)}>
                <span className={pill.roll} data-x={t('seeAll')}>{t('seeAll')}</span>
              </button>
            </div>
            <div className={cx(h.abs, h.t, h.pricingNote, h.pricingNoteRight)} style={box({ x: 1138, y: 776.3, w: 240, fs: 20, lh: 24 })}>
              {text(t('rules1'))} {text(t('rules2'))}
            </div>
          </div>
        </div>

        <div ref={exitRef} className={s.exit} aria-hidden="true">
          <div className={s.gate}>
            <div className={s.gap} />
            <div className={s.leftWall} />
            <div className={s.rightWall} />
          </div>
          <div className={s.glow} />
          <div className={s.light} />
        </div>
      </div>
    </section>
  )
}
