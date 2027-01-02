'use client'

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react'
import { LOGO_BAR, LOGO_BOX, LOGO_END, LOGO_LEFT, LOGO_PARTS, LOGO_RIGHT, logoPose, type LogoPart, type LogoPose } from './logoMotion'

/**
 * The logo animation of The Tafel: a table for two that turns out to be the logo (see logoMotion.ts). Use
 * this one wherever the logo is animated. It waits, empty, until it is told to play; with `still` it is
 * simply the logo, as it is before any script has run.
 */
export type LogoMotionHandle = {
  /** Plays on to the logo, or with -1 back to nothing, from wherever it is. */
  play: (way?: 1 | -1) => void
  replay: () => void
}

// The colours on the way, for a dark ground.
const RGB: Record<LogoPart, [number, number, number]> = {
  left: [255, 110, 13],
  right: [255, 169, 92],
  backLeft: [255, 110, 13],
  backRight: [255, 169, 92],
  edge: [255, 213, 167],
  top: [255, 255, 255],
  plates: [255, 227, 196],
  rims: [255, 255, 255],
  glasses: [255, 183, 111],
  cutlery: [75, 18, 6],
}
const ON_TABLE: LogoPart[] = ['plates', 'rims', 'glasses', 'cutlery']
const LOGO: Partial<Record<LogoPart, string>> = { left: LOGO_LEFT, right: LOGO_RIGHT, edge: LOGO_BAR }
const BACK = 2 // it goes back twice as fast

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect

export default function LogoMotion({ ref, still, onDraw, className }: {
  ref?: Ref<LogoMotionHandle>
  still: boolean
  /** Called with every picture drawn, for what moves along with the logo, such as the light around it. */
  onDraw?: (pose: LogoPose, t: number) => void
  className?: string
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const playerRef = useRef<LogoMotionHandle>({ play: () => {}, replay: () => {} })
  const onDrawRef = useRef(onDraw)
  useBeforePaint(() => {
    onDrawRef.current = onDraw
  })

  useImperativeHandle(ref, () => ({
    play: (way) => playerRef.current.play(way),
    replay: () => playerRef.current.replay(),
  }), [])

  useBeforePaint(() => {
    const svg = svgRef.current
    if (!svg) return
    const shapes = LOGO_PARTS.map((part, i) => ({ part, element: svg.children[i] }))
    let t = still ? LOGO_END : 0
    let way = 0
    let frame = 0
    let last = 0

    const draw = () => {
      const pose = logoPose(t)
      const onTable = 1 - Math.min(1, Math.max(0, (pose.down - 0.72) / 0.2))
      for (const { part, element } of shapes) {
        element.setAttribute('d', pose.paths[part] ?? '')
        element.setAttribute('fill', `rgb(${RGB[part].map((c) => Math.round(255 + (c - 255) * pose.heat)).join(' ')})`)
        if (ON_TABLE.includes(part)) element.setAttribute('opacity', onTable.toFixed(3))
      }
      onDrawRef.current?.(pose, t)
    }
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000)
      last = now
      t = Math.min(LOGO_END, Math.max(0, t + (way > 0 ? dt : -dt * BACK)))
      draw()
      frame = t === (way > 0 ? LOGO_END : 0) ? 0 : requestAnimationFrame(tick)
    }
    const play = (to: 1 | -1 = 1) => {
      if (still) return
      way = to
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    playerRef.current = {
      play,
      replay: () => {
        if (still) return
        t = 0
        play()
      },
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [still])

  return (
    <svg ref={svgRef} viewBox={LOGO_BOX} fill="#fff" overflow="visible" className={className} aria-hidden="true" focusable="false">
      {LOGO_PARTS.map((part) => <path key={part} d={LOGO[part]} />)}
    </svg>
  )
}
