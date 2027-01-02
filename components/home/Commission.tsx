'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { cx } from './layout'
import { createFloor } from './commissionFloor'
import { pull, spring } from './spring'
import HoverText from './HoverText'
import home from './home.module.css'
import s from './commission.module.css'

/**
 * The commission section, inside the pinned scene of HomeHero: a deck of cards that adds up what a fee
 * per guest costs, from one table to a year, and ends at The Tafel's €0. Scrolling slides the cards, and
 * so do a click, a drag, the buttons and the arrow keys, which all simply scroll to the card. After the
 * last card, that card turns over and grows, and its back is the next section.
 *
 * All positions are in screens scrolled, like `pos` in HomeHero. HomeHero opens the section (its clip
 * and visibility) at 2.5 to 3.5; everything inside it is drawn here.
 */
const FIRST = 4.4 // the section has settled and the first card is in front; #commission lands here
const STEP = 0.55 // scrolling per card
const TURN = { from: 6.95, to: 8.25 } // the last card turns over into the next section
const AWAKE = { from: 2.4, to: 9.8 } // outside this there is nothing to draw

/** The example: €2 per guest, 30 guests an evening, 26 evenings a month. */
const FEE = 2
const CARDS = [
  { key: 'table', guests: 4, darker: 0 },
  { key: 'evening', guests: 30, darker: 1.6 },
  { key: 'month', guests: 30 * 26, darker: 3.4 },
  { key: 'year', guests: 30 * 26 * 12, darker: 5.4 },
  { key: 'ours', guests: 0, darker: 0 },
] as const
const LAST = CARDS.length - 1

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const between = (x: number, from: number, to: number) => clamp((x - from) / (to - from))
const smooth = (x: number) => x * x * (3 - 2 * x)
const easeOut = (x: number) => 1 - (1 - x) ** 3
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
const FRAME = 1000 / 60

/** Where an element sits in the section, whatever transforms are on it at the moment. */
function boxIn(section: HTMLElement, element: HTMLElement) {
  let left = 0
  let top = 0
  for (let at: HTMLElement | null = element; at && at !== section; at = at.offsetParent as HTMLElement | null) {
    left += at.offsetLeft
    top += at.offsetTop
  }
  return { left, top, right: left + element.offsetWidth, bottom: top + element.offsetHeight }
}

/** A copy of what follows, as much as fills the screen, for the back of the card. */
function copyNext(target: HTMLElement, height: number) {
  const source = document.querySelector<HTMLElement>('[data-after-commission]')
  if (!source) return null
  const sources: Element[] = []
  let filled = 0
  for (let at: Element | null = source; at && filled < height; at = at.nextElementSibling) {
    sources.push(at)
    filled += at.getBoundingClientRect().height
  }
  const pairs: Array<[Element, Element]> = []
  const copies = sources.map((element) => {
    const copy = element.cloneNode(true) as HTMLElement
    copy.removeAttribute('data-after-commission') // or the next copy would be one of this copy
    const from = [element, ...element.querySelectorAll('*')]
    const to = [copy, ...copy.querySelectorAll('*')]
    to.forEach((one, i) => {
      one.removeAttribute('id')
      one.removeAttribute('data-testid')
      if (from[i].hasAttribute('style') || from[i].classList.contains(home.rv)) pairs.push([from[i], one])
    })
    return copy
  })
  const { color, fontSize, lineHeight, letterSpacing } = getComputedStyle(source.parentElement!)
  Object.assign(target.style, { color, fontSize, lineHeight, letterSpacing })
  target.replaceChildren(...copies)
  return pairs
}

type Props = { locale: 'nl' | 'en'; posRef: RefObject<number>; still: boolean; split: boolean }

export default function Commission({ locale, posRef, still, split }: Props) {
  const t = useTranslations('home.commission')
  const [step, setStep] = useState(0)
  const [near, setNear] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const sumRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const deckRef = useRef<HTMLDivElement>(null)
  const gateRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLDivElement>(null)
  const lineRefs = useRef<Array<HTMLElement | null>>([])
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([])
  const goRef = useRef<(card: number) => void>(() => {})

  useEffect(() => {
    const root = rootRef.current
    const glow = glowRef.current
    const canvas = canvasRef.current
    const head = headRef.current
    const sum = sumRef.current
    const tabs = tabsRef.current
    const pill = pillRef.current
    const deck = deckRef.current
    const gate = gateRef.current
    const next = nextRef.current
    if (!root || !glow || !canvas || !head || !sum || !tabs || !pill || !deck || !gate || !next) return

    const floor = createFloor(canvas)
    const cards = [...deck.querySelectorAll<HTMLElement>('[data-card]')].map((element) => ({
      element,
      picture: element.querySelector<HTMLElement>('[data-picture]')!,
      shade: element.querySelector<HTMLElement>('[data-shade]')!,
      shine: element.querySelector<HTMLElement>('[data-shine]')!,
      lift: spring(),
      tiltX: spring(),
      tiltY: spring(),
    }))
    const face = gate.querySelector<HTMLElement>('[data-front] > *')!
    const veil = gate.querySelector<HTMLElement>('[data-veil]')!
    const front = spring() // which card is in front, as a moving number
    const spread = spring()
    const marker = spring()

    let vw = 0
    let vh = 1
    let size = 1 // width of a card
    const middle = { x: 0, y: 0 } // of the front card
    let card = 0
    let hover = -1
    let turning = 0
    let turned = false
    let cursor: { x: number; y: number; inCardX: number; inCardY: number } | null = null
    let drag: { id: number; x: number; dx: number; from: number } | null = null
    let dragged = false
    let copied: ReturnType<typeof copyNext> = null
    let scrolledAt = 0

    const scrolled = () => Math.max(0, window.scrollY) / vh
    const price = (guests: number) => `€${card === LAST ? 0 : guests * FEE}`

    const choose = (index: number) => {
      if (index === card) return
      card = index
      setStep(index)
      if (scrolled() > FIRST - 0.4) floor.wave(middle.x, middle.y, 0.5)
    }

    const go = (index: number) => {
      const to = clamp(index, 0, LAST)
      if (still) {
        choose(to)
        front.at = marker.at = to
        drawCards(0, 1)
        return
      }
      window.scrollTo({ top: (FIRST + to * STEP) * vh + 2, behavior: 'smooth' })
    }
    goRef.current = go

    /** The card the scroll position asks for: it follows the scroll between cards and rests on one. */
    const wanted = () => {
      if (still) return card
      const exact = clamp((scrolled() - FIRST) / STEP, 0, LAST)
      if (performance.now() - scrolledAt > 150) return Math.round(exact)
      const whole = Math.floor(exact)
      return whole + smooth(between(exact - whole, 0.2, 0.8))
    }

    const drawCards = (steps: number, pos: number) => {
      let busy = false
      const goal = drag ? drag.from - drag.dx / (size * 0.9) : wanted()
      for (let i = 0; i < steps; i++) {
        busy = pull(front, goal, drag ? 0.3 : 0.055, drag ? 0.6 : 0.8, 0.0008) || busy
        busy = pull(spread, hover >= 0 ? 1 : 0, 0.08, 0.78, 0.0008) || busy
        busy = pull(marker, card, 0.07, 0.76, 0.0008) || busy
      }
      if (turning) front.at = LAST
      pill.style.transform = `translateX(${marker.at * 100}%) scaleX(${1 + Math.min(0.25, Math.abs(marker.speed) * 1.6)})`

      // Place in the deck: 0 is in front, 1 to 4 behind it, below 0 on its way out to the left.
      const count = cards.length
      const places = cards.map((_, i) => ((((i - front.at + 0.5) % count) + count) % count) - 0.5)
      cards.forEach((one, i) => {
        const place = places[i]
        const inFront = Math.abs(place) < 0.5
        const tilted = hover === i && inFront && !!cursor
        for (let n = 0; n < steps; n++) {
          busy = pull(one.lift, hover === i ? 1 : 0, 0.1, 0.76, 0.0008) || busy
          busy = pull(one.tiltX, tilted ? -cursor!.inCardY * 13 : 0, 0.1, 0.8, 0.004) || busy
          busy = pull(one.tiltY, tilted ? cursor!.inCardX * 15 : 0, 0.1, 0.8, 0.004) || busy
        }
        const lift = one.lift.at
        let x: number, y: number, yaw: number, roll: number, scale: number, opacity: number
        if (place < 0) {
          const out = -place
          x = -out * 1.3 * size
          y = out * out * 0.35 * size
          yaw = out * 30
          roll = -out * 26
          scale = 1
          opacity = 1 - smooth(between(out, 0.3, 0.5))
        } else {
          const behind = Math.min(1, place)
          // A card that slides out pushes the ones behind it aside.
          const room = cards.reduce((all, other, j) => (places[j] < place && places[j] > 0.5 ? all + other.lift.at * 0.1 : all), 0)
          x = size * ((0.3 + 0.03 * spread.at) * place * (1 - 0.045 * place) + room + lift * behind * 0.17)
          y = size * (0.012 * place * place - lift * behind * 0.1)
          yaw = -27 * behind * (1 - lift * 0.75)
          roll = place * 2.3 * (1 - lift * 0.5)
          scale = 1 - 0.07 * place + lift * (behind ? 0.04 : 0.02)
          opacity = 1 - smooth(between(place, 4.15, 4.5))
        }
        // Dealt in from the right when the section opens, and off to the right when the last card turns.
        const away = still ? 0 : 1 - easeOut(between(pos, 3.05 + i * 0.1, 3.85 + i * 0.1))
        x += away * Math.max(vw * 0.75, size * 2.6)
        roll += away * 20
        if (place > 0.5) {
          x += turning * vw * 0.8
          roll += turning * 16
        }
        one.element.style.transform =
          `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) perspective(${(size * 3.4).toFixed(0)}px) rotateX(${one.tiltX.at.toFixed(2)}deg) rotateY(${(yaw + one.tiltY.at).toFixed(2)}deg) rotateZ(${roll.toFixed(2)}deg) scale(${scale.toFixed(4)})`
        one.element.style.zIndex = `${Math.round(100 - place * 10)}`
        one.element.style.opacity = opacity.toFixed(3)
        one.element.style.display = inFront && turning ? 'none' : ''
        one.shade.style.opacity = `${(clamp(place) * 0.12 + Math.max(0, place) * 0.085) * (1 - lift * 0.85)}`
        one.shine.style.opacity = `${inFront ? clamp(lift) : 0}`
        one.picture.style.transform = i < LAST
          ? `translate(${(-one.tiltY.at * 0.16).toFixed(2)}%, ${(one.tiltX.at * 0.16).toFixed(2)}%) scale(${(1 + 0.09 * lift).toFixed(3)})`
          : `translate(${(-one.tiltY.at * 0.3).toFixed(2)}%, ${(-lift * 3 + one.tiltX.at * 0.2).toFixed(2)}%) rotate(${(-3 * lift).toFixed(2)}deg)`
      })
      return busy
    }

    /** The section coming in, after the phone has opened into it. */
    const drawOpening = (pos: number) => {
      glow.style.transform = `translateY(${(1 - easeOut(between(pos, 2.65, 3.7))) * 100}%)`
      const title = between(pos, 3.25, 3.9)
      lineRefs.current.forEach((line, i) => {
        if (line) line.style.transform = `translateY(${110 * (1 - easeOut(between(title, i * 0.18, 0.75 + i * 0.18)))}%)`
        line?.parentElement?.classList.toggle(s.settled, title === 1) // letters may leave the line once it is up
      })
      wordRefs.current.forEach((word, i) => {
        if (word) word.style.opacity = `${between(pos, 3.45 + i * 0.03, 3.7 + i * 0.03)}`
      })
      canvas.style.opacity = `${between(pos, 3.2, 4)}`
      sum.style.opacity = `${between(pos, 3.6, 4)}`
      tabs.style.opacity = `${between(pos, 3.8, 4.2)}`
    }

    /** The last card turning over while it grows to the full screen. */
    const drawTurn = (pos: number) => {
      const part = between(pos, TURN.from, TURN.to)
      turning = smooth(between(part, 0, 0.45))
      turned = part > 0.9
      gate.style.visibility = part ? 'visible' : 'hidden'
      gate.classList.toggle(s.open, part === 1)
      head.style.transform = part ? `translateX(${-110 * turning}vw)` : ''
      sum.style.transform = head.style.transform
      tabs.style.transform = part ? `translateY(${30 * turning}vh)` : ''
      if (!part) return
      if (!copied) copied = copyNext(next, vh)
      copied?.forEach(([from, to]) => {
        for (const name of ['class', 'style']) {
          const value = from.getAttribute(name) ?? ''
          if (value !== to.getAttribute(name)) to.setAttribute(name, value)
        }
      })
      const turn = easeInOut(between(part, 0.02, 0.9))
      const grown = easeInOut(between(part, 0.22, 1))
      const moved = smooth(between(part, 0, 0.8))
      const tall = (size * 4) / 3
      const w = size + (vw - size) * grown
      const h = tall + (vh - tall) * grown
      const x = middle.x + (vw / 2 - middle.x) * moved - w / 2
      const y = middle.y + (vh / 2 - middle.y) * moved - h / 2
      gate.style.width = `${w}px`
      gate.style.height = `${h}px`
      gate.style.setProperty('--round', `${size * 0.075 * (1 - between(part, 0.8, 1))}px`)
      gate.style.transform = part === 1
        ? 'none'
        : `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) perspective(${(Math.max(w, h) * 2.1).toFixed(0)}px) rotateZ(${(Math.sin(Math.PI * turn) * -7).toFixed(2)}deg) rotateY(${(-180 * turn).toFixed(2)}deg) scale(${(1 + Math.sin(Math.PI * clamp(part * 1.15)) * 0.07).toFixed(4)})`
      next.style.transform = part === 1 ? 'none' : `translate(-50%, -50%) scale(${(w / vw).toFixed(4)})`
      face.style.transform = `scale(${w / size}, ${h / tall})`
      veil.style.opacity = `${(1 - between(turn, 0.5, 0.95)) * 0.55}`
    }

    const measure = () => {
      vw = root.clientWidth
      vh = root.clientHeight
      size = cards[0].element.offsetWidth
      const first = boxIn(root, cards[0].element)
      middle.x = (first.left + first.right) / 2
      middle.y = (first.top + first.bottom) / 2
      root.style.setProperty('--card', `${size}px`)
      next.style.width = `${vw}px`
      next.style.height = `${vh}px`
      copied = null
      const quiet = [...root.querySelectorAll<HTMLElement>('[data-quiet]')].map((element) => {
        const box = boxIn(root, element)
        // The sum gets wider as it grows: keep room for the longest one, and some air above it.
        const figure = element.offsetHeight
        return element.dataset.quiet === 'sum' ? { ...box, top: box.top - figure * 0.5, right: box.left + figure * 4.2 } : box
      })
      quiet.push({ ...first, right: first.right + size * 0.9 })
      floor.layout(vw, vh, quiet)
    }

    if (still) {
      measure()
      drawCards(0, 1)
      floor.draw(0, null, price)
      const observer = new ResizeObserver(() => {
        measure()
        drawCards(0, 1)
        floor.draw(0, null, price)
      })
      observer.observe(root)
      return () => observer.disconnect()
    }

    const draw = (steps: number, dt: number) => {
      const pos = posRef.current
      drawOpening(pos)
      drawTurn(pos)
      const moving = drawCards(steps, pos)
      const lit = floor.draw(dt, turning < 0.2 && !turned ? cursor : null, price)
      return moving || lit
    }

    let frame = 0
    let last = 0
    const tick = (now: number) => {
      const to = scrolled()
      const pos = posRef.current
      if (Math.max(pos, to) < AWAKE.from || Math.min(pos, to) > AWAKE.to) {
        draw(0, 0)
        copied = null // whatever the visitor does in the next section, the next turn shows it as it is then
        frame = 0
        return
      }
      // Fixed steps, so the springs feel the same on a 60 Hz and a 120 Hz screen.
      const steps = Math.min(4, Math.floor((now - last) / FRAME + 0.1))
      if (steps < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = Math.max(last + steps * FRAME, now - FRAME)
      const busy = draw(steps, dt)
      frame = busy || drag || pos !== to || now - scrolledAt < 250 ? requestAnimationFrame(tick) : 0
    }
    const wake = () => {
      if (frame) return
      last = performance.now() - FRAME
      frame = requestAnimationFrame(tick)
    }

    const onScroll = () => {
      scrolledAt = performance.now()
      const to = scrolled()
      if (to > 0.2) setNear(true) // time to fetch the photos
      if (!drag) choose(Math.round(clamp((to - FIRST) / STEP, 0, LAST)))
      wake()
    }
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
      const box = root.getBoundingClientRect()
      const x = e.clientX - box.left
      const y = e.clientY - box.top
      const over = (e.target as Element).closest('[data-card]')
      hover = over && !turning ? cards.findIndex((one) => one.element === over) : -1
      const inCardX = clamp((x - middle.x) / size, -0.5, 0.5)
      const inCardY = clamp((y - middle.y) / ((size * 4) / 3), -0.5, 0.5)
      cursor = { x, y, inCardX, inCardY }
      if (hover >= 0) {
        cards[hover].shine.style.setProperty('--gx', `${50 + inCardX * 100}%`)
        cards[hover].shine.style.setProperty('--gy', `${50 + inCardY * 100}%`)
      }
      wake()
    }
    const onLeave = () => {
      cursor = null
      hover = -1
      wake()
    }
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest('button, [data-card]') || e.pointerType !== 'mouse') {
        const box = root.getBoundingClientRect()
        floor.wave(e.clientX - box.left, e.clientY - box.top, e.pointerType === 'mouse' ? 0.8 : 1)
      }
      if (deck.contains(e.target as Node) && !e.button && !turning) {
        drag = { id: e.pointerId, x: e.clientX, dx: 0, from: front.at }
        dragged = false
      }
      wake()
    }
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const { dx } = drag
      drag = null
      if (dragged && e.type === 'pointerup' && Math.abs(dx) > size * 0.16) go(card + (dx < 0 ? 1 : -1))
      wake()
    }
    const onClick = (e: MouseEvent) => {
      const index = cards.findIndex((one) => one.element.contains(e.target as Node))
      // With the pointer captured a drag ends in a click on the deck itself.
      if (dragged || index < 0) {
        dragged = false
        return
      }
      go(index === card ? (index + 1) % cards.length : index)
    }

    const observer = new ResizeObserver(() => {
      measure()
      onScroll()
    })
    measure()
    draw(0, 0)
    observer.observe(root)
    window.addEventListener('scroll', onScroll, { passive: true })
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerleave', onLeave)
    root.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    deck.addEventListener('click', onClick)

    const moved = [glow, canvas, head, sum, tabs, pill, gate, next, face, veil, ...lineRefs.current, ...wordRefs.current,
      ...cards.flatMap((one) => [one.element, one.picture, one.shade, one.shine])]
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      deck.removeEventListener('click', onClick)
      next.replaceChildren()
      moved.forEach((element) => element?.removeAttribute('style'))
    }
  }, [still, locale, posRef])

  const total = CARDS[step].guests * FEE
  const thousands = locale === 'nl' ? '.' : ','
  const written = `€${total.toLocaleString(locale === 'nl' ? 'nl-NL' : 'en-GB')}`

  return (
    <div ref={rootRef} className={s.root}>
      <div ref={glowRef} className={s.glow} aria-hidden="true">
        <div style={{ transform: `translateY(${-CARDS[step].darker}%)` }} />
      </div>
      <canvas ref={canvasRef} className={s.floor} aria-hidden="true" />

      <div className={s.in}>
        <div ref={headRef} className={s.head}>
          <h2>
            <span data-quiet=""><i ref={(el) => { lineRefs.current[0] = el }}><HoverText split={split}>{t('title1')}</HoverText></i></span>
            {' '}
            <span data-quiet=""><i ref={(el) => { lineRefs.current[1] = el }}><HoverText split={split}>{t('title2')}</HoverText></i></span>
          </h2>
          <p data-testid="commission-sub" data-quiet="">
            <HoverText split={split} wordRef={(el, i) => { wordRefs.current[i] = el }}>{t('sub')}</HoverText>
          </p>
        </div>

        <div ref={deckRef} className={s.deck} aria-hidden="true" data-control="">
          {CARDS.map(({ key }, i) => (
            <div key={key} className={cx(s.card, i === LAST && s.ours)} data-card="">
              <div className={s.face}>
                {i < LAST ? (
                  <div data-picture="" className={s.photo}>
                    {(near || still) && (
                      <Image src={`/images/home/commission/${key}.webp`} alt="" width={900} height={1200} unoptimized loading="eager" fetchPriority="low" draggable={false} />
                    )}
                  </div>
                ) : <OurCard locale={locale} />}
                <div data-shine="" className={s.shine} />
                <div className={s.text}>
                  <strong>{t(`cards.${key}.title`)}</strong>
                  <span>{t(`cards.${key}.sum`)}</span>
                </div>
                <div data-shade="" className={s.shade} />
              </div>
            </div>
          ))}
        </div>

        <div ref={sumRef} className={s.sum}>
          <div className={s.total} aria-hidden="true" data-hover-text="big" data-quiet="sum" data-testid="commission-total" data-total={total}>
            <i data-letter="">€</i>
            {[4, 3, 2, 1, 0].map((power) => {
              const shown = power === 0 || total >= 10 ** power
              return [
                <i key={power} data-letter="" className={cx(s.figure, !shown && s.away)}>
                  <b style={{ transform: `translateY(-${Math.floor(total / 10 ** power) % 10}em)`, transitionDelay: `${(4 - power) * 60}ms` }}>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((figure) => <span key={figure}>{figure}</span>)}
                  </b>
                </i>,
                power === 3 && <i key="comma" data-letter="" className={cx(s.comma, total < 1000 && s.away)}>{thousands}</i>,
              ]
            })}
          </div>
          <div className={s.captions} aria-hidden="true">
            {CARDS.map(({ key }, i) => (
              <p key={key} className={cx(i === step && s.on)} data-quiet=""><HoverText split={split}>{t(`cards.${key}.caption`)}</HoverText></p>
            ))}
          </div>
          <p className={s.srOnly} aria-live="polite">{written} {t(`cards.${CARDS[step].key}.caption`)}</p>
        </div>

        <div
          ref={tabsRef}
          className={s.tabs}
          role="group"
          aria-label={t('tabsLabel')}
          onKeyDown={(e) => {
            const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            if (by) goRef.current(step + by)
          }}
        >
          <span ref={pillRef} className={s.pill} aria-hidden="true" />
          {CARDS.map(({ key }, i) => (
            <button key={key} type="button" aria-pressed={i === step} onClick={() => goRef.current(i)} data-quiet="">{t(`cards.${key}.tab`)}</button>
          ))}
          <p>{t(step === LAST ? 'noteOurs' : 'note')}</p>
        </div>
      </div>

      {/* The last card as it turns: its picture on the front, a copy of the next section on the back. */}
      <div ref={gateRef} className={s.gate} aria-hidden="true" inert>
        <div data-front="" className={cx(s.side, s.ours)}>
          <div className={s.face}>
            <OurCard locale={locale} />
            <div className={s.text}>
              <strong>{t('cards.ours.title')}</strong>
              <span>{t('cards.ours.sum')}</span>
            </div>
          </div>
        </div>
        <div className={cx(s.side, s.back)}>
          <div ref={nextRef} className={s.next} />
          <div data-veil="" className={s.veil} />
        </div>
      </div>
    </div>
  )
}

/** The app on The Tafel's own card. */
function OurCard({ locale }: { locale: 'nl' | 'en' }) {
  return (
    <div data-picture="" className={s.app}>
      <Image src={`/images/home/hero/${locale}-1.webp`} alt="" width={667} height={1443} unoptimized loading="eager" fetchPriority="low" draggable={false} />
    </div>
  )
}
