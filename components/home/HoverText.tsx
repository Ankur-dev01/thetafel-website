'use client'

import { Fragment, useLayoutEffect, useRef } from 'react'
import s from './hero.module.css'

/** Measured at this size, so the results divide into em. */
const PROBE = 100

/**
 * Text whose letters react to the cursor (see useHeroHover). It is rendered as plain words; only when
 * `split` turns on, after the first mouse movement, does every letter get its own element. Touch
 * screens, search engines and screen readers therefore always get normal text.
 */
export default function HoverText({
  children,
  split,
  small,
  wordRef,
}: {
  children: string
  split: boolean
  /** For captions: their letters move further for their size, or nobody would see it. */
  small?: boolean
  wordRef?: (element: HTMLSpanElement | null, index: number) => void
}) {
  const ref = useRef<HTMLSpanElement>(null)

  // Separate elements lose the font's kerning (the "Yo" in "Your"), which would make the text jump at
  // the moment it is split. Measure each pair and put the difference back as a margin.
  useLayoutEffect(() => {
    const block = ref.current
    const context = split ? document.createElement('canvas').getContext('2d') : null
    if (!block || !context) return
    const { fontWeight, fontFamily, textTransform } = getComputedStyle(block)
    context.font = `${fontWeight} ${PROBE}px ${fontFamily}`
    const width = (text: string) => context.measureText(textTransform === 'uppercase' ? text.toUpperCase() : text).width
    block.querySelectorAll('[data-word]').forEach((word) => {
      const letters = [...word.querySelectorAll<HTMLElement>('[data-letter]')]
      letters.slice(1).forEach((letter, i) => {
        const before = letters[i].textContent ?? ''
        const here = letter.textContent ?? ''
        letter.style.marginLeft = `${((width(before + here) - width(before) - width(here)) / PROBE).toFixed(4)}em`
      })
    })
  }, [split, children])

  return (
    <span ref={ref} className={s.hoverText} data-hover-text={small ? 'small' : ''}>
      {children.split(/\s+/).filter(Boolean).map((word, i) => (
        <Fragment key={i}>
          {i > 0 ? ' ' : null}
          <span ref={wordRef && ((element) => wordRef(element, i))} className={s.word} data-word="">
            {split ? (
              <>
                <span className={s.srOnly}>{word}</span>
                <span aria-hidden="true">
                  {[...word].map((letter, n) => (
                    <i key={n} className={s.letter} data-letter="">{letter}</i>
                  ))}
                </span>
              </>
            ) : (
              word
            )}
          </span>
        </Fragment>
      ))}
    </span>
  )
}
