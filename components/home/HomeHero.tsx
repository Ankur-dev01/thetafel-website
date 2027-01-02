'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { useModal } from '@/components/ui/ModalContext'
import pill from '@/components/ui/pill.module.css'
import HeroGradient from './HeroGradient'
import HeroHand from './HeroHand'
import HeroPhone from './HeroPhone'
import HoverText from './HoverText'
import { useHeroHover } from './useHeroHover'
import s from './hero.module.css'
import { cx } from './layout'

/*
 * Hero and commission section in one pinned scene. Everything follows `pos`, the number of screens
 * scrolled: 0.1-0.8 the hand is raised, 0.8-2.4 it holds still while the app changes, 2.4-3.5 the
 * phone opens into the commission section, 3.2-4.2 that section settles. With reduced motion nothing
 * is pinned: the CSS stacks both sections as plain blocks and the scroll code below does not run.
 */

const REDUCED = '(prefers-reduced-motion: reduce)'
const subscribeReduced = (notify: () => void) => {
  const query = window.matchMedia(REDUCED)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

/** Measurements of the cut-out photo hand.webp, as parts of its width or height. */
const HAND = { ratio: 1414 / 2122, screenW: 0.2328, screenH: 0.7655, screenTop: 0.121, radius: 0.0385, palm: 0.8927, bezel: 0.0137 }

/**
 * Logo tiles. `spot` is where the visible tile sits in its image: centre x and y and size as parts of
 * the image, and how far it is turned compared with tile-right.webp. The left one is out of focus and
 * gets the sharp version laid over it when the cursor comes near.
 */
const TILES = [
  { src: 'tile-left', w: 519, h: 519, className: s.tileLeft, spot: '0.564 0.469 0.72 50', sharp: true },
  { src: 'tile-right', w: 407, h: 412, className: s.tileRight, spot: '0.5 0.5 0.9 0', sharp: false },
  { src: 'tile-low', w: 360, h: 360, className: s.tileLow, spot: '0.5 0.5 0.9 0', sharp: false },
]

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const between = (x: number, from: number, to: number) => clamp((x - from) / (to - from))
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2)
const easeOut = (x: number) => 1 - (1 - x) ** 3
const smooth = (x: number) => x * x * (3 - 2 * x)

export default function HomeHero() {
  const t = useTranslations('home.hero')
  const tc = useTranslations('home.commission')
  const locale = useLocale() === 'en' ? 'en' : 'nl'
  const { openModal } = useModal()
  const still = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false)

  const [beat, setBeat] = useState(0)
  const [screen, setScreen] = useState(0)

  const posRef = useRef(0)
  const sceneRef = useRef<HTMLDivElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const isleRef = useRef<HTMLDivElement>(null)
  const tileRefs = useRef<Array<HTMLDivElement | null>>([])
  const openingRef = useRef<HTMLElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const lineRefs = useRef<Array<HTMLElement | null>>([])
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([])
  const cardsRef = useRef<HTMLImageElement>(null)

  const split = useHeroHover(sceneRef, still, locale)
  const beats = [
    { title: t('beat1Title'), sub: t('beat1Sub') },
    { title: t('beat2Title'), sub: t('beat2Sub') },
  ]

  useEffect(() => {
    const scene = sceneRef.current
    const copy = copyRef.current
    const probe = probeRef.current
    const hand = handRef.current
    const glass = screenRef.current
    const isle = isleRef.current
    const opening = openingRef.current
    const glow = glowRef.current
    const cards = cardsRef.current
    if (still || !scene || !copy || !probe || !hand || !glass || !isle || !opening || !glow || !cards) return

    let vw = 0
    let vh = 1
    let current = -1
    const box = { w: 0, h: 0, top: 0, r: 0, scale: 1, raised: 0 }

    const measure = () => {
      vw = scene.clientWidth
      vh = scene.clientHeight
      const w = hand.offsetWidth
      const h = w * HAND.ratio
      box.w = w * HAND.screenW
      box.h = h * HAND.screenH
      box.top = hand.offsetTop + h * HAND.screenTop
      box.r = w * HAND.radius
      // Raised: the phone's top edge at --R and the bottom of the palm at the bottom of the screen.
      const rest = probe.offsetHeight
      box.scale = Math.max(1, (vh + 3 - rest) / (h * HAND.palm))
      box.raised = rest + h * HAND.bezel * box.scale
    }

    const draw = () => {
      const pos = posRef.current
      const next = pos < 0.42 ? 0 : pos < 1.5 ? 1 : pos < 2.42 ? 2 : 3
      if (next !== current) {
        current = next
        setBeat(next)
        setScreen(Math.min(next, 2))
      }

      const lift = smooth(between(pos, 0.08, 0.8))
      const zoom = easeInOut(between(pos, 2.4, 3.5))
      const full = Math.max(vw / box.w, vh / box.h) * 1.12
      const from = 1 + (box.scale - 1) * lift
      const fromTop = box.top + (box.raised - box.top) * lift
      const scale = Math.exp(Math.log(from) + Math.log(full / from) * zoom)
      const top = fromTop + (-box.r * full * 0.7 - fromTop) * zoom
      hand.style.transform = lift ? `translate3d(0, ${top - box.top}px, 0) scale(${scale})` : 'none'

      const gone = between(pos, 0.04, 0.34)
      copy.style.opacity = `${1 - gone}`
      copy.style.transform = `translateY(${-70 * gone}px)`
      copy.style.visibility = gone === 1 ? 'hidden' : 'visible'

      // Logo tiles: each at its own depth, pushed aside when the phone opens.
      const drift = Math.min(pos, 2.4)
      const tiles = [
        [-26 * zoom, -5 * drift, -5 * drift],
        [26 * zoom + 3 * lift, -62 * lift - 4 * drift, 9 * lift],
        [28 * zoom, 46 * (1 - lift) - 4 * drift, 7 * (1 - lift) - 3 * drift],
      ]
      tiles.forEach(([x, y, turn], i) => {
        const tile = tileRefs.current[i]
        if (tile) tile.style.transform = `translate3d(${x}vw, ${y}vh, 0) rotate(${turn}deg)`
      })

      // The commission section is clipped to the phone screen and grows with it.
      const seen = between(pos, 2.5, 2.82)
      const side = (vw - box.w * scale) / 2
      opening.style.visibility = seen ? 'visible' : 'hidden'
      opening.style.opacity = `${seen}`
      opening.style.clipPath = zoom >= 1 ? 'none' : `inset(${top}px ${side}px ${vh - top - box.h * scale}px ${side}px round ${box.r * scale}px)`
      isle.style.opacity = `${1 - seen}`
      glass.classList.toggle(s.dark, seen === 1) // no edge of the app may peek out beside it
      glow.style.transform = `translateY(${(1 - easeOut(between(pos, 2.65, 3.7))) * 100}%)`
      const title = between(pos, 3.25, 3.9)
      lineRefs.current.forEach((line, i) => {
        if (line) line.style.transform = `translateY(${110 * (1 - easeOut(between(title, i * 0.18, 0.75 + i * 0.18)))}%)`
        line?.parentElement?.classList.toggle(s.settled, title === 1) // letters may leave the line once it is up
      })
      wordRefs.current.forEach((word, i) => {
        if (word) word.style.opacity = `${between(pos, 3.5 + i * 0.04, 3.75 + i * 0.04)}`
      })
      const rise = easeOut(between(pos, 3.1, 4.25))
      cards.style.transform = `translateY(${(1 - rise) * 80}vh) rotate(${16 - 18 * rise}deg) scale(${0.8 + 0.2 * rise})`
    }

    const goal = () => Math.max(0, window.scrollY) / vh
    let frame = 0
    const tick = () => {
      const target = goal()
      const distance = target - posRef.current
      posRef.current = Math.abs(distance) < 0.0008 ? target : posRef.current + distance * 0.14
      // Past the scene there is nothing left to draw.
      if (Math.min(posRef.current, target) < 5.6) draw()
      frame = posRef.current === target ? 0 : requestAnimationFrame(tick)
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }

    // The scene resizes with the window, with device rotation and when fonts or images settle.
    const observer = new ResizeObserver(() => {
      measure()
      draw()
      wake()
    })
    measure()
    posRef.current = goal()
    draw()
    observer.observe(scene)
    window.addEventListener('scroll', wake, { passive: true })

    const moved = [hand, copy, opening, isle, glow, cards, ...tileRefs.current, ...lineRefs.current, ...wordRefs.current]
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', wake)
      moved.forEach((element) => element?.removeAttribute('style'))
      glass.classList.remove(s.dark)
      posRef.current = 0
    }
  }, [still, locale])

  return (
    <div id="hero" className={s.track}>
      <div ref={sceneRef} className={s.scene}>
        <section className={s.stage}>
          <HeroGradient posRef={posRef} still={still} />

          <div ref={copyRef} className={s.copy}>
            <div>
              <h1 className={s.title}><HoverText split={split}>{t('title')}</HoverText></h1>
              <p className={s.sub}><HoverText split={split}>{t('sub')}</HoverText></p>
            </div>
            <div className={s.cta}>
              <button type="button" onClick={openModal} className={cx(pill.btn, pill.white, pill.fill)}>
                <span className={pill.roll} data-x={t('ctaPrimary')}>{t('ctaPrimary')}</span>
              </button>
              <a href="#pricing" className={cx(pill.btn, pill.glass, pill.fill)}>
                <span className={pill.roll} data-x={t('ctaSecondary')}>{t('ctaSecondary')}</span>
              </a>
            </div>
          </div>

          <i ref={probeRef} className={s.probe} aria-hidden="true" />
          {beats.map((line, i) => (
            <div key={line.title} className={cx(s.beat, i === beat - 1 && s.on, i < beat - 1 && s.past)}>
              <h2><HoverText split={split}>{line.title}</HoverText></h2>
              <p><HoverText split={split}>{line.sub}</HoverText></p>
            </div>
          ))}

          {TILES.map((tile, i) => (
            <div key={tile.src} ref={(el) => { tileRefs.current[i] = el }} className={cx(s.tile, tile.className)}>
              <div data-tile={tile.spot}>
                <div className={s.tileFloat}>
                  <Image src={`/images/home/hero/${tile.src}.webp`} alt="" width={tile.w} height={tile.h} unoptimized loading="eager" />
                  <div className={cx(s.face, tile.sharp && s.sharp)} style={{ '--face': `url(/images/home/hero/${tile.sharp ? 'tile-right' : tile.src}.webp)` } as CSSProperties}>
                    <i className={s.light} />
                  </div>
                </div>
              </div>
            </div>
          ))}

          <div ref={handRef} className={s.hand}>
            <div className={s.lift}>
              <HeroHand alt={t('phoneAlt')} screen={screen} posRef={posRef} still={still}>
                <HeroPhone locale={locale} screen={screen} onScreen={setScreen} screenRef={screenRef} posRef={posRef} still={still} />
                <div ref={isleRef} className={s.isle} />
              </HeroHand>
            </div>
          </div>
        </section>

        <section ref={openingRef} className={s.opening}>
          <div ref={glowRef} className={s.glow} aria-hidden="true" />
          <div className={s.openingIn}>
            <div>
              <h2>
                <span><i ref={(el) => { lineRefs.current[0] = el }}><HoverText split={split}>{tc('title1')}</HoverText></i></span>
                {' '}
                <span><i ref={(el) => { lineRefs.current[1] = el }}><HoverText split={split}>{tc('title2')}</HoverText></i></span>
              </h2>
              <p data-testid="commission-sub">
                <HoverText split={split} wordRef={(el, i) => { wordRefs.current[i] = el }}>{tc('sub')}</HoverText>
              </p>
            </div>
            <Image
              ref={cardsRef}
              src="/images/home/hero/commission-cards.webp"
              alt={tc('cardsAlt')}
              width={1320}
              height={1011}
              unoptimized
              loading="eager"
              fetchPriority="low"
              className={s.cards}
            />
          </div>
        </section>
      </div>
      {/* Where a link to #commission lands: the scroll position at which that section has settled. */}
      <span id="commission" className={s.anchor} aria-hidden="true" />
    </div>
  )
}
