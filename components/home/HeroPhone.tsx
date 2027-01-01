'use client'

import { useEffect, useRef, type CSSProperties, type PointerEvent, type RefObject } from 'react'
import Image from 'next/image'
import s from './hero.module.css'
import { cx } from './layout'

/** Size of the app screenshots the coordinates below refer to. */
const SHOT = { w: 667, h: 1443 }

/** x, y, width, height, corner radius, kind, and the screen it opens. */
type Part = [number, number, number, number, number, ('bar' | 'tab' | 'me' | 'plus')?, number?]

const TAB_X = [115, 202, 290, 377, 465, 552]
const tabs = (current: number): Part[] => [
  [63, 1320, 541, 103, 51, 'bar'],
  ...TAB_X.map((x, i): Part => [x - 33, 1339, 66, 66, 33, i === current ? 'me' : 'tab', i < 3 && i !== current ? i : undefined]),
]

/** Where the cards, chips and tabs sit in each screenshot, so they can lift off the glass. */
const PARTS: Record<'nl' | 'en', Part[][]> = {
  nl: [
    [[32, 337, 603, 308, 46], [32, 673, 292, 272, 44, undefined, 1], [343, 673, 292, 272, 44, undefined, 2], [32, 964, 292, 272, 44], [343, 964, 292, 272, 44], ...tabs(0)],
    [[495, 229, 139, 61, 30], [32, 413, 602, 100, 40], [32, 533, 143, 71, 35], [190, 533, 198, 71, 35], [402, 533, 239, 71, 35], [32, 741, 602, 226, 38], [32, 980, 602, 158, 38], ...tabs(1), [538, 1190, 90, 90, 45, 'plus']],
    [[478, 229, 156, 61, 30], [32, 323, 144, 70, 35], [190, 323, 169, 70, 35], [373, 323, 230, 70, 35], [32, 517, 602, 535, 42], ...tabs(2)],
  ],
  en: [
    [[32, 337, 603, 306, 46], [32, 670, 292, 271, 44, undefined, 1], [343, 670, 292, 271, 44, undefined, 2], [32, 961, 292, 272, 44], [343, 961, 292, 272, 44], ...tabs(0)],
    [[495, 229, 139, 61, 30], [32, 413, 602, 100, 40], [32, 533, 130, 71, 35], [176, 533, 199, 71, 35], [389, 533, 178, 71, 35], [32, 741, 602, 197, 38], [32, 951, 602, 129, 38], ...tabs(1), [538, 1190, 90, 90, 45, 'plus']],
    [[433, 229, 201, 61, 30], [32, 323, 131, 70, 35], [177, 323, 148, 70, 35], [340, 323, 203, 70, 35], [32, 517, 602, 535, 42], ...tabs(2)],
  ],
}

/** Cards on the first screen that ripple once after loading, so people notice the screen is live. */
const WAVE = [1, 2, 3, 4]

const pct = (n: number) => `${n * 100}%`

/** A part is the same piece of the screenshot, placed exactly over it. */
function partStyle([x, y, w, h, r]: Part): CSSProperties {
  return {
    left: pct(x / SHOT.w),
    top: pct(y / SHOT.h),
    width: pct(w / SHOT.w),
    height: pct(h / SHOT.h),
    borderRadius: `${pct(r / w)} / ${pct(r / h)}`,
    backgroundSize: `${pct(SHOT.w / w)} ${pct(SHOT.h / h)}`,
    backgroundPosition: `${pct(x / (SHOT.w - w))} ${pct(y / (SHOT.h - h))}`,
  }
}

type Props = {
  locale: 'nl' | 'en'
  /** Which of the three app screens is showing. */
  screen: number
  onScreen: (screen: number) => void
  screenRef: RefObject<HTMLDivElement | null>
  posRef: RefObject<number>
  still: boolean
}

/** The app on the phone in the hand: cards lift towards the cursor, tabs and tiles switch screens. */
export default function HeroPhone({ locale, screen, onScreen, screenRef, posRef, still }: Props) {
  const warmRef = useRef<HTMLDivElement>(null)
  const liftedRef = useRef<HTMLElement | null>(null)

  const lift = (part: HTMLElement | null) => {
    if (liftedRef.current === part) return
    liftedRef.current?.classList.remove(s.up)
    part?.classList.add(s.up)
    liftedRef.current = part
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return
    const box = e.currentTarget.getBoundingClientRect()
    const scale = box.width / e.currentTarget.offsetWidth // the hand may be scaled
    if (warmRef.current) {
      warmRef.current.style.transform = `translate(${(e.clientX - box.left) / scale}px, ${(e.clientY - box.top) / scale}px)`
      warmRef.current.style.opacity = '1'
    }
    const part = (e.target as HTMLElement).closest<HTMLElement>('[data-part]')
    lift(part)
    if (!part) return
    const r = part.getBoundingClientRect()
    const from = (at: number, start: number, size: number) => Math.min(1, Math.max(-1, ((at - start) / size) * 2 - 1)).toFixed(2)
    part.style.setProperty('--x', from(e.clientX, r.left, r.width))
    part.style.setProperty('--y', from(e.clientY, r.top, r.height))
  }

  const onPointerLeave = () => {
    lift(null)
    if (warmRef.current) warmRef.current.style.opacity = '0'
  }

  useEffect(() => {
    const first = screenRef.current?.querySelector('[data-app]')
    if (still || !first || posRef.current > 0.1) return
    const timers: number[] = []
    WAVE.forEach((n, i) => {
      timers.push(
        window.setTimeout(() => {
          const part = first.querySelectorAll('[data-part]')[n]
          if (!part || liftedRef.current) return
          part.classList.add(s.up)
          timers.push(window.setTimeout(() => part !== liftedRef.current && part.classList.remove(s.up), 330))
        }, 1900 + i * 130)
      )
    })
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [posRef, screenRef, still])

  return (
    <div ref={screenRef} className={s.screen} aria-hidden="true" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} data-testid="hero-screen">
      {PARTS[locale].map((parts, k) => {
        const src = `/images/home/hero/${locale}-${k + 1}.webp`
        return (
          <div
            key={src}
            data-app={k}
            className={cx(s.app, k === screen && s.on, k < screen && s.past)}
            style={{ '--s': `url(${src})` } as CSSProperties}
          >
            <Image src={src} alt="" width={SHOT.w} height={SHOT.h} unoptimized loading="eager" />
            <i className={s.live} />
            {parts.map((part, i) => {
              const kind = part[5]
              const go = part[6]
              return (
                <i
                  key={i}
                  data-part={kind === 'bar' ? undefined : ''}
                  className={cx(s.hot, kind === 'bar' && s.bar, (kind === 'tab' || kind === 'me') && s.tab, kind === 'me' && s.me, kind === 'plus' && s.plus, go !== undefined && s.go)}
                  style={partStyle(part)}
                  onClick={
                    go === undefined
                      ? undefined
                      : () => {
                          lift(null)
                          onScreen(go)
                        }
                  }
                />
              )
            })}
          </div>
        )
      })}
      <div ref={warmRef} className={s.warm} />
    </div>
  )
}
