'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { cx } from './layout'
import { pull, spring } from './spring'
import { sweep, useHeroHover } from './useHeroHover'
import { useStill } from './useStill'
import HoverText from './HoverText'
import s from './guestlist.module.css'

/**
 * The guest list. Three glass cards lie on a dark table; scrolling slides them apart and stands them up one
 * by one. Then the list itself, a sheet of paper, leaves its pocket and grows until it is the white page of
 * the next section ([data-after-guests]), which begins behind the last screen of this one.
 *
 * Positions are in screens scrolled since the section was pinned. The last ones count back from the end,
 * because the scene is longer where the cards stand in front of each other (see .track).
 */

const RAISE = { row: [-0.16, 0.1, 0.36], pile: [-0.2, 0.5, 1.2] } // where each card stands up
const TAKE = { from: -1.05, to: -0.74 } // the sheet comes out of its pocket
const GROW = { from: -0.76, to: -0.08 } // and becomes the next page
const WAVE = -0.3 // a wave runs through the headline

const UPRIGHT = '(max-aspect-ratio: 11/10)'
const SIDEWAYS = '(max-height: 500px) and (min-aspect-ratio: 11/10)'
const FRAME = 1000 / 60

// An example guest and list. The chairs around each table are the people at it.
const VISITS = [
  ['2025-03-15', 2], ['2025-04-25', 2], ['2025-06-14', 4], ['2025-08-09', 2], ['2025-10-03', 3], ['2025-12-19', 4],
  ['2026-02-14', 2], ['2026-04-10', 2], ['2026-06-13', 4], ['2026-08-28', 2], ['2026-10-31', 3], ['2026-12-18', 2],
] as const
const LAST_VISIT = VISITS.length - 1
const GUESTS = [
  ['Sanne de Vries', 12, '2026-12-18'], ['Yasmina El Idrissi', 9, '2026-12-12'], ['Daan Bakker', 7, '2026-12-20'],
  ['Mila Kuipers', 6, '2026-11-28'], ['Ravi Ramdin', 5, '2026-12-05'], ['Tom Hendriks', 4, '2026-10-17'],
  ['Lotte Visser', 3, '2026-12-19'], ['Fleur Jansen', 2, '2026-11-07'],
] as const
/** The tables on the card with the note: where they stand and how many chairs they have. */
const ROOM = [[56, 86, 2], [254, 92, 4], [92, 170, 4], [206, 176, 2], [310, 170, 2]] as const

/** Where the ball of light behind the glass of each card rests, as a part of the card. */
const BALLS = [[0.82, 0.92], [0.16, 0.94], [0.9, 0.34]]

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const between = (x: number, from: number, to: number) => clamp((x - from) / (to - from))
const smooth = (x: number) => x * x * (3 - 2 * x)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** "Friday 18 December", put together by hand: browsers and servers disagree on commas and short months. */
function writeDay(date: string, locale: string, style: 'long' | 'short') {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale === 'nl' ? 'nl-NL' : 'en-US', { ...options, timeZone: 'UTC' }).format(new Date(date)).replace('.', '')
  const day = `${Number(date.slice(8))} ${part({ month: style })}`
  return style === 'long' ? `${part({ weekday: 'long' })} ${day}` : day
}

/** A table seen from above, drawn the way the logo animation draws it. */
function Table({ chairs }: { chairs: number }) {
  const first = chairs === 2 ? 0 : chairs === 3 ? -90 : 45
  const at = (angle: number) => `${(50 + Math.cos(angle) * 39).toFixed(1)} ${(50 + Math.sin(angle) * 39).toFixed(1)}`
  return (
    <>
      <circle cx="50" cy="50" r="27" fill="currentColor" />
      {Array.from({ length: chairs }, (_, i) => {
        const angle = ((first + (i * 360) / chairs) * Math.PI) / 180
        return <path key={i} d={`M${at(angle - 0.5)}A39 39 0 0 1 ${at(angle + 0.5)}`} fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
      })}
    </>
  )
}

/** The guest list as a sheet of paper. */
function Rows() {
  const t = useTranslations('home.ownership')
  const locale = useLocale()
  return (
    <>
      <div className={cx(s.row, s.top)}><span>{t('name')}</span><span>{t('visits')}</span><span>{t('lastVisit')}</span></div>
      {GUESTS.map(([name, visits, last]) => (
        <div key={name} className={s.row}><span>{name}</span><span>{visits}</span><span>{writeDay(last, locale, 'short')}</span></div>
      ))}
    </>
  )
}

/** One guest and every visit; pointing at a table tells when that was. */
function Visits({ still }: { still: boolean }) {
  const t = useTranslations('home.ownership')
  const locale = useLocale()
  const [visit, setVisit] = useState(LAST_VISIT)
  const back = useRef(0)
  useEffect(() => () => window.clearTimeout(back.current), [])

  const pick = (i: number) => {
    window.clearTimeout(back.current)
    setVisit(i)
  }
  const day = writeDay(VISITS[visit][0], locale, 'long')
  return (
    <div className={cx(s.glass, s.light)}>
      <p className={s.name}>Sanne de Vries</p>
      <p className={s.small}>{t('since')}</p>
      <div className={s.visits}>
        {VISITS.map(([date, people], i) => (
          <button
            key={date}
            type="button"
            style={{ '--n': still ? 0 : i } as React.CSSProperties}
            data-picked={i === visit || undefined}
            aria-label={t('show', { day: writeDay(date, locale, 'long') })}
            onPointerEnter={() => pick(i)}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') back.current = window.setTimeout(() => setVisit(LAST_VISIT), 500)
            }}
            onFocus={() => pick(i)}
            onClick={() => pick(i)}
          >
            <svg viewBox="0 0 100 100" aria-hidden="true"><g><Table chairs={people} /></g></svg>
          </button>
        ))}
      </div>
      <p className={cx(s.small, s.when)}>
        <span>{visit === LAST_VISIT ? t('last', { day }) : day}</span>
        <span>{t('party', { count: VISITS[visit][1] })}</span>
      </p>
    </div>
  )
}

/** The restaurant's own note, which writes itself and then lights up the table it is about. */
function Note({ times }: { times: number }) {
  const t = useTranslations('home.ownership')
  const note = t('note')
  const words = note.split(' ')
  const starts = words.map((_, i) => words.slice(0, i).join(' ').length)
  return (
    <div className={cx(s.glass, s.night)}>
      <p className={cx(s.small, s.noteBy)}>{t('noteBy')}</p>
      {/* A new key writes it again. */}
      <div key={times} className={s.written} style={{ '--total': note.length, '--wait': times ? '0s' : '0.45s' } as React.CSSProperties}>
        <p className={s.note}>
          <span className={s.srOnly}>{note}</span>
          <span aria-hidden="true">
            {words.map((word, i) => (
              <Fragment key={i}>
                {i > 0 ? ' ' : null}
                <span className={s.word}>
                  {[...word].map((letter, n) => <i key={n} style={{ '--n': starts[i] + n } as React.CSSProperties}>{letter}</i>)}
                </span>
              </Fragment>
            ))}
          </span>
        </p>
        <svg className={s.room} viewBox="0 0 332 214" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <defs>
            <linearGradient id="window-light" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#ffb76f" stopOpacity="0.62" />
              <stop offset="1" stopColor="#ff6e0d" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path className={s.beam} fill="url(#window-light)" d="M104 16H196L246 170H54Z" />
          <path d="M0 14H100M200 14H332" stroke="#a06c45" strokeWidth="5" />
          <path d="M104 11H196M104 17H196M104 8V20M150 11V17M196 8V20" stroke="#ffcf9c" strokeWidth="2.2" />
          {ROOM.map(([x, y, chairs]) => (
            <g key={x} color="#7a4e2e" transform={`translate(${x - 36} ${y - 36}) scale(0.72)`}><Table chairs={chairs} /></g>
          ))}
          <g className={s.spot}>
            <g transform="translate(107 31) scale(0.86)"><Table chairs={2} /></g>
            <text x="150" y="79">Sanne</text>
          </g>
        </svg>
      </div>
    </div>
  )
}

/** The button under the sheet: the list leaves its pocket and a fresh one comes up. */
function Pocket() {
  const t = useTranslations('home.ownership')
  const [state, setState] = useState<'in' | 'gone' | 'below' | 'back'>('in')
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), [])

  const take = () => {
    if (state !== 'in') return
    setState('gone')
    timers.current = ([['below', 1100], ['back', 1160], ['in', 2600]] as const).map(([next, ms]) => window.setTimeout(() => setState(next), ms))
  }
  return (
    <>
      <div className={s.opening}>
        <div className={cx(s.sheet, state === 'gone' && s.gone, state === 'below' && s.below)} data-sheet=""><Rows /></div>
      </div>
      <div className={cx(s.glass, s.pocket)}>
        <button type="button" className={cx(state !== 'in' && s.taken)} onClick={take}>
          <span className={s.srOnly} role="status">{state === 'in' ? '' : t('exported')}</span>
          <span className={s.label}>{t('exportList')}</span>
          <span className={s.label} aria-hidden="true">{t('exportList')}</span>
          <span className={s.label} aria-hidden="true">{t('exported')}</span>
        </button>
      </div>
    </>
  )
}

const CARDS = ['came', 'like', 'take'] as const

export default function GuestList() {
  const t = useTranslations('home.ownership')
  const locale = useLocale()
  const still = useStill()
  const [written, setWritten] = useState(0) // how often the note has been written again
  const writtenAt = useRef(0)

  const trackRef = useRef<HTMLElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const deckRef = useRef<HTMLDivElement>(null)
  const paperRef = useRef<HTMLDivElement>(null)

  const split = useHeroHover(pinRef, still, locale)

  useEffect(() => {
    const track = trackRef.current
    const pin = pinRef.current
    const head = headRef.current
    const deck = deckRef.current
    const paper = paperRef.current
    const sheet = deck?.querySelector<HTMLElement>('[data-sheet]')
    const next = document.querySelector<HTMLElement>('[data-after-guests]')
    if (still || !track || !pin || !head || !deck || !paper || !sheet || !next) return
    const rows = paper.firstElementChild as HTMLElement

    const cards = [...deck.children].map((element, i) => ({
      element: element as HTMLElement,
      tilt: element.querySelector<HTMLElement>('[data-tilt]')!,
      face: element.querySelector<HTMLElement>('[data-face]')!,
      ball: element.querySelector<HTMLElement>('[data-ball]')!,
      shade: element.querySelector<HTMLElement>('[data-shade]')!,
      rise: spring(), // lying on the table or standing
      back: spring(), // how many cards stand in front of it
      tiltX: spring(),
      tiltY: spring(),
      lift: spring(),
      away: spring(), // makes room for the card next to it
      ballX: spring(BALLS[i][0]),
      ballY: spring(BALLS[i][1]),
    }))
    const apart = spring() // from one pile to a row
    const upright = window.matchMedia(UPRIGHT)
    const sideways = window.matchMedia(SIDEWAYS)

    let vw = 1
    let screen = 1
    let w = 1 // size of a card
    let h = 1
    let end = 1 // where the scene lets go
    let from = { x: 0, y: 0, w: 1, h: 1 } // the sheet in its pocket, seen from the pin
    let scrolled = -9
    let scrolledAt = -1e4
    let waved = false
    let taken = false
    let mouse: { x: number; y: number; on: Element | null } | null = null

    /** The sheet grows into the next section, which lies on top of it at the same place, size and angle. */
    const drawPaper = (part: number) => {
      const on = part > 0
      if (on !== taken) {
        taken = on
        sheet.style.visibility = on ? 'hidden' : ''
        paper.style.visibility = on ? 'visible' : 'hidden'
      }
      next.style.setProperty('--landed', part.toFixed(3)) // HowItStarts shows its first step as the page lands
      if (scrolled >= end) {
        next.style.opacity = next.style.transform = next.style.clipPath = next.style.pointerEvents = ''
        return
      }
      next.style.pointerEvents = 'none'
      if (!on) {
        next.style.opacity = '0'
        next.style.transform = next.style.clipPath = ''
        return
      }
      const grown = easeInOut(part)
      const width = mix(from.w, vw, grown)
      const height = mix(from.h, screen, grown)
      const x = mix(from.x + from.w / 2, vw / 2, smooth(part))
      const y = mix(from.y + from.h / 2, screen / 2, smooth(part)) - Math.sin(Math.PI * part) * screen * 0.03
      const turn = Math.sin(Math.PI * part)
      const radius = mix((h * 12) / 500, 0, grown)
      const place =
        `perspective(${(Math.max(vw, screen) * 1.5).toFixed(0)}px) rotateX(${(turn * 16).toFixed(2)}deg) rotateY(${(turn * -20).toFixed(2)}deg) rotateZ(${(-2 * (1 - part) + turn * 3).toFixed(2)}deg) translate(${(-width / 2).toFixed(2)}px, ${(-height / 2).toFixed(2)}px)`
      paper.style.width = `${width.toFixed(2)}px`
      paper.style.height = `${height.toFixed(2)}px`
      paper.style.borderRadius = `${radius.toFixed(1)}px`
      paper.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) ${place}`
      rows.style.transform = `scale(${(width / from.w).toFixed(4)})`
      rows.style.opacity = `${1 - between(part, 0.14, 0.36)}`

      const scale = width / vw
      const above = next.offsetTop - track.offsetTop - scrolled * screen // it still has this far to scroll
      next.style.transform = `translate(${x.toFixed(2)}px, ${(y - above).toFixed(2)}px) ${place} scale(${scale.toFixed(5)})`
      next.style.clipPath = `inset(0 0 ${Math.max(0, next.offsetHeight - height / scale).toFixed(1)}px 0 round ${(radius / scale).toFixed(1)}px)`
      next.style.opacity = `${between(part, 0.38, 0.64)}`
    }

    const draw = (steps: number) => {
      const row = !upright.matches && !sideways.matches
      const raise = row ? RAISE.row : RAISE.pile
      const take = between(scrolled, end + TAKE.from, end + TAKE.to)
      const grow = between(scrolled, end + GROW.from, end + GROW.to)
      // They lie down again once the sheet is out.
      const lower = [end + TAKE.from + 0.1, end + TAKE.from + 0.2, end + GROW.from + 0.14]
      const front = raise.reduce((found, at, i) => (scrolled > at ? i : found), 0)
      const over = mouse && take === 0 ? cards.findIndex((one) => one.element === mouse?.on) : -1
      let busy = false
      const move = (...args: Parameters<typeof pull>) => {
        for (let n = 0; n < steps; n++) busy = pull(...args) || busy
      }

      move(apart, row ? smooth(between(scrolled, -0.5, -0.08)) : 1, 0.1, 0.72, 0.001)
      cards.forEach((one, i) => {
        const up = scrolled > raise[i] && scrolled < lower[i]
        if (one.element.hasAttribute('data-up') !== up) {
          one.element.toggleAttribute('data-up', up)
          one.element.toggleAttribute('data-asleep', !up)
          if (i === 1 && up) writtenAt.current = performance.now()
        }
        const hot = over === i && up
        const box = hot ? one.tilt.getBoundingClientRect() : null
        const mx = box && mouse ? clamp((mouse.x - box.left) / box.width) : 0.5
        const my = box && mouse ? clamp((mouse.y - box.top) / box.height) : 0.5
        move(one.rise, up ? 1 : 0, 0.021, 0.9, 0.001)
        move(one.back, row ? 0 : Math.max(0, front - i), 0.06, 0.76, 0.001)
        move(one.tiltX, (0.5 - my) * 13, 0.09, 0.78, 0.01)
        move(one.tiltY, (mx - 0.5) * 17, 0.09, 0.78, 0.01)
        move(one.lift, hot ? 1 : 0, 0.09, 0.76, 0.001)
        move(one.away, row && over >= 0 && !hot ? Math.sign(i - over) : 0, 0.07, 0.78, 0.001)
        move(one.ballX, hot ? mx : BALLS[i][0], 0.05, 0.8, 0.001)
        move(one.ballY, hot ? my : BALLS[i][1], 0.05, 0.8, 0.001)

        const rise = one.rise.at
        const back = one.back.at
        const lift = one.lift.at
        let x = 0
        let y = 0
        let size = 1
        let roll = 0
        if (row) {
          x = (i - 1) * w * (402 / 372) * apart.at
          roll = (1 - apart.at) * (i - 1) * 7
        } else if (upright.matches) {
          // Each title stays in sight above the card in front of it, and the pile as a whole stays in the middle.
          y = (-back * 0.187 - (2 - cards[0].back.at) * 0.066) * h
          size = 1 - back * 0.055
        } else {
          x = -back * w * 0.17
          size = 1 - back * 0.07
          roll = -back * 3
        }
        one.element.style.transform =
          `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${size.toFixed(4)}) rotateX(${Math.min(86, (1 - rise) * 85).toFixed(3)}deg) rotate(${roll.toFixed(2)}deg)`
        one.element.style.opacity = row ? '1' : `${clamp(rise * 5)}`
        one.element.style.visibility = !row && rise < 0.01 ? 'hidden' : 'visible'
        one.shade.style.opacity = (clamp((1 - rise) * 0.8) + clamp(back) * 0.34).toFixed(3)
        one.tilt.style.transform =
          `translate(${(one.away.at * w * 0.028).toFixed(2)}px, ${(-lift * h * 0.022).toFixed(2)}px) rotateX(${one.tiltX.at.toFixed(2)}deg) rotateY(${(one.tiltY.at + one.away.at * 5).toFixed(2)}deg) scale(${(1 + lift * 0.025 - Math.abs(one.away.at) * 0.02).toFixed(4)})`
        one.ball.style.transform = `translate(${(one.ballX.at * w).toFixed(1)}px, ${(one.ballY.at * h).toFixed(1)}px) scale(${(1 + lift * 0.18).toFixed(3)})`
        one.face.style.setProperty('--gx', `${(mix(0.24, one.ballX.at, clamp(lift)) * 100).toFixed(1)}%`)
        one.face.style.setProperty('--gy', `${(mix(0, one.ballY.at, clamp(lift)) * 100).toFixed(1)}%`)
      })

      if (!waved && scrolled > WAVE) {
        waved = true
        sweep(head.querySelector('h2')!)
      }
      sheet.style.transition = take ? 'none' : ''
      sheet.style.transform = take ? `translateY(${(-smooth(take) * h * 0.4).toFixed(2)}px) rotate(${(-2 * smooth(take)).toFixed(2)}deg)` : ''
      head.style.transform = take ? `translateY(${(-grow * screen * 0.03).toFixed(1)}px)` : ''
      head.style.opacity = `${1 - between(grow, 0.1, 0.5)}`
      head.toggleAttribute('data-asleep', take > 0)
      drawPaper(grow)
      return busy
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
      last = Math.max(last + steps * FRAME, now - FRAME)
      frame = draw(steps) || now - scrolledAt < 120 ? requestAnimationFrame(tick) : 0
    }
    const wake = () => {
      if (frame) return
      last = performance.now() - FRAME
      frame = requestAnimationFrame(tick)
    }
    const read = () => {
      const to = clamp(-track.getBoundingClientRect().top / screen, -1.2, end)
      if (to === scrolled) return false // elsewhere on the page, or not moved
      scrolled = to
      scrolledAt = performance.now()
      return true
    }
    const onScroll = () => {
      if (!read()) return
      if (mouse) mouse.on = document.elementFromPoint(mouse.x, mouse.y)?.closest('[data-card]') ?? null
      // At once, not a frame later: the next section must never be seen out of its place.
      draw(0)
      wake()
    }
    const measure = () => {
      vw = pin.clientWidth
      screen = pin.clientHeight
      end = (track.offsetHeight - screen) / screen
      w = deck.offsetWidth
      h = deck.offsetHeight
      let x = 0
      let y = 0
      for (let element: HTMLElement | null = sheet; element && element !== pin; element = element.offsetParent as HTMLElement | null) {
        x += element.offsetLeft
        y += element.offsetTop
      }
      const row = !upright.matches && !sideways.matches
      from = { x: x + (row ? w * (402 / 372) : 0), y: y - h * 0.4, w: sheet.offsetWidth, h: sheet.offsetHeight }
      rows.style.width = `${from.w}px`
      rows.style.height = `${from.h}px`
      read()
      draw(0)
      wake()
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      mouse = { x: e.clientX, y: e.clientY, on: (e.target as Element).closest('[data-card]') }
      wake()
    }
    const onLeave = () => {
      mouse = null
      wake()
    }

    const observer = new ResizeObserver(measure)
    observer.observe(pin)
    observer.observe(deck)
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    pin.addEventListener('pointermove', onMove)
    pin.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      pin.removeEventListener('pointermove', onMove)
      pin.removeEventListener('pointerleave', onLeave)
      for (const element of [head, sheet, paper, rows, next, ...cards.flatMap((one) => [one.element, one.tilt, one.face, one.ball, one.shade])]) {
        element.removeAttribute('style')
      }
    }
  }, [still, locale])

  /** Coming back to the note writes it again, unless it is still being written. */
  const writeAgain = (e: React.PointerEvent<HTMLElement>) => {
    if (still || e.pointerType !== 'mouse' || !e.currentTarget.hasAttribute('data-up')) return
    const now = performance.now()
    if (now - writtenAt.current < 3000) return
    writtenAt.current = now
    setWritten((times) => times + 1)
  }

  return (
    <section ref={trackRef} className={s.track} aria-labelledby="ownership-title">
      {/* The navbar's link lands where the cards are standing. */}
      <span id="ownership" className={s.anchor} aria-hidden="true" />
      <div ref={pinRef} className={s.pin}>
        <div className={s.in}>
          <div ref={headRef} className={s.head}>
            <h2 id="ownership-title">
              <span><HoverText split={split}>{t('title1')}</HoverText></span>{' '}
              <span><HoverText split={split}>{t('title2')}</HoverText></span>
            </h2>
            <div className={s.sub}><HoverText split={split}>{t('sub')}</HoverText></div>
          </div>
          <div ref={deckRef} className={s.deck} data-testid="guest-cards">
            {CARDS.map((card) => (
              <article key={card} className={cx(s.card, s[card])} data-card="" data-up={still || undefined} onPointerEnter={card === 'like' ? writeAgain : undefined}>
                <div className={s.tilt} data-tilt="">
                  <div className={s.face} data-face="">
                    <div className={s.ground}><div className={s.ball} data-ball="" /></div>
                    <h3><HoverText split={split}>{t(card)}</HoverText></h3>
                    {card === 'came' ? <Visits still={still} /> : card === 'like' ? <Note times={written} /> : <Pocket />}
                  </div>
                  <div className={s.shade} data-shade="" />
                </div>
              </article>
            ))}
          </div>
        </div>
        <div ref={paperRef} className={s.paper} aria-hidden="true"><div className={s.rows}><Rows /></div></div>
      </div>
    </section>
  )
}
