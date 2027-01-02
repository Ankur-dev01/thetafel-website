'use client'

import { useEffect, useRef } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import pill from '@/components/ui/pill.module.css'
import { useModal } from '@/components/ui/ModalContext'
import { useInView, rv } from './motion'
import { magnet } from './magnet'
import { useHeroHover } from './useHeroHover'
import { useStill } from './useStill'
import HoverText from './HoverText'
import s from './home.module.css'
import { box, cx } from './layout'

export default function FinalCta() {
  const t = useTranslations('home.finalCta')
  const { openModal } = useModal()
  const [ref, inView] = useInView<HTMLDivElement>()
  const locale = useLocale()
  const still = useStill()
  const sectionRef = useRef<HTMLElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const split = useHeroHover(sectionRef, still, locale)

  useEffect(() => {
    const button = buttonRef.current
    return still || !button ? undefined : magnet(button)
  }, [still])

  return (
    <section ref={sectionRef} id="final-cta" className={s.finalCta}>
      <div ref={ref} className={s.stage}>
        <h2
          className={cx(s.abs, s.t, s.ctaTitle, s.rv, inView && s.rvIn)}
          style={box({ x: 219.5, y: 159.3, w: 1000, fs: 64 }, rv({ ty: 26 }))}
        >
          <span><HoverText split={split}>{t('title1')}</HoverText></span>{' '}
          <span className={s.accentCta}><HoverText split={split}>{t('title2')}</HoverText></span>
        </h2>
        <div
          className={cx(s.abs, s.t, s.ctaSub, s.rv, inView && s.rvIn)}
          style={box({ x: 219.5, y: 240.9, w: 1000, fs: 30.38 }, rv({ ty: 18, delay: 100 }))}
        >
          <HoverText split={split}>{t('sub')}</HoverText>
        </div>
        <div
          className={cx(s.abs, s.ctaPlace, s.rv, inView && s.rvIn)}
          style={box({ x: 662.8, y: 313, w: 114.5, h: 41 }, rv({ ty: 16, sc: 0.94, delay: 200 }))}
        >
          <button ref={buttonRef} type="button" onClick={openModal} className={cx(pill.btn, pill.fill, s.btnOrange, s.ctaBtn)}>
            <span className={pill.roll} data-x={t('cta')}>{t('cta')}</span>
          </button>
        </div>
      </div>
    </section>
  )
}
