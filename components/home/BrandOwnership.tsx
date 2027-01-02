'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useInView, rv } from './motion'
import s from './home.module.css'
import { box, cx } from './layout'

export default function BrandOwnership() {
  const t = useTranslations('home')
  const [textRef, textIn] = useInView<HTMLDivElement>()
  const [cardsRef, cardsIn] = useInView<HTMLDivElement>({ threshold: 0.15 })

  return (
    <section id="ownership" className={s.brand}>
      <div className={s.stage}>
        <div ref={textRef}>
          <p
            className={cx(s.abs, s.t, s.ownEyebrow, s.rv, textIn && s.rvIn)}
            style={box({ x: 214, y: 150, w: 1000, fs: 29.23 }, rv({ ty: 18 }))}
          >
            {t('ownership.eyebrow')}
          </p>
          <h2
            className={cx(s.abs, s.t, s.ownTitle, s.rv, textIn && s.rvIn)}
            style={box({ x: 216, y: 200.8, w: 1000, fs: 98.74, lh: 99 }, rv({ ty: 26, delay: 80 }))}
          >
            {t('ownership.title1')}
            <br />
            {t('ownership.title2')} <span className={s.accentOwn}>{t('ownership.title3')}</span>
          </h2>
          <p
            className={cx(s.abs, s.t, s.ownSub, s.rv, textIn && s.rvIn)}
            style={box({ x: 499, y: 425.8, w: 470, fs: 30.38, lh: 30.6 }, rv({ ty: 20, delay: 160 }))}
          >
            {t('ownership.sub')}
          </p>
        </div>

        {/* §06 Guest List cards: asymmetric depth per handoff — cards land
           at non-zero rest rotations (-2°/0°/+2°) via the standalone
           `rotate` CSS property, which composes with .rv's `transform`
           rather than fighting it. The rv `rz` deltas are the incremental
           rotation applied over the reveal on top of that rest angle. */}
        <div ref={cardsRef} className={cx(s.abs, s.ownCards)} style={box({ x: 0, y: 0, w: 1440, h: 1080 })}>
          <Image
            src="/images/home/own-card-1.png"
            alt={t('ownership.card1Alt')}
            width={894}
            height={1032}
            sizes="(max-width: 1199px) 37vw, 447px"
            className={cx(s.abs, s.ownCard1, s.rv, cardsIn && s.rvIn)}
            style={box({ x: 88, y: 308, w: 447, h: 516 }, { ...rv({ tx: -60, ty: 50, rz: -4, delay: 0 }), rotate: '-2deg' })}
          />
          <Image
            src="/images/home/own-card-2.png"
            alt={t('ownership.card2Alt')}
            width={666}
            height={835}
            sizes="(max-width: 1199px) 28vw, 333px"
            className={cx(s.abs, s.ownCard2, s.rv, cardsIn && s.rvIn)}
            style={box({ x: 594, y: 544, w: 333, h: 418 }, rv({ ty: 80, rz: 4, delay: 140 }))}
          />
          <Image
            src="/images/home/own-card-3.png"
            alt={t('ownership.card3Alt')}
            width={872}
            height={1018}
            sizes="(max-width: 1199px) 36vw, 436px"
            className={cx(s.abs, s.ownCard3, s.rv, cardsIn && s.rvIn)}
            style={box({ x: 938, y: 288, w: 436, h: 509 }, { ...rv({ tx: 70, ty: 40, rz: 5, delay: 280 }), rotate: '2deg' })}
          />
        </div>
      </div>
    </section>
  )
}
