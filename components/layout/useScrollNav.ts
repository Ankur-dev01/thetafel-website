'use client'

import { useEffect, type RefObject } from 'react'
import { liquidGlow, liquidPath, type Pill } from './liquid'

/** How long the bar stays, in ms, after the last scroll, mouse move near it, or tap. */
const STAY = { scroll: 1100, mouse: 2400, tap: 3200 }
const LASTS = { in: 860, out: 620 }
/** The strip along the top of the screen where a moving mouse or a tap calls the bar up. */
const TOP_STRIP = 76
/** The contents come in once the glass is this far. */
const CONTENTS_AT = 0.63

/** Sections with a light background behind the bar; `until` is the part of the section that is light. */
const LIGHT: Record<string, number> = { products: 1, reservations: 1, 'how-it-works': 1, 'final-cta': 1, faq: 0.24 }

/**
 * Shows the navbar only while the page is being scrolled. It also comes for the keyboard (focus), for
 * a mouse that moves to the top of the screen and for a tap there, so it can always be reached.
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
    let frame = 0
    let then = 0
    let leave = 0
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
      root.toggleAttribute('data-in', wanted && p >= CONTENTS_AT)
    }

    const tick = (now: number) => {
      const step = Math.min(now - then, 40)
      then = now
      p = calm.matches ? Number(wanted) : Math.min(1, Math.max(0, p + (wanted ? step / LASTS.in : -step / LASTS.out)))
      draw()
      frame = p === Number(wanted) ? 0 : requestAnimationFrame(tick)
    }

    const go = (show: boolean) => {
      if (wanted === show) return
      wanted = show
      if (show) measure()
      if (frame) return
      then = performance.now()
      frame = requestAnimationFrame(tick)
    }

    const stay = (ms: number) => {
      go(true)
      window.clearTimeout(leave)
      leave = window.setTimeout(() => {
        if (busy.current || root.querySelector(':focus-visible')) stay(STAY.scroll)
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
      tone()
      // A pixel or two comes from the browser itself, when a phone's address bar moves for instance.
      if (Math.abs(window.scrollY - lastY) < 6) return
      lastY = window.scrollY
      stay(STAY.scroll)
    }
    const onPointer = (e: PointerEvent) => {
      const tap = e.type === 'pointerdown'
      if (e.clientY > TOP_STRIP || tap === (e.pointerType === 'mouse')) return
      stay(tap ? STAY.tap : STAY.mouse)
    }
    const onFocus = () => stay(STAY.scroll)
    const onResize = () => {
      tone()
      measure()
      draw()
    }

    tone()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('pointerdown', onPointer, { passive: true })
    root.addEventListener('focusin', onFocus)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(leave)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
      root.removeEventListener('focusin', onFocus)
    }
  }, [header, busy, lightPage])
}
