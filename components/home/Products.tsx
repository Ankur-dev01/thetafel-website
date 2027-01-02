'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { cx } from './layout'
import { pull, spring } from './spring'
import { useHeroHover } from './useHeroHover'
import { useStill } from './useStill'
import HoverText from './HoverText'
import ProductCard, { PRODUCTS } from './ProductCard'
import LogoMotion, { type LogoMotionHandle } from '../brand/LogoMotion'
import type { LogoPose } from '../brand/logoMotion'
import s from './products.module.css'

/**
 * The products section, one pinned scene. Six cards lie in a fan under the headline; scrolling unfolds
 * them into a row and slides it along, and then the last card, which is dark, opens into a dark room where
 * the logo plays its animation: a table for two that turns into the logo. It plays by itself, at its own
 * pace, and back again when the card closes. A click, a drag, the names and the arrow keys all simply scroll
 * to a card. With reduced motion the CSS makes it a plain grid and none of this runs.
 *
 * The scene starts behind the hero scene, which ends on a copy of this section as it is at scroll 0 (see
 * Commission.tsx). So everything that is moved here is moved with inline styles, which the copy follows.
 *
 * All positions are in screens scrolled.
 */
const LAST = PRODUCTS.length - 1
const FAN = { from: 0.08, to: 0.95 } // the fan unfolds
const FIRST = 1 // the first card is in front
const STEP = 0.6 // scrolling per card
const OPEN = { from: FIRST + LAST * STEP + 0.3, to: FIRST + LAST * STEP + 1.3 } // the last card opens
const LOGO = OPEN.to - 0.14 // the logo starts
const END = OPEN.to + 0.9 // the page stands still while it plays

const FRAME = 1000 / 60
const RIDE = 2.6 // seconds

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const between = (x: number, from: number, to: number) => clamp((x - from) / (to - from))
const smooth = (x: number) => x * x * (3 - 2 * x)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * The first view: where each card lies below the text, which ends at `top`. All of them in one bow, or on
 * an upright screen in two bows of three, so that every title can be read. The cards together are about as
 * wide as the headline and keep well clear of the sides, and a little less of the room that is left goes
 * above them than below, so that they belong to the text.
 */
function layFan(vw: number, vh: number, top: number, w: number, h: number, upright: boolean) {
  const room = vh - top
  const width = upright ? Math.min(vw * 0.86, room * 0.62) : Math.min(vw * 0.74, room * 1.9)
  const size = ((upright ? 0.37 : 0.3) * width) / w
  const inRow = upright ? 3 : LAST + 1
  const turn = ((upright ? 5 : 6) * Math.PI) / 180
  const end = (turn * (inRow - 1)) / 2
  const halfW = (size * (w * Math.cos(end) + h * Math.sin(end))) / 2
  const radius = (width / 2 - halfW) / Math.sin(end)
  const spots = PRODUCTS.map((_, i) => {
    const angle = ((i % inRow) - (inRow - 1) / 2) * turn
    const y = radius * (1 - Math.cos(angle)) + Math.floor(i / inRow) * size * h * 1.07
    const half = (size * (w * Math.abs(Math.sin(angle)) + h * Math.cos(angle))) / 2
    return { x: radius * Math.sin(angle), y, angle: (angle * 180) / Math.PI, half }
  })
  const highest = Math.min(...spots.map((spot) => spot.y - spot.half))
  const lowest = Math.max(...spots.map((spot) => spot.y + spot.half))
  const down = top + (room - (lowest - highest)) * 0.43 - highest
  return { size, spots: spots.map((spot) => ({ ...spot, y: spot.y + down })) }
}

export default function Products() {
  const t = useTranslations('home.products')
  const home = useTranslations('home')
  const locale = useLocale()
  const still = useStill()
  const [card, setCard] = useState(0)

  const trackRef = useRef<HTMLElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const inRef = useRef<HTMLDivElement>(null)
  const warmRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const subRef = useRef<HTMLDivElement>(null)
  const deckRef = useRef<HTMLDivElement>(null)
  const namesRef = useRef<HTMLElement>(null)
  const afterRef = useRef<HTMLDivElement>(null)
  const poolRef = useRef<HTMLDivElement>(null)
  const lampRef = useRef<HTMLDivElement>(null)
  const logoRef = useRef<LogoMotionHandle>(null)
  const goRef = useRef<(card: number) => void>(() => {})

  const split = useHeroHover(pinRef, still, locale)

  useEffect(() => {
    const track = trackRef.current
    const pin = pinRef.current
    const inner = inRef.current
    const warm = warmRef.current
    const head = headRef.current
    const sub = subRef.current
    const deck = deckRef.current
    const names = namesRef.current
    const after = afterRef.current
    const ridden = deck?.querySelector<SVGPathElement>('[data-ridden]')
    const rider = deck?.querySelector<SVGGElement>('[data-rider]')
    if (!track || !pin || !inner || !warm || !head || !sub || !deck || !names || !after || !ridden || !rider) return

    const road = ridden.getTotalLength()
    const drawRide = (part: number) => {
      const done = road * easeInOut(clamp(part))
      const at = ridden.getPointAtLength(done)
      rider.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`)
      ridden.setAttribute('stroke-dasharray', `${done.toFixed(1)} ${road}`)
    }
    drawRide(0.5)
    if (still) return

    const cards = [...deck.children].map((element) => ({
      element: element as HTMLElement,
      face: element.querySelector<HTMLElement>('[data-face]')!,
      words: element.querySelector<HTMLElement>('[data-words]')!,
      art: element.querySelector<HTMLElement>('[data-art]')!,
      lift: spring(),
      tiltX: spring(),
      tiltY: spring(),
    }))
    const front = spring() // which card is in front, as a moving number

    // The pin is as tall as the screen without a phone's address bar, the content as tall as with it.
    let vw = 1
    let vh = 1
    let screen = 1
    let w = 1 // size of a card
    let h = 1
    let upright = false
    let fan: ReturnType<typeof layFan> = { size: 1, spots: [] }
    let scrolled = 0
    let scrolledAt = -1e4
    let current = 0
    let unfolded = 0
    let opened = 0
    let inRoom = false // the logo has been told to play
    let hover = -1
    let ride = 0.5
    let cursor: { x: number; y: number } | null = null // within the front card, -0.5 to 0.5
    let drag: { id: number; x: number; dx: number; from: number } | null = null
    let dragged = false

    /** The card the scroll position asks for: it follows the scroll between cards and rests on one. */
    const wanted = () => {
      const exact = clamp((scrolled - FIRST) / STEP, 0, LAST)
      if (performance.now() - scrolledAt > 150) return Math.round(exact)
      const whole = Math.floor(exact)
      return whole + smooth(between(exact - whole, 0.15, 0.85))
    }

    const go = (index: number) => {
      const top = track.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top: top + (FIRST + clamp(index, 0, LAST) * STEP) * screen + 2, behavior: 'smooth' })
    }
    goRef.current = go

    const draw = (steps: number) => {
      let busy = false
      const goal = drag ? drag.from - drag.dx / (w * 0.95) : wanted()
      for (let n = 0; n < steps; n++) busy = pull(front, goal, drag ? 0.3 : 0.06, drag ? 0.6 : 0.79, 0.0008) || busy
      unfolded = between(scrolled, FAN.from, FAN.to)
      opened = easeInOut(between(scrolled, OPEN.from, OPEN.to))
      const settled = unfolded > 0.98
      const low = vh < 500

      const row = smooth(unfolded)
      head.style.transform = `translateY(${(-row * vh * (upright ? 0.006 : 0.05) - opened * vh * 0.6).toFixed(1)}px) scale(${mix(1, upright ? 0.66 : low ? 0.5 : 0.56, row).toFixed(4)})`
      head.style.opacity = `${low ? 1 - row : 1}`
      head.toggleAttribute('data-asleep', opened > 0.1)
      sub.style.opacity = `${1 - between(unfolded, 0, 0.35)}`
      warm.style.setProperty('--sun', `${(row * mix(-26, 26, front.at / LAST)).toFixed(2)}vw`)
      names.style.opacity = `${between(unfolded, 0.6, 1) * (1 - between(opened, 0, 0.25))}`
      names.style.visibility = unfolded < 0.6 || opened > 0.25 ? 'hidden' : 'visible'
      if (upright) {
        // The names do not all fit: keep the current one in the middle.
        const middle = (i: number) => {
          const name = names.children[i] as HTMLElement
          return name.offsetLeft + name.offsetWidth / 2
        }
        const at = clamp(front.at, 0, LAST)
        const from = Math.floor(at)
        names.style.transform = `translateX(${-mix(middle(from), middle(Math.min(LAST, from + 1)), at - from).toFixed(1)}px)`
      } else names.style.transform = 'none'

      const rowY = vh * (upright ? 0.535 : low ? 0.44 : 0.55)

      cards.forEach((one, i) => {
        const over = hover === i && !drag
        const inFront = i === current && settled
        const lean = over && inFront && opened < 0.02 ? cursor : null
        for (let n = 0; n < steps; n++) {
          busy = pull(one.lift, over && !inFront ? 1 : 0, 0.1, 0.76, 0.0008) || busy
          busy = pull(one.tiltX, lean ? -lean.y * 5 : 0, 0.1, 0.8, 0.004) || busy
          busy = pull(one.tiltY, lean ? lean.x * 6 : 0, 0.1, 0.8, 0.004) || busy
        }
        const lift = one.lift.at
        const late = (LAST - i) * 0.03 // the far cards leave first
        const out = smooth(between(unfolded, late, 0.85 + late))
        const place = i - front.at
        const { x: fanX, y: fanY, angle } = fan.spots[i]
        const inRow = { x: place * (w + Math.max(22, vw * 0.025)) - (i < LAST ? opened * vw * 0.7 : 0), y: rowY }
        const x = mix(fanX, inRow.x, out)
        const y = mix(fanY - lift * h * fan.size * 0.2, inRow.y, out) - Math.sin(Math.PI * out) * vh * 0.03
        const scale = mix(fan.size * (1 + lift * 0.07), 1 - clamp(Math.abs(place)) * 0.07 + (inFront ? 0 : lift * 0.015), out)
        const roll = mix(angle * (1 - lift * 0.35), clamp(place, -1, 1) * 1.6, out)

        // Off the screen there is no need to paint it.
        one.element.style.visibility = out === 1 && Math.abs(x) > (vw + w) / 2 + 40 ? 'hidden' : 'visible'
        one.element.toggleAttribute('data-front', inFront)
        one.element.toggleAttribute('data-on', inFront && Math.abs(place) < 0.4)
        one.element.toggleAttribute('data-asleep', !inFront || opened > 0.05)
        const opening = i === LAST && opened > 0
        one.element.style.zIndex = `${opening ? 40 : 10 + (out < 0.5 ? i : 0)}`
        if (opening) {
          one.element.style.transform = `translate3d(0, ${(mix(rowY, screen / 2, opened) - h / 2).toFixed(1)}px, 0)`
          one.face.style.inset = `${((h - mix(h, screen, opened)) / 2).toFixed(1)}px ${((w - mix(w, vw, opened)) / 2).toFixed(1)}px`
          one.face.style.borderRadius = `calc(var(--u) * ${(30 * (1 - opened)).toFixed(2)})`
        } else {
          one.element.style.transform =
            `translate3d(${x.toFixed(1)}px, ${(y - h / 2).toFixed(1)}px, 0) perspective(${(w * 2.4).toFixed(0)}px) rotateX(${one.tiltX.at.toFixed(2)}deg) rotateY(${one.tiltY.at.toFixed(2)}deg) rotateZ(${roll.toFixed(2)}deg) scale(${scale.toFixed(4)})`
          one.face.style.inset = '0'
          one.face.style.borderRadius = 'inherit'
        }
        const artX = out * clamp(place, -1.2, 1.2) * w * 0.07 + one.tiltY.at * w * 0.0016
        one.art.style.transform = `translate3d(${artX.toFixed(1)}px, ${(-one.tiltX.at * h * 0.0016).toFixed(1)}px, 0)`
        if (i === LAST) one.words.style.opacity = one.art.style.opacity = `${1 - between(opened, 0.05, 0.45)}`
      })

      after.style.visibility = opened > 0.4 ? 'visible' : 'hidden'
      after.style.opacity = `${between(opened, 0.5, 0.95)}`
      if (inRoom !== scrolled > LOGO) {
        inRoom = !inRoom
        logoRef.current?.play(inRoom ? 1 : -1)
      }
      return busy
    }

    /** The rider on the delivery card rides for as long as that card is in front. */
    const moveRide = (dt: number) => {
      const riding = current === LAST && unfolded > 0.98 && opened < 0.5
      if (!riding && ride === 0.5) return false
      ride = riding ? ride + dt / RIDE : 0.5
      if (ride >= 1.25) ride = 0
      drawRide(ride)
      return riding
    }

    let frame = 0
    let last = 0
    const tick = (now: number) => {
      // Fixed steps, so the springs feel the same on a 60 Hz and a 120 Hz screen.
      const steps = Math.min(4, Math.floor((now - last) / FRAME + 0.1))
      if (steps < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = Math.max(last + steps * FRAME, now - FRAME)
      const moving = draw(steps)
      const riding = moveRide(dt)
      frame = moving || riding || drag || now - scrolledAt < 250 ? requestAnimationFrame(tick) : 0
    }
    const wake = () => {
      if (frame) return
      last = performance.now() - FRAME
      frame = requestAnimationFrame(tick)
    }

    const read = () => {
      const to = clamp(-track.getBoundingClientRect().top / screen, 0, END)
      if (to === scrolled) return false // elsewhere on the page, or not moved
      scrolled = to
      scrolledAt = performance.now()
      if (!drag) {
        current = Math.round(clamp((scrolled - FIRST) / STEP, 0, LAST))
        setCard(current)
      }
      return true
    }
    const onScroll = () => {
      if (read()) wake()
    }
    const measure = () => {
      vw = pin.clientWidth
      screen = pin.clientHeight
      vh = inner.clientHeight
      w = cards[0].element.offsetWidth
      h = cards[0].element.offsetHeight
      upright = vw / vh < 1.1
      fan = layFan(vw, vh, head.offsetTop + head.offsetHeight, w, h, upright)
      read()
      draw(0)
      wake()
    }

    const cardOf = (target: EventTarget | null) => cards.findIndex((one) => one.element.contains(target as Node))

    const onMove = (e: PointerEvent) => {
      if (drag && e.pointerId === drag.id) {
        drag.dx = e.clientX - drag.x
        if (!dragged && Math.abs(drag.dx) > 7) {
          dragged = true
          deck.setPointerCapture(e.pointerId)
        }
        wake()
      }
      if (e.pointerType !== 'mouse') return
      const box = pin.getBoundingClientRect()
      hover = cardOf(e.target)
      cursor = {
        x: clamp((e.clientX - box.left - vw / 2) / w, -0.5, 0.5),
        y: clamp((e.clientY - box.top - vh * 0.55) / h, -0.5, 0.5),
      }
      wake()
    }
    const onLeave = () => {
      cursor = null
      hover = -1
      wake()
    }
    const onDown = (e: PointerEvent) => {
      dragged = false
      if (e.button || unfolded < 0.98 || opened > 0) return
      drag = { id: e.pointerId, x: e.clientX, dx: 0, from: front.at }
    }
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const { dx } = drag
      drag = null
      if (dragged && e.type === 'pointerup' && Math.abs(dx) > w * 0.12) go(current + (dx < 0 ? 1 : -1))
      wake()
    }
    // Before the controls on a card get it: a drag is not a click, and a card that is not in front comes
    // to the front first.
    const onClick = (e: MouseEvent) => {
      const index = cardOf(e.target)
      if (!dragged && index === current && unfolded > 0.98) return
      e.stopPropagation()
      e.preventDefault()
      if (!dragged && index >= 0) go(index)
      dragged = false
    }
    // Tabbing into the fan unfolds it, so that what has the focus can be seen.
    const onFocus = (e: FocusEvent) => {
      if (unfolded < 0.98 && (e.target as Element).matches(':focus-visible')) go(current)
    }

    const observer = new ResizeObserver(measure)
    observer.observe(pin)
    observer.observe(inner)
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    pin.addEventListener('pointermove', onMove)
    pin.addEventListener('pointerleave', onLeave)
    deck.addEventListener('pointerdown', onDown)
    deck.addEventListener('click', onClick, true)
    deck.addEventListener('focusin', onFocus)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      pin.removeEventListener('pointermove', onMove)
      pin.removeEventListener('pointerleave', onLeave)
      deck.removeEventListener('pointerdown', onDown)
      deck.removeEventListener('click', onClick, true)
      deck.removeEventListener('focusin', onFocus)
      for (const element of [warm, head, sub, names, after, ...cards.flatMap((one) => [one.element, one.face, one.words, one.art])]) {
        element.removeAttribute('style')
      }
    }
  }, [still, locale])

  /** A lamp over the table: from above we see its pool of light, from the side it hangs over the logo. */
  const light = ({ down }: LogoPose, time: number) => {
    const pool = poolRef.current
    const lamp = lampRef.current
    if (!pool || !lamp) return
    pool.style.opacity = (smooth(clamp(time / 0.5)) * (1 - smooth(between(down, 0.55, 1)))).toFixed(3)
    lamp.style.opacity = smooth(clamp(down / 0.8)).toFixed(3)
    lamp.style.transform = `translateY(${(-down * 78).toFixed(2)}svh) scale(${mix(1.24, 2, down).toFixed(3)})`
  }

  return (
    <section ref={trackRef} id="products" className={s.track} data-after-commission="">
      <span id="solution" className={s.anchor} aria-hidden="true" />
      {/* Stretch of scrolling in which the top of the screen is light; the navbar looks at it. */}
      <span id="products-light" className={s.light} aria-hidden="true" />
      <div ref={pinRef} className={s.pin}>
        <div ref={warmRef} className={s.warm} />
        <div ref={inRef} className={s.in}>
          <div ref={headRef} className={s.head}>
            <h2><HoverText split={split}>{t('title')}</HoverText></h2>
            <div ref={subRef} className={s.sub}><HoverText split={split}>{t('sub')}</HoverText></div>
          </div>
          <div ref={deckRef} className={s.deck} data-testid="products-deck">
            {PRODUCTS.map((product, i) => (
              <article key={product} className={cx(s.card, i === LAST && s.dark)}>
                <ProductCard product={product} split={split} tab={still || i === card ? 0 : -1} />
              </article>
            ))}
          </div>
          <nav
            ref={namesRef}
            className={s.names}
            aria-label={t('namesLabel')}
            onKeyDown={(e) => {
              const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              const to = clamp(card + by, 0, LAST)
              if (!by) return
              goRef.current(to)
              ;(e.currentTarget.children[to] as HTMLElement).focus({ preventScroll: true })
            }}
          >
            {PRODUCTS.map((product, i) => (
              <button key={product} type="button" aria-current={i === card} onClick={() => goRef.current(i)}>{t(`${product}.label`)}</button>
            ))}
          </nav>
        </div>
        <div ref={afterRef} className={s.after}>
          <div ref={poolRef} className={s.pool} />
          <div ref={lampRef} className={s.lamp} />
          <button type="button" className={s.mark} disabled={still} aria-label={home(still ? 'brandMark' : 'brandMarkReplay')} onClick={() => logoRef.current?.replay()}>
            <LogoMotion ref={logoRef} still={still} onDraw={light} />
          </button>
        </div>
      </div>
    </section>
  )
}
