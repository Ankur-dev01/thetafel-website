'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { pull, spring, type Spring } from './spring'

/**
 * Lets the texts and logo tiles of a pinned scene react to the mouse. Letters near the cursor rise out of their
 * line, lean away from it and warm up, as if a finger runs along underneath. Tiles turn towards the
 * cursor, get knocked when it hits them, and spin when clicked. Everything moves on springs, and the
 * loop stops as soon as all of them are at rest. Texts inside [data-asleep] do not react.
 *
 * sweep(element) runs one wave through the texts in `element`, as if the cursor passed along them once.
 */

type Letter = { element: HTMLElement; x: number; y: number; rise: Spring; side: Spring }
/** `big` is for the large sum: its figures move half as far, or they would leave their line. `small` is for captions. */
type Block = { element: HTMLElement; size: number; big: boolean; part: number; letters: Letter[] }
type Tile = {
  element: HTMLElement
  /** Centre of the visible tile inside its image, its size as a part of it, and how far it is turned. */
  cx: number
  cy: number
  part: number
  angle: number
  touched: boolean
  turns: number
  x: Spring
  y: Spring
  tiltX: Spring
  tiltY: Spring
  turn: Spring
  near: Spring
}

const clamp = (x: number, limit: number) => Math.min(limit, Math.max(-limit, x))
const STEP = 1000 / 60
/** How long a wave takes, in steps. */
const SWEEP = 75

export const sweep = (element: HTMLElement) => element.dispatchEvent(new CustomEvent('sweep', { bubbles: true }))

export function useHeroHover(sceneRef: RefObject<HTMLElement | null>, still: boolean, locale: string) {
  const [split, setSplit] = useState(false)
  const sweeping = useRef<{ element: HTMLElement; at: number } | null>(null)

  // Split the texts on the first sign of a mouse. Kerning can only be measured once the font is there.
  useEffect(() => {
    const scene = sceneRef.current
    if (still || split || !scene) return
    let cancelled = false
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      start()
    }
    const onSweep = (e: Event) => {
      sweeping.current = { element: e.target as HTMLElement, at: 0 }
      start()
    }
    const start = () => {
      scene.removeEventListener('pointermove', onMove)
      document.fonts.ready.then(() => !cancelled && setSplit(true))
    }
    scene.addEventListener('pointermove', onMove)
    scene.addEventListener('sweep', onSweep)
    return () => {
      cancelled = true
      scene.removeEventListener('pointermove', onMove)
      scene.removeEventListener('sweep', onSweep)
    }
  }, [sceneRef, split, still])

  useEffect(() => {
    const scene = sceneRef.current
    if (still || !split || !scene) return

    let blocks: Block[] = []
    const measure = () => {
      const old = new Map(blocks.flatMap((block) => block.letters.map((letter) => [letter.element, letter] as const)))
      blocks = [...scene.querySelectorAll<HTMLElement>('[data-hover-text]')].map((element) => ({
        element,
        size: parseFloat(getComputedStyle(element).fontSize),
        big: element.dataset.hoverText === 'big',
        part: { big: 0.5, small: 1.9 }[element.dataset.hoverText ?? ''] ?? 1,
        letters: [...element.querySelectorAll<HTMLElement>('[data-letter]')].map((letter) => ({
          element: letter,
          x: letter.offsetLeft + letter.offsetWidth / 2,
          y: letter.offsetTop + letter.offsetHeight / 2,
          rise: old.get(letter)?.rise ?? spring(),
          side: old.get(letter)?.side ?? spring(),
        })),
      }))
    }

    const tiles: Tile[] = [...scene.querySelectorAll<HTMLElement>('[data-tile]')].map((element) => {
      const [cx, cy, part, angle] = (element.dataset.tile ?? '').split(' ').map(Number)
      return { element, cx, cy, part, angle, touched: false, turns: 0, x: spring(), y: spring(), tiltX: spring(), tiltY: spring(), turn: spring(), near: spring() }
    })

    let cursor: { x: number; y: number; onControl: boolean } | null = null
    const moved = { x: 0, y: 0 } // the last stretch the cursor travelled, which is what knocks a tile

    const drawLetters = (steps: number) => {
      const wave = sweeping.current
      if (wave) wave.at += steps / SWEEP
      if (wave && wave.at >= 1) sweeping.current = null
      let busy = !!wave
      for (const block of blocks) {
        const box = block.element.getBoundingClientRect()
        const reach = block.big ? Math.min(210, Math.max(58, block.size * 1.15)) : Math.max(58, block.size * 2.3)
        const part = block.part
        const scale = box.width / block.element.offsetWidth || 1 // of a headline that has shrunk, for instance
        let point = cursor && !cursor.onControl ? { x: cursor.x, y: cursor.y } : null
        if (wave?.element.contains(block.element)) {
          const whole = wave.element.getBoundingClientRect()
          point = { x: whole.left - reach + (whole.width + 2 * reach) * wave.at, y: box.bottom }
        }
        const x = point ? (point.x - box.left) / scale : 0
        const y = point ? (point.y - box.top) / scale : 0
        const near =
          !!point &&
          x > -reach && y > -reach && x < box.width / scale + reach && y < box.height / scale + reach &&
          !block.element.closest('[data-asleep]') &&
          getComputedStyle(block.element).visibility === 'visible'
        for (const letter of block.letters) {
          const { rise, side } = letter
          const distance = near ? Math.hypot(letter.x - x, (letter.y - y) * 1.25) / reach : 1
          const goal = distance < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * distance) : 0
          if (!goal && !rise.at && !rise.speed && !side.at && !side.speed) continue
          const lean = goal * clamp(((letter.x - x) / reach) * 2.4, 1)
          for (let i = 0; i < steps; i++) {
            const a = pull(rise, goal, 0.13, 0.78, 0.002)
            const b = pull(side, lean, 0.13, 0.78, 0.002)
            busy = a || b || busy
          }
          if (!rise.at && !side.at) {
            letter.element.style.transform = ''
            letter.element.style.removeProperty('--heat')
            continue
          }
          letter.element.style.transform =
            `translate(${(side.at * 0.1 * part).toFixed(3)}em, ${(rise.at * -0.2 * part).toFixed(3)}em) rotate(${(side.at * 15 * part).toFixed(2)}deg) scale(${(1 + rise.at * 0.17 * part).toFixed(3)})`
          letter.element.style.setProperty('--heat', `${Math.round(Math.min(1, Math.max(0, rise.at)) * 100)}%`)
        }
      }
      return busy
    }

    const drawTiles = (steps: number) => {
      let busy = false
      for (const tile of tiles) {
        const box = tile.element.parentElement!.getBoundingClientRect()
        const size = box.width * tile.part
        const x = cursor ? cursor.x - (box.left + box.width * tile.cx) : 0
        const y = cursor ? cursor.y - (box.top + box.height * tile.cy) : 0
        const distance = cursor && !cursor.onControl ? Math.hypot(x, y) / size : 9
        const lit = Math.max(0, 1 - distance / 1.05)
        const near = lit * lit * (3 - 2 * lit)
        const touched = distance < 0.5
        if (touched && !tile.touched) {
          tile.x.speed += clamp(moved.x * 0.3, 11)
          tile.y.speed += clamp(moved.y * 0.3, 11)
          tile.turn.speed += clamp(((x * moved.y - y * moved.x) / size) * 0.45, 7)
        }
        tile.touched = touched
        if (!near && !tile.near.at && !tile.x.speed && !tile.turn.speed && tile.turn.at === tile.turns) continue
        for (let i = 0; i < steps; i++) {
          const going = [
            pull(tile.x, x * 0.2 * near, 0.07, 0.86, 0.02),
            pull(tile.y, y * 0.2 * near, 0.07, 0.86, 0.02),
            pull(tile.tiltX, (-y / size) * 62 * near, 0.1, 0.8, 0.02),
            pull(tile.tiltY, (x / size) * 62 * near, 0.1, 0.8, 0.02),
            pull(tile.turn, tile.turns, 0.05, 0.86, 0.02),
            pull(tile.near, near, 0.12, 0.76, 0.002),
          ]
          busy = going.some(Boolean) || busy
        }
        const level = tile.near.at
        tile.element.style.transform =
          `perspective(720px) translate3d(${tile.x.at.toFixed(2)}px, ${tile.y.at.toFixed(2)}px, 0) rotateX(${tile.tiltX.at.toFixed(2)}deg) rotateY(${tile.tiltY.at.toFixed(2)}deg) rotate(${tile.turn.at.toFixed(2)}deg) scale(${(1 + level * 0.14).toFixed(3)})`
        // The light sits under the cursor, in the tile's own turned coordinates.
        const turn = (-(tile.angle + tile.turn.at) * Math.PI) / 180
        tile.element.style.setProperty('--near', Math.min(1, Math.max(0, level * 1.25)).toFixed(3))
        tile.element.style.setProperty('--gx', `${(50 + ((x * Math.cos(turn) - y * Math.sin(turn)) / size) * 100).toFixed(1)}%`)
        tile.element.style.setProperty('--gy', `${(50 + ((x * Math.sin(turn) + y * Math.cos(turn)) / size) * 100).toFixed(1)}%`)
      }
      return busy
    }

    let frame = 0
    let last = 0
    const tick = (now: number) => {
      // Fixed steps, so the springs feel the same on a 60 Hz and a 120 Hz screen.
      const steps = Math.min(4, Math.floor((now - last) / STEP + 0.1))
      if (steps < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      last = Math.max(last + steps * STEP, now - STEP)
      const letters = drawLetters(steps)
      const logos = drawTiles(steps)
      frame = letters || logos ? requestAnimationFrame(tick) : 0
    }
    const wake = () => {
      if (frame) return
      last = performance.now() - STEP
      frame = requestAnimationFrame(tick)
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (cursor) {
        moved.x = moved.x * 0.5 + (e.clientX - cursor.x) * 0.5
        moved.y = moved.y * 0.5 + (e.clientY - cursor.y) * 0.5
      }
      cursor = { x: e.clientX, y: e.clientY, onControl: !!(e.target as Element).closest('a, button, [data-control], [data-testid="hero-screen"]') }
      wake()
    }
    const onLeave = () => {
      cursor = null
      moved.x = moved.y = 0
      wake()
    }
    const onDown = (e: PointerEvent) => {
      const tile = e.pointerType === 'mouse' && e.button === 0 && !cursor?.onControl && tiles.find((one) => one.touched)
      if (!tile) return
      tile.turns += 360
      wake()
    }
    const onScroll = () => {
      if (cursor) wake()
    }
    const onSweep = (e: Event) => {
      sweeping.current = { element: e.target as HTMLElement, at: 0 }
      wake()
    }

    measure()
    if (sweeping.current) wake()
    const observer = new ResizeObserver(measure)
    observer.observe(scene)
    // The sum changes width while its figures roll.
    scene.querySelectorAll('[data-hover-text="big"]').forEach((element) => observer.observe(element))
    scene.addEventListener('pointermove', onMove)
    scene.addEventListener('pointerleave', onLeave)
    scene.addEventListener('sweep', onSweep)
    scene.addEventListener('pointerdown', onDown)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      scene.removeEventListener('pointermove', onMove)
      scene.removeEventListener('pointerleave', onLeave)
      scene.removeEventListener('sweep', onSweep)
      scene.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', onScroll)
      tiles.forEach((tile) => tile.element.removeAttribute('style'))
      blocks.forEach((block) => block.letters.forEach(({ element }) => {
        element.style.transform = ''
        element.style.removeProperty('--heat')
      }))
    }
  }, [sceneRef, split, still, locale])

  return split
}
