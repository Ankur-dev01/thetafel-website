'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useTranslations, useLocale } from 'next-intl'
import { Link as LocaleLink } from '@/i18n/routing'
import { openCookieSettings } from '@/lib/consent'
import { useModal } from '@/components/ui/ModalContext'
import HoverText from '@/components/home/HoverText'
import { pull, spring } from '@/components/home/spring'
import { useHeroHover } from '@/components/home/useHeroHover'
import { useStill } from '@/components/home/useStill'
import pill from '@/components/ui/pill.module.css'
import { createFooterScene, PLACES, WORD, type FooterScene } from './footerScene'
import s from './Footer.module.css'

const EMAIL = 'hello@thetafel.nl'
const WHATSAPP_HREF = 'https://wa.me/31634339839'

const FRAME = 1000 / 60
/** Sharpness of the picture: where drawing it takes too long, it goes down a step. */
const DENSITY = 2
const SHARPNESS = [1, 0.75, 0.55, 0.4]
/** When frames take longer than `frame` ms for `total` ms in all. Above `covered` the window was just not visible. */
const SLOW = { frame: 34, covered: 900, total: 1300 }

/** Where the viewer and the lamp are, in letter heights (see footerScene.ts). */
const EYE = { y: 0.78, above: 0.9, z: 5.2 }
const LAMP = { y: 0.62, z: -1.1, reach: 1.15, low: 0.42, high: 0.92, off: 2.7, cord: 1.7 }
/** How deep the letters are under the floor before they come up, and how far one rises under the cursor. */
const UNDER = -1.25
const LIFT = 0.17
/** The lamp comes on like an old bulb: its light at so many seconds. */
const STARTS = [[0, 0], [0.05, 0.5], [0.13, 0.06], [0.24, 0.7], [0.34, 0.25], [0.9, 1]]

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const light = (time: number) => {
  const next = STARTS.findIndex(([at]) => at > time)
  if (next < 1) return next ? 1 : 0
  const [[from, a], [to, b]] = [STARTS[next - 1], STARTS[next]]
  return a + (b - a) * ((time - from) / (to - from))
}

export default function Footer() {
  const t = useTranslations('home.footer')
  const legacy = useTranslations('footer')
  const modal = useTranslations('modal')
  const locale = useLocale()
  const { openModal } = useModal()
  const still = useStill()

  const base = locale === 'nl' ? '' : '/en'

  const [firstName, setFirstName] = useState('')
  const [email, setEmail] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [flat, setFlat] = useState(false)
  const footerRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const legalRef = useRef<HTMLParagraphElement>(null)
  const split = useHeroHover(footerRef, still, locale)

  // No newsletter backend exists: the form opens a pre-filled email to the team.
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!agreed) return
    const body = `${firstName}\n${email}`
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(t('newsletterSubject'))}&body=${encodeURIComponent(body)}`
  }

  useEffect(() => {
    const footer = footerRef.current
    const canvas = canvasRef.current
    const stage = stageRef.current
    const legal = legalRef.current
    if (!footer || !canvas || !stage || !legal) return

    let scene: FooterScene | null = null
    let frame = 0
    let last = 0
    let sharpness = 0
    let slow = 0
    let clock = 0
    /** Seconds since the lamp came on, or -1. */
    let on = -1
    let word = { x: 0, y: 0, size: 1, top: 0 }
    let box = { width: 0, height: 0 }
    let cursor: { x: number; y: number; until: number } | null = null
    let pointed = -1

    const lamp = { x: spring(0), y: spring(LAMP.off), hook: spring(0) }
    const eye = { x: spring(0), y: spring(0) }
    const letters = PLACES.map(() => spring(UNDER))

    const fit = () => {
      box = { width: footer.clientWidth, height: footer.clientHeight }
      const side = parseFloat(getComputedStyle(stage).paddingLeft)
      const top = stage.offsetTop
      const room = stage.offsetHeight
      // Under the floor there is place for a part of the reflection, and the legal line lies over the rest of it.
      const size = Math.min((box.width - 2 * side) / WORD.width, room / 1.72, box.height * 0.5)
      word = { x: box.width / 2, y: Math.min(top + room - size * 0.56, legal.offsetTop + legal.parentElement!.offsetTop - size * 0.36), size, top }
      scene?.resize(box.width, box.height, Math.max(0.5, Math.min(window.devicePixelRatio || 1, DENSITY) * SHARPNESS[sharpness]))
    }

    /** What is under a point of the footer: the letter, and the place in the plane of the letters. */
    const find = (x: number, y: number) => {
      const at = { x: (x - word.x) / word.size, y: (word.y - y) / word.size }
      const letter = at.y > -0.05 && at.y < 1.15 ? PLACES.findIndex((place) => Math.abs(at.x - place.x) < place.half + 0.03) : -1
      return { at, letter }
    }

    const draw = (shown: number) => {
      scene?.draw({
        ...word,
        eye: [eye.x.at, EYE.y + eye.y.at + EYE.above * (1 - shown) ** 2, EYE.z],
        lamp: [lamp.x.at, lamp.y.at, LAMP.z],
        cord: (lamp.hook.at - lamp.x.at) / LAMP.cord,
        power: still ? 1 : light(on),
        raised: letters.map((letter) => letter.at),
        edge: Math.max(0, word.top - word.size * 0.72),
      })
    }

    const step = () => {
      clock += 1 / 60
      if (on >= 0) on += 1 / 60
      if (cursor && clock > cursor.until) cursor = null
      const found = cursor && find(cursor.x, cursor.y)
      pointed = found ? found.letter : -1
      // Without a cursor the lamp wanders along behind the letters by itself.
      let goal = { x: 0.95 * Math.sin(clock * 0.34 + 0.5), y: LAMP.y + 0.05 * Math.sin(clock * 0.9) }
      let look = { x: goal.x * 0.14, y: 0 }
      if (found) {
        const far = (EYE.z - LAMP.z) / EYE.z
        const x = eye.x.at + (found.at.x - eye.x.at) * far
        goal = { x: clamp(x, -LAMP.reach, LAMP.reach) + 0.03 * Math.sin(clock * 1.3), y: found.at.y > 1.25 ? LAMP.y : clamp(found.at.y, LAMP.low, LAMP.high) }
        look = { x: clamp(found.at.x / 2.5, -1, 1) * 0.42, y: clamp(found.at.y - 0.5, -1, 1) * 0.16 }
      }
      pull(eye.x, look.x, 0.012, 0.86, 1e-5)
      pull(eye.y, look.y, 0.012, 0.86, 1e-5)
      // The hook follows the cursor, and the lamp swings under it.
      pull(lamp.hook, goal.x, 0.016, 0.82, 1e-5)
      pull(lamp.x, lamp.hook.at, 0.02, 0.955, 1e-5)
      pull(lamp.y, on < 0 ? LAMP.off : goal.y, 0.014, 0.84, 1e-5)
      letters.forEach((letter, i) => {
        const up = on > 0.45 + i * 0.13
        const beside = pointed >= 0 && Math.abs(pointed - i) === 1
        pull(letter, !up ? UNDER : pointed === i ? LIFT : beside ? LIFT * 0.22 : 0, up && letter.at < -0.02 ? 0.02 : 0.045, 0.85, 1e-5)
        // Back on the floor it bounces; it does not sink in.
        if (up && letter.at > -0.06 && letter.at < 0 && letter.speed < 0) Object.assign(letter, { at: 0, speed: letter.speed * -0.42 })
      })
    }

    const tick = (now: number) => {
      const took = now - last
      const steps = Math.min(5, Math.floor(took / FRAME + 0.1))
      frame = requestAnimationFrame(tick)
      if (steps < 1) return
      last = Math.max(last + steps * FRAME, now - FRAME)
      slow = took > SLOW.frame && took < SLOW.covered ? slow + took : 0
      if (slow > SLOW.total && sharpness < SHARPNESS.length - 1) {
        sharpness += 1
        slow = 0
        fit()
      }
      const screen = window.innerHeight
      const { top } = footer.getBoundingClientRect()
      // The lamp comes on once half of the word is on the screen.
      if (on < 0 && top + word.y - word.size * 0.5 < screen) on = 0
      for (let i = 0; i < steps; i++) step()
      draw(clamp((screen - top) / Math.min(screen, box.height)))
    }

    const start = () => {
      if (scene) return true
      scene = createFooterScene(canvas)
      setFlat(!scene)
      fit()
      return !!scene
    }
    const rest = () => {
      Object.assign(lamp, { x: spring(0), y: spring(LAMP.y), hook: spring(0) })
      letters.forEach((letter) => Object.assign(letter, spring(0)))
      draw(1)
    }

    const approach = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !start()) return
      approach.disconnect()
      if (still) rest()
    }, { rootMargin: '150% 0px' })
    const view = new IntersectionObserver(([entry]) => {
      if (still) return
      if (entry.isIntersecting && !frame && start()) {
        last = performance.now() - FRAME
        slow = 0
        frame = requestAnimationFrame(tick)
      } else if (!entry.isIntersecting) {
        cancelAnimationFrame(frame)
        frame = 0
        // Out of sight everything goes back, for the next time.
        on = -1
        cursor = null
        lamp.y = spring(LAMP.off)
        letters.forEach((letter) => Object.assign(letter, spring(UNDER)))
      }
    })
    const resize = new ResizeObserver(() => {
      fit()
      if (still && scene) rest()
    })

    const point = (e: PointerEvent) => {
      const { left, top } = footer.getBoundingClientRect()
      return { x: e.clientX - left, y: e.clientY - top }
    }
    const onMove = (e: PointerEvent) => {
      // A finger only calls the lamp for a while.
      cursor = { ...point(e), until: e.pointerType === 'mouse' ? Infinity : clock + 2.5 }
    }
    const onDown = (e: PointerEvent) => {
      onMove(e)
      if ((e.target as HTMLElement).closest('a, button, input, label')) return
      const at = point(e)
      const { letter } = find(at.x, at.y)
      if (letter >= 0 && letters[letter].at > -0.1) letters[letter].speed += 0.11
    }
    const onLeave = () => {
      cursor = null
    }
    const onLost = (e: Event) => {
      e.preventDefault()
      cancelAnimationFrame(frame)
      scene = null
      setFlat(true)
    }

    resize.observe(footer)
    approach.observe(footer)
    view.observe(footer)
    footer.addEventListener('pointermove', onMove, { passive: true })
    footer.addEventListener('pointerdown', onDown, { passive: true })
    footer.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('webglcontextlost', onLost)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      approach.disconnect()
      view.disconnect()
      footer.removeEventListener('pointermove', onMove)
      footer.removeEventListener('pointerdown', onDown)
      footer.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('webglcontextlost', onLost)
    }
  }, [still])

  const text = (label: string) => <HoverText split={split}>{label}</HoverText>

  return (
    <footer ref={footerRef} data-app-hide className={s.footer} data-flat={flat ? '' : undefined}>
      <canvas ref={canvasRef} className={s.canvas} aria-hidden="true" />
      <div className={s.top}>
        <form className={s.newsletter} onSubmit={handleSubmit}>
          <h2 className={s.title}>{text(t('newsletterTitle'))}</h2>
          <div className={s.fields}>
            <label htmlFor="footer-first-name" className={s.srOnly}>{t('firstName')}</label>
            <input
              id="footer-first-name"
              name="newsletterFirstName"
              autoComplete="given-name"
              placeholder={t('firstName')}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className={`${s.input} ${s.name}`}
            />
            <label htmlFor="footer-email" className={s.srOnly}>{modal('labelEmail')}</label>
            <input
              id="footer-email"
              name="newsletterEmail"
              type="email"
              required
              autoComplete="email"
              placeholder={t('email')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={s.input}
            />
            <button type="submit" className={`${pill.btn} ${pill.fill} ${pill.toWhite} ${s.submit}`}>
              <span className={pill.roll} data-x={t('getUpdates')}>{t('getUpdates')}</span>
            </button>
          </div>
          <label className={s.agree}>
            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className={s.checkbox} />
            <svg className={s.check} viewBox="0 0 22 22" aria-hidden="true">
              <rect x="1" y="1" width="20" height="20" rx="6" />
              <path d="M6 11.4 9.6 15 16 7.6" />
            </svg>
            <span>
              {t('agree')} <Link href={`${base}/privacybeleid`}>{t('privacyPolicy')}</Link>
            </span>
          </label>
        </form>

        <nav className={s.cols} aria-label="Footer">
          <div>
            <h3>{t('colProduct')}</h3>
            <ul>
              <li><LocaleLink href={{ pathname: '/', hash: 'products' }}>{text(t('reservations'))}</LocaleLink></li>
              <li><LocaleLink href={{ pathname: '/', hash: 'products' }}>{text(t('qrOrdering'))}</LocaleLink></li>
              <li><LocaleLink href={{ pathname: '/', hash: 'products' }}>{text(t('takeaway'))}</LocaleLink></li>
              <li><Link href={`${base}/login`}>{text(t('login'))}</Link></li>
            </ul>
          </div>
          <div>
            <h3>{t('colCompany')}</h3>
            <ul>
              <li><LocaleLink href={{ pathname: '/', hash: 'ownership' }}>{text(t('about'))}</LocaleLink></li>
              <li><LocaleLink href={{ pathname: '/', hash: 'pricing' }}>{text(t('pricing'))}</LocaleLink></li>
              <li><LocaleLink href={{ pathname: '/', hash: 'faq' }}>{text(t('faqs'))}</LocaleLink></li>
            </ul>
          </div>
          <div>
            <h3>{t('contact')}</h3>
            <ul>
              <li><button type="button" onClick={openModal}>{text(t('bookCall'))}</button></li>
              <li><a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer">{text(t('whatsapp'))}</a></li>
              <li><a href={`mailto:${EMAIL}`}>{text(EMAIL)}</a></li>
            </ul>
          </div>
        </nav>
      </div>

      <div ref={stageRef} className={s.stage}><i aria-hidden="true" /></div>

      <div className={s.legal}>
        <p ref={legalRef}>
          <span suppressHydrationWarning>{t('copyright', { year: String(new Date().getFullYear()) })}</span>
          <span>{legacy('kvk')}</span>
          <span>{legacy('btw')}</span>
        </p>
        <ul>
          <li><Link href={`${base}/privacybeleid`}>{t('privacy')}</Link></li>
          <li><Link href={`${base}/algemene-voorwaarden`}>{t('tcs')}</Link></li>
          <li><Link href={`${base}/verwerkersovereenkomst`}>{t('dpa')}</Link></li>
          <li><button type="button" onClick={openCookieSettings}>{t('cookies')}</button></li>
        </ul>
      </div>
    </footer>
  )
}
