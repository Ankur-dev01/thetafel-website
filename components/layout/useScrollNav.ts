'use client'

import { useEffect, type RefObject } from 'react'
import { FALL, liquidGlow, liquidPath, type Pill } from './liquid'

/** How long the bar stays, in ms, after the last scroll, mouse move near it, or tap. */
const STAY = { scroll: 1100, mouse: 2400, tap: 3200 }
const LASTS = { in: 860, out: 620 }
/** The strip along the top of the screen where a moving mouse or a tap calls the bar up. */
const TOP_STRIP = 76
/** The contents come in once the glass is this far. */
const CONTENTS_AT = 0.63

/**
 * The homepage hero keeps the bar in place for this many screens of scrolling, which is when the phone
 * has opened into the next section (see `pos` in components/home/HomeHero.tsx).
 */
const HERO_SCREENS = { motion: 2.7, still: 0.9 }

/** Sections with a light background behind the bar; `until` is the part of the section that is light. */
const LIGHT: Record<string, number> = { 'hero-light': 1, 'products-light': 1, 'how-light': 1, 'cta-light': 1, faq: 0.24 }

/**
 * In the homepage hero the navbar is always there; the first scroll melts it into a drop that runs out
 * again. Everywhere else it only shows while the page is being scrolled, and also for the keyboard
 * (focus), for a mouse that moves to the top of the screen and for a tap there, so it can always be
 * reached.
 *
 * Sets data-in (contents shown, clickable) and data-tone ("light" or "dark", the page behind it) on the
 * header. `busy` keeps it in place, for the open menu.
 */
export function useScrollNav(header: RefObject<HTMLElement | null>, busy: RefObject<boolean>, lightPage: boolean) {
  useEffect(() => {
    const root = header.current
    const bar = root?.querySelector<HTMLElement>('[data-bar]')
    const glass = root?.querySelector<HTMLElement>('[data-glass]')
    const rim = root?.querySelector<SVGPathElement>('[data-rim]')
    if (!root || !bar || !glass || !rim) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

    let p = 0
    let wanted = false
    let melting = false
    let atTop = window.scrollY < 4
    let frame = 0
    let then = 0
    let leave = 0
    let toning = 0
    let lastY = window.scrollY
    let pills: Pill[] = []
    let line = 0
    let height = 0

    const measure = () => {
      const islands = [...bar.querySelectorAll<HTMLElement>('[data-island]')].filter((el) => el.offsetWidth)
      pills = islands.map((el) => ({ center: el.offsetLeft - glass.offsetLeft + el.offsetWidth / 2, width: el.offsetWidth }))
      height = islands[0]?.offsetHeight ?? 0
      line = (islands[0]?.offsetTop ?? 0) - glass.offsetTop + height / 2
    }

    const draw = () => {
      const d = liquidPath(p, pills, line, height)
      glass.style.visibility = rim.style.visibility = d ? 'visible' : 'hidden'
      glass.style.clipPath = `path("${d || 'M0 0'}")`
      glass.style.setProperty('--glow', liquidGlow(p).toFixed(3))
      rim.setAttribute('d', d)
      root.toggleAttribute('data-in', wanted && !melting && p >= CONTENTS_AT)
    }

    const tick = (now: number) => {
      const step = Math.min(now - then, 40)
      then = now
      const rising = wanted && !melting
      p = calm.matches ? Number(wanted) : Math.min(1, Math.max(0, p + (rising ? step / LASTS.in : -step / LASTS.out)))
      // Back to the single drop, where it waits on the bar's own line: run out again.
      if (melting && p <= FALL) {
        melting = false
        p = FALL
      }
      draw()
      frame = p === Number(wanted) && !melting ? 0 : requestAnimationFrame(tick)
    }

    const run = () => {
      if (frame) return
      then = performance.now()
      frame = requestAnimationFrame(tick)
    }

    const go = (show: boolean) => {
      if (wanted === show) return
      wanted = show
      if (show) measure()
      else melting = false
      run()
    }

    const inHero = () => {
      const hero = document.getElementById('hero')
      return !!hero && window.scrollY < window.innerHeight * (calm.matches ? HERO_SCREENS.still : HERO_SCREENS.motion)
    }

    const held = () => busy.current || !!root.querySelector(':focus-visible')

    const stay = (ms: number) => {
      go(true)
      window.clearTimeout(leave)
      leave = window.setTimeout(() => {
        if (inHero()) return
        if (held()) stay(STAY.scroll)
        else go(false)
      }, ms)
    }

    const tone = () => {
      const y = 44
      const over = (el: Element | null, share = 1) => {
        const box = el?.getBoundingClientRect()
        return !!box && box.top <= y && box.top + box.height * share > y
      }
      const light = lightPage
        ? !over(document.querySelector('footer'))
        : Object.entries(LIGHT).some(([id, share]) => over(document.getElementById(id), share))
      root.setAttribute('data-tone', light ? 'light' : 'dark')
    }

    const onScroll = () => {
      // After the scenes on the page have moved for this scroll, whichever listens first.
      cancelAnimationFrame(toning)
      toning = requestAnimationFrame(tone)
      // A pixel or two comes from the browser itself, when a phone's address bar moves for instance.
      if (Math.abs(window.scrollY - lastY) < 6) return
      lastY = window.scrollY
      if (atTop && inHero() && p === 1 && !calm.matches && !held()) {
        melting = true
        run()
      }
      atTop = window.scrollY < 4
      stay(STAY.scroll)
    }
    const onPointer = (e: PointerEvent) => {
      const tap = e.type === 'pointerdown'
      if (e.clientY > TOP_STRIP || tap === (e.pointerType === 'mouse')) return
      stay(tap ? STAY.tap : STAY.mouse)
    }
    const onFocus = () => stay(STAY.scroll)
    const refit = () => {
      measure()
      draw()
    }
    // The pills change width when the web font arrives and when the window does.
    const fit = new ResizeObserver(refit)
    bar.querySelectorAll('[data-island]').forEach((el) => fit.observe(el))

    tone()
    if (inHero()) {
      wanted = true
      p = 1
      measure()
    }
    draw()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', tone)
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('pointerdown', onPointer, { passive: true })
    root.addEventListener('focusin', onFocus)
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(toning)
      window.clearTimeout(leave)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', tone)
      fit.disconnect()
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
      root.removeEventListener('focusin', onFocus)
    }
  }, [header, busy, lightPage])
}
