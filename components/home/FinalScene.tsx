'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import pill from '@/components/ui/pill.module.css'
import { useModal } from '@/components/ui/ModalContext'
import { STARTER_MONTHLY_BOOKING_LIMIT, TRIAL_DAYS } from '@/lib/pricing/subscription'
import { createCloche, LID_EDGE, type Cloche } from './cloche'
import { cx } from './layout'
import { magnet } from './magnet'
import { pull, spring } from './spring'
import { useHeroHover } from './useHeroHover'
import { useStill } from './useStill'
import HoverText from './HoverText'
import s from './finalscene.module.css'

/**
 * The last part of the homepage: one plate under a cloche, drawn in 3D (cloche.ts) with the texts on top. The
 * walls of the pricing section open on a white room, the cloche lifts and serves the "Start free" button.
 * Scrolling on, it closes, the camera rises until it looks straight down, and daylight narrows to one lamp.
 * There the table is laid and the questions are beside it: choosing one slides the cloche over the plate and
 * uncovers the short answer, in letters of glaze, while the rest of the answer unfolds under the question. At the
 * end the lamp goes out, and the page is black for the footer.
 *
 * Its first screen has to be white and its last one black. Positions are in screens scrolled since it has landed.
 * With reduced motion, or without WebGL 2, it is two ordinary sections with every answer written out.
 */

const SEEN = -1.1 // before this the walls of the pricing section are closed
const LIFT = -0.1
const CLOSE = { from: 0.5, to: 0.84 }
const RISE = { from: 0.62, to: 1.34 }
const DUSK = { from: 0.64, to: 1.38 }
const ASK = 1.34
/** Where a link to the questions lands (also .anchor in the stylesheet). */
const QUESTIONS_AT = 1.75
const OUT = { from: 2.45, to: 3.05 }

const QUESTIONS = [1, 2, 3, 4, 5] as const
const UPRIGHT = '(max-aspect-ratio: 11/10)'
const SIDEWAYS = '(max-height: 500px) and (min-aspect-ratio: 11/10)'
const FRAME = 1000 / 60
/** Sharper than this is not worth the work, and a screen that cannot keep up gets a little less. */
const DENSITY = 2
const SHARPNESS = [1, 0.75, 0.6]
/** In ms: frames that take this long, for so long in a row. Browsers give a covered window one frame a second. */
const SLOW = { frame: 34, covered: 900, total: 1300 }

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const between = (x: number, from: number, to: number) => clamp((x - from) / (to - from))
const smooth = (x: number) => x * x * (3 - 2 * x)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
/** The lamp of the evening: how far its light reaches, and where it hangs, in plate radii from the plate. */
const LAMP = { beside: { pool: 1.46, x: 0.6, y: -0.62 }, under: { pool: 0.8, x: 0.66, y: -0.14 } }

const mix = (a: number, b: number, t: number) => a + (b - a) * t

export default function FinalScene() {
  const t = useTranslations('home.finalCta')
  const ask = useTranslations('home.faq')
  const { openModal } = useModal()
  const locale = useLocale()
  const calm = useStill()
  const [failed, setFailed] = useState(false)
  const still = calm || failed

  const [chosen, setChosen] = useState(0)
  const chosenRef = useRef(0)
  /** What is served on the plate. */
  const servings = useRef<string[]>([])
  useEffect(() => {
    servings.current = QUESTIONS.map((n) => ask(`s${n}`))
  }, [ask])

  const trackRef = useRef<HTMLDivElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const inRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const dishRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const askRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const markRef = useRef<HTMLSpanElement>(null)

  const split = useHeroHover(pinRef, still, locale)

  useEffect(() => {
    const button = buttonRef.current
    return still || !button ? undefined : magnet(button)
  }, [still])

  useEffect(() => {
    const track = trackRef.current
    const pin = pinRef.current
    const inner = inRef.current
    const canvas = canvasRef.current
    const head = headRef.current
    const dish = dishRef.current
    const button = buttonRef.current
    const questions = askRef.current
    if (failed || !track || !pin || !inner || !canvas || !head || !dish || !button || !questions) return
    const mark = markRef.current
    const list = listRef.current

    const upright = window.matchMedia(UPRIGHT)
    const sideways = window.matchMedia(SIDEWAYS)
    let scene: Cloche | null = null
    let vw = 1
    let vh = 1
    let screen = 1
    /** The middle of the plate and its radius, in the first part and with the questions. */
    let first = { x: 0, y: 0, r: 1 }
    let second = { x: 0, y: 0, r: 1 }
    let dishSize = { w: 1, h: 1 }

    let scrolled = -9
    let clock = 0
    let top = 0 // of the scene on the screen
    let mouse: { x: number; y: number } | null = null
    let onPlate = chosenRef.current // the question whose answer is on the plate
    let uncovered = false
    let tremble = 0

    const lifted = spring() // how far the cloche is open
    const aside = spring() // how far it has gone off to the right
    const near = spring() // the cursor is on it
    const pop = spring() // the button
    const marker = spring(-1)
    const look = { x: spring(), y: spring() }
    const lean = { x: spring(), y: spring() }
    const fork = spring() // picked up
    const knife = spring()
    const touch = { x: 0, y: 0, at: spring() }
    const lid = { x: 0, y: 0, z: 0, pitch: 0, roll: 0 }

    const step = (risen: number) => {
      const open = calm ? 1 : scrolled > LIFT ? 1 - smooth(between(scrolled, CLOSE.from, CLOSE.to)) : 0
      pull(lifted, open, 0.022, 0.86, 0.0002)
      if (lifted.at < 0) {
        lifted.at = 0
        lifted.speed *= -0.25
      }
      // With another question chosen it covers the plate first, and takes the new answer's place only then.
      const waiting = chosenRef.current !== onPlate
      const away = scrolled > ASK && scrolled < OUT.from + 0.1 && risen > 0.94 && !waiting
      pull(aside, away ? 1 : 0, waiting ? 0.05 : 0.024, waiting ? 0.8 : 0.82, 0.0005)
      if (aside.at < 0) aside.at = aside.speed = 0
      if (waiting && aside.at < 0.03) onPlate = chosenRef.current
      // What is uncovered trembles for a moment.
      const clear = aside.at > 0.3
      if (clear && !uncovered) tremble = 1
      uncovered = clear
      tremble = tremble < 0.002 ? 0 : tremble * 0.968
      // From here on the cursor is over the table, seen from above.
      const onTable = mouse && scrolled > ASK && uncovered ? { x: (mouse.x - second.x) / second.r, y: (mouse.y - top - second.y) / second.r } : null
      const overDish = onTable !== null && Math.hypot(onTable.x, onTable.y) < 0.95
      if (onTable && overDish) {
        const moved = Math.hypot(onTable.x - touch.x, onTable.y - touch.y)
        if (touch.at.at > 0.1) tremble = Math.min(Math.max(tremble, 0.5), tremble + moved * 0.35)
        touch.x = onTable.x
        touch.y = onTable.y
      }
      pull(touch.at, overDish ? 1 : 0, 0.05, 0.8, 0.001)
      const reaches = (x: number) => (onTable && Math.abs(onTable.x - x) < 0.16 && Math.abs(onTable.y) < 1 ? 1 : 0)
      pull(fork, reaches(-1.2), 0.06, 0.78, 0.001)
      pull(knife, reaches(1.17), 0.06, 0.78, 0.001)
      const middle = mouse && scene?.spot([0, 0.35, 0], true)
      const over = mouse && middle && scrolled > LIFT && scrolled < CLOSE.from + 0.1
        ? clamp(1.25 - Math.hypot(mouse.x - middle.x, mouse.y - top - middle.y) / (first.r * 0.95))
        : 0
      pull(near, over, 0.05, 0.82, 0.001)
      pull(pop, lifted.at > 0.42 && scrolled < CLOSE.to ? 1 : 0, 0.09, 0.72, 0.001)
      const mx = mouse ? mouse.x / vw - 0.5 : 0
      const my = mouse ? (mouse.y - top) / vh - 0.5 : 0
      // The reflections wander a little by themselves.
      pull(look.x, mx * 0.9 + Math.sin(clock * 0.31) * 0.1, 0.03, 0.82, 0)
      pull(look.y, my * 0.45 + Math.sin(clock * 0.23) * 0.05, 0.03, 0.82, 0)
      pull(lean.x, mx, 0.04, 0.82, 0)
      pull(lean.y, my, 0.04, 0.82, 0)
    }

    /** Where the cloche is; `reach` is how far it has to go to be off the screen. */
    const pose = (reach: number) => {
      const open = lifted.at
      const over = Math.sin(Math.PI * clamp(aside.at)) // it goes in a bow, a little tilted
      lid.x = aside.at * reach
      lid.y = 0.062 + open * (0.2 + near.at * 0.045 + Math.sin(clock * 1.15) * 0.018) + over * 0.16
      lid.z = -open * 0.46
      lid.pitch = -open * (0.72 + near.at * 0.06 + lean.y.at * 0.08 - Math.sin(clock * 0.9) * 0.012)
      lid.roll = -open * (lean.x.at * 0.16 + Math.sin(clock * 0.7) * 0.012) - over * 0.12
    }

    /** The button lies on the plate, and disappears behind the edge of the cloche. */
    const drawDish = (at: Cloche, size: number) => {
      const place = at.spot([0, 0.06, 0.02])
      const grown = clamp(pop.at, 0, 1.3) * size
      const shown = grown > 0.02 && scrolled < RISE.to
      dish.style.opacity = shown ? '1' : '0'
      dish.style.pointerEvents = pop.at > 0.6 && shown ? '' : 'none'
      if (!shown) return
      const { w, h } = dishSize
      const x = place.x - w / 2
      const y = place.y - h * 0.62 - (1 - clamp(pop.at)) * h * 0.1
      dish.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${grown.toFixed(4)})`

      const edge = Array.from({ length: 25 }, (_, i) => {
        const angle = (Math.PI * i) / 24
        return at.spot([-Math.cos(angle) * LID_EDGE, 0, Math.sin(angle) * LID_EDGE], true)
      })
      const edgeAt = (px: number) => {
        const i = Math.max(1, edge.findIndex((point) => point.x >= px))
        const [a, b] = [edge[i - 1], edge[i]]
        return mix(a.y, b.y, clamp((px - a.x) / (b.x - a.x || 1)))
      }
      const cut = Array.from({ length: 9 }, (_, i) => {
        const part = i / 8
        return [part * w, (edgeAt(x + w / 2 + (part - 0.5) * w * grown) - (y + h / 2)) / grown + h / 2]
      })
      dish.style.clipPath = cut.some(([, cy]) => cy > -2)
        ? `polygon(${cut.map(([cx, cy]) => `${cx.toFixed(1)}px ${cy.toFixed(1)}px`).join(', ')}, ${w + 40}px ${h + 60}px, -40px ${h + 60}px)`
        : ''
    }

    const draw = (steps: number) => {
      if (!scene) return
      const risen = calm ? 0 : easeInOut(between(scrolled, RISE.from, RISE.to))
      const night = calm ? 0 : smooth(between(scrolled, DUSK.from, DUSK.to))
      const out = calm ? 0 : smooth(between(scrolled, OUT.from, OUT.to))
      for (let n = 0; n < steps; n++) step(risen)

      const radius = mix(first.r, second.r, 1 - (1 - risen) ** 1.8)
      const x = mix(first.x, second.x, risen)
      pose((vw - x) / radius + 1.1)
      scene.aim({
        width: vw,
        height: screen,
        x,
        y: mix(first.y, second.y, 1 - (1 - risen) ** 2.2),
        radius,
        height3d: mix(15 - lean.y.at * 3, 90, risen),
        distance: mix(5, 6.5, risen),
        lid,
      })
      // On an upright screen the texts are above and under the plate, so there the light hangs lower and ends sooner.
      const lamp = upright.matches ? LAMP.under : LAMP.beside
      const breath = 1 + 0.018 * Math.sin(clock * 0.7)
      if (risen > 0.5) cook(onPlate)
      scene.draw({
        pool: Math.exp(mix(Math.log(40), Math.log(lamp.pool * breath), night)) * (1 - out * 0.55),
        night,
        power: 1 - smooth(between(out, 0.25, 1)),
        glow: clamp(pop.at) * (1 - risen),
        look: [look.x.at, look.y.at],
        dish: risen > 0.9 ? onPlate : -1,
        tremble,
        clock,
        laid: smooth(between(risen, 0.45, 1)),
        lift: [fork.at, knife.at],
        lamp: [lamp.x + look.x.at * 0.22, lamp.y + look.y.at * 0.3],
        touch: [touch.x, touch.y, touch.at.at],
      })
      drawDish(scene, radius / first.r)
      if (calm) return

      const gone = smooth(between(scrolled, CLOSE.from, CLOSE.from + 0.3))
      head.style.opacity = gone ? `${1 - gone}` : ''
      head.style.transform = gone ? `translateY(${(-gone * 50).toFixed(1)}px)` : ''
      head.toggleAttribute('data-asleep', gone === 1)

      const asked = scrolled > ASK - 0.06 && out < 0.12
      questions.toggleAttribute('data-shown', asked)
      questions.toggleAttribute('data-asleep', !asked)
      const open = list?.querySelectorAll<HTMLElement>('h3')[chosenRef.current]
      if (mark && open) {
        const goal = (open.offsetParent as HTMLElement).offsetTop + open.offsetHeight / 2
        if (marker.at < 0) marker.at = goal
        for (let n = 0; n < steps; n++) pull(marker, goal, 0.07, 0.74, 0.02)
        mark.style.transform = `translateY(${marker.at.toFixed(2)}px) scale(${(1 + Math.abs(marker.speed) * 0.012).toFixed(3)})`
      }
    }

    /* ---------- Running it ---------- */

    /** Not the section's own box, which the pricing section moves about while its walls are opening. */
    const block = track.offsetParent as HTMLElement | null
    const page = block?.offsetParent ?? document.body
    const read = () => -(page.getBoundingClientRect().top + (block?.offsetTop ?? 0) + track.offsetTop) / screen
    /** Something always moves here, so it keeps drawing for as long as the section is on the screen. */
    const visible = (at: number) => at > SEEN && at < track.offsetHeight / screen + 0.05

    let frame = 0
    let last = 0
    let sharpness = 0
    let slow = 0
    let before = 0
    const fit = () => scene?.size(vw, screen, Math.max(1, Math.min(window.devicePixelRatio || 1, DENSITY) * SHARPNESS[sharpness]))
    const tick = (now: number) => {
      // Fixed steps, so the springs feel the same on a 60 Hz and a 120 Hz screen.
      const steps = Math.min(4, Math.floor((now - last) / FRAME + 0.1))
      if (steps < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      last = Math.max(last + steps * FRAME, now - FRAME)
      scrolled = read()
      if (!visible(scrolled) || document.hidden) {
        frame = 0
        return
      }
      const took = now - before
      slow = took > SLOW.frame && took < SLOW.covered ? slow + took : 0
      before = now
      if (slow > SLOW.total && sharpness < SHARPNESS.length - 1) {
        sharpness++
        slow = 0
        fit()
      }
      clock += (steps * FRAME) / 1000
      if (mouse) top = inner.getBoundingClientRect().top
      draw(steps)
      frame = requestAnimationFrame(tick)
    }
    const wake = () => {
      if (calm || frame || !scene) return
      const at = read()
      if (!visible(at)) return
      scrolled = at
      last = before = performance.now() - FRAME
      frame = requestAnimationFrame(tick)
    }

    const measure = () => {
      vw = inner.clientWidth
      vh = calm ? Math.min(inner.clientHeight, window.innerHeight) : inner.clientHeight
      screen = calm ? vh : pin.clientHeight
      const under = head.offsetTop + head.offsetHeight
      // The questions as high as they get: with the longest answer open. So nothing but the list itself ever moves.
      const answers = [...questions.querySelectorAll<HTMLElement>('p')].map((text) => text.offsetHeight)
      const longest = Math.max(0, ...answers)
      if (upright.matches && !sideways.matches) {
        const r = Math.min(vw * 0.44, (vh * 0.95 - under) / 1.5)
        first = { x: vw / 2, y: under + (vh - under) * 0.5 + r * 0.42, r }
        // Title, plate, questions: the plate gets what the questions leave, and they stand closer if that is little.
        const title = questions.firstElementChild as HTMLElement
        const from = title.offsetTop + title.offsetHeight
        const space = Math.max(12, vh * 0.026)
        const room = vh * 0.97 - from - space * 2 - longest
        const texts = [...questions.querySelectorAll<HTMLElement>('h3 button > span')].map((text) => text.offsetHeight + 12)
        const rows = (row: number) => texts.reduce((sum, text) => sum + Math.max(row, text), 0)
        const plateR = Math.min(vw * 0.35, Math.max(86, (room - rows(clamp(vh * 0.052, 34, 62))) / 2))
        let row = 70
        while (row > 28 && rows(row) > room - plateR * 2) row--
        const spare = Math.max(0, room - plateR * 2 - rows(row))
        second = { x: vw / 2, y: from + space + spare * 0.35 + plateR, r: plateR }
        questions.style.setProperty('--list', `${(second.y + plateR + space + spare * 0.3).toFixed(1)}px`)
        questions.style.setProperty('--row', `${row.toFixed(1)}px`)
      } else {
        if (sideways.matches) {
          first = { x: vw * 0.71, y: vh * 0.72, r: Math.min(vw * 0.23, vh * 0.5) }
          const plateR = Math.min(vw * 0.16, vh * 0.4)
          second = { x: vw * 0.96 - plateR * 1.28, y: vh * 0.51, r: plateR }
        } else {
          const r = Math.min(vw * 0.27, (vh * 0.95 - under) / 1.43)
          first = { x: vw / 2, y: vh * 0.945 - r * 0.3, r }
          const plateR = Math.min(vw * 0.188, vh * 0.345, 372)
          second = { x: vw - Math.max(vw * 0.055, vw / 2 - 840) - plateR * 1.28, y: vh * 0.51, r: plateR }
        }
        const open = questions.querySelector<HTMLElement>('[data-open] p')?.parentElement?.offsetHeight ?? 0
        questions.style.setProperty('--top', `${Math.max(vh * 0.06, vh * 0.505 - (questions.offsetHeight - open + longest) / 2).toFixed(1)}px`)
      }
      dish.style.setProperty('--r', `${(first.r * (upright.matches || sideways.matches ? 1.22 : 1)).toFixed(1)}px`)
      dishSize = { w: dish.offsetWidth, h: dish.offsetHeight }
      marker.at = -1
      fit()
      if (calm) {
        lifted.at = pop.at = 1
        draw(0)
      } else {
        scrolled = read()
        if (visible(scrolled)) draw(0)
        wake()
      }
    }

    /** The answers are cooked one by one, when the browser has a moment, or when one has to be served. */
    let font = ''
    let waitingForIdle = 0
    const cooked = new Set<number>()
    const cook = (i: number) => {
      const text = servings.current[i]
      if (!text || !font || !scene || cooked.has(i)) return
      cooked.add(i)
      scene.cook(i, text, font)
    }
    const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 60))
    const stopIdle = window.cancelIdleCallback ?? window.clearTimeout
    const cookAll = () => {
      const next = QUESTIONS.findIndex((_, i) => !cooked.has(i))
      if (next < 0 || !scene) return
      cook(next)
      waitingForIdle = idle(cookAll, { timeout: 400 })
    }

    let here = true
    const start = () => {
      scene = createCloche(canvas)
      if (!scene) return setFailed(true)
      measure()
      if (calm) return
      cooked.clear()
      const family = getComputedStyle(pin).fontFamily
      document.fonts.load(`600 40px ${family}`).catch(() => []).then(() => {
        if (!here) return
        font = family
        waitingForIdle = idle(cookAll, { timeout: 400 })
      })
    }
    document.fonts.ready.then(() => here && scene && measure())
    // The 3D scene is only built once the visitor comes near it.
    const approach = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      approach.disconnect()
      start()
    }, { rootMargin: '150% 0px' })
    approach.observe(track)

    const onLost = (e: Event) => {
      e.preventDefault()
      cancelAnimationFrame(frame)
      frame = 0
      scene = null
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY }
    }
    const onLeave = () => {
      mouse = null
    }
    // A tap on the cloche makes it jump, and so does the button under it.
    const onClick = (e: MouseEvent) => {
      if (scrolled > ASK && Math.hypot(e.clientX - second.x, e.clientY - inner.getBoundingClientRect().top - second.y) < second.r) tremble = 1.3
      const middle = scene?.spot([0, 0.4, 0], true)
      if (!middle || scrolled > CLOSE.from) return
      const edge = inner.getBoundingClientRect().top
      if (!button.contains(e.target as Node) && Math.hypot(e.clientX - middle.x, e.clientY - edge - middle.y) < first.r * 0.7) lifted.speed -= 0.085
    }
    // Who comes here with the keyboard gets to see what has the focus.
    const onFocus = (e: FocusEvent) => {
      const inQuestions = questions.contains(e.target as Node)
      const seen = inQuestions ? questions.hasAttribute('data-shown') : scrolled > LIFT && scrolled < CLOSE.from
      if (seen || calm) return
      window.scrollTo({ top: window.scrollY + (((inQuestions ? QUESTIONS_AT : 0.05) - read()) * screen), behavior: 'instant' })
    }

    const observer = new ResizeObserver(() => scene && measure())
    for (const element of [pin, inner, head]) observer.observe(element)
    window.addEventListener('scroll', wake, { passive: true })
    document.addEventListener('visibilitychange', wake)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', start)
    pin.addEventListener('pointermove', onMove)
    pin.addEventListener('pointerleave', onLeave)
    pin.addEventListener('click', onClick)
    pin.addEventListener('focusin', onFocus)
    return () => {
      here = false
      cancelAnimationFrame(frame)
      stopIdle(waitingForIdle)
      approach.disconnect()
      observer.disconnect()
      window.removeEventListener('scroll', wake)
      document.removeEventListener('visibilitychange', wake)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', start)
      pin.removeEventListener('pointermove', onMove)
      pin.removeEventListener('pointerleave', onLeave)
      pin.removeEventListener('click', onClick)
      pin.removeEventListener('focusin', onFocus)
      for (const element of [head, dish, questions, mark]) element?.removeAttribute('style')
      for (const element of [head, questions]) element?.removeAttribute('data-asleep')
    }
  }, [calm, failed, locale])

  const choose = (i: number) => {
    chosenRef.current = i
    setChosen(i)
  }
  const answer = (n: number) => ask(`a${n}`, { limit: STARTER_MONTHLY_BOOKING_LIMIT, days: TRIAL_DAYS })

  return (
    <div ref={trackRef} className={s.track} data-still={still || undefined} data-failed={failed || undefined}>
      <span id="faq" className={s.anchor} aria-hidden="true" />
      <div ref={pinRef} className={s.pin}>
        <canvas ref={canvasRef} className={s.canvas} aria-hidden="true" />
        <div ref={inRef} className={s.in}>
          <section id="final-cta" aria-labelledby="final-title">
            <div ref={headRef} className={s.head}>
              <h2 id="final-title"><HoverText split={split}>{t('title')}</HoverText></h2>
              <div className={s.sub}><HoverText split={split}>{t('sub')}</HoverText></div>
            </div>
            <div ref={dishRef} className={s.dish}>
              <button ref={buttonRef} type="button" onClick={openModal} className={cx(pill.btn, pill.fill, s.go)}>
                <span className={pill.roll} data-x={t('cta')}>{t('cta')}</span>
              </button>
            </div>
          </section>
          <section aria-labelledby="faq-title">
            <div ref={askRef} className={s.ask}>
              <h2 id="faq-title" className={s.rise}><HoverText split={split}>{ask('title')}</HoverText></h2>
              {still ? (
                QUESTIONS.map((n) => (
                  <div key={n} className={s.written}>
                    <h3>{ask(`q${n}`)}</h3>
                    <p><strong>{ask(`s${n}`)}</strong> {answer(n)}</p>
                  </div>
                ))
              ) : (
                <>
                  <div className={cx(s.sub, s.rise)} style={{ '--n': 1 } as React.CSSProperties}><HoverText split={split} small>{ask('sub')}</HoverText></div>
                  <div ref={listRef} className={s.list}>
                    <span ref={markRef} className={s.mark} aria-hidden="true" />
                    {QUESTIONS.map((n, i) => (
                      <div key={n} className={cx(s.item, s.rise)} data-open={i === chosen || undefined} style={{ '--n': i + 2 } as React.CSSProperties}>
                        <h3>
                          <button
                            type="button"
                            id={`faq-q-${n}`}
                            aria-expanded={i === chosen}
                            aria-disabled={i === chosen || undefined}
                            aria-controls={`faq-a-${n}`}
                            onClick={() => choose(i)}
                          >
                            <HoverText split={split} small>{ask(`q${n}`)}</HoverText>
                          </button>
                        </h3>
                        <div id={`faq-a-${n}`} role="region" aria-labelledby={`faq-q-${n}`} className={s.more}>
                          <div>
                            <p><span className={s.spoken}>{ask(`s${n}`)} </span>{answer(n)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
