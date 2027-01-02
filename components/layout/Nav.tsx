'use client'

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import Link from 'next/link'
import { Link as LocaleLink } from '@/i18n/routing'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter, usePathname } from 'next/navigation'
import { useModal } from '@/components/ui/ModalContext'
import { rememberLanguage } from '@/lib/language/browserLanguage'
import { TafelLogo } from '@/components/home/svgs'
import pill from '@/components/ui/pill.module.css'
import { useScrollNav } from './useScrollNav'
import s from './Nav.module.css'

type Props = {
  /** The page behind the bar is light from top to bottom (the legal pages), so the bar uses dark text. */
  light?: boolean
  /** The page opens with the homepage hero, where the bar is there from the start. */
  hero?: boolean
}

const WHATSAPP_HREF = 'https://wa.me/31634339839'

/** Text whose letters roll over one after the other when its link is hovered. */
function Letters({ children }: { children: string }) {
  return (
    <span className={s.letters} aria-hidden="true">
      {[...children].map((letter, i) => (
        <i key={i} data-x={letter} style={{ '--i': i } as CSSProperties}>
          {letter}
        </i>
      ))}
    </span>
  )
}

export default function Nav({ light = false, hero = false }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const burgerRef = useRef<HTMLButtonElement>(null)
  const glideRef = useRef<HTMLElement>(null)
  const glideAtRef = useRef<Element | null>(null)
  const busyRef = useRef(false)
  const t = useTranslations('home.nav')
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const { openModal } = useModal()

  useScrollNav(headerRef, busyRef, light)

  // The open menu closes on Escape and on a tap anywhere outside the header.
  useEffect(() => {
    busyRef.current = menuOpen
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenuOpen(false)
      burgerRef.current?.focus()
    }
    const onPointer = (e: globalThis.PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [menuOpen])

  // An orange drop rises under the first item that is hovered, then flows from one to the next: the
  // edge in front moves first and the back one follows, so the drop stretches.
  const hideGlide = () => {
    glideRef.current?.classList.remove(s.up)
    glideAtRef.current = null
  }
  const moveGlide = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return
    const glide = glideRef.current
    const item = (e.target as HTMLElement).closest('[data-glide]')
    if (!glide || !item) return hideGlide()
    if (item === glideAtRef.current) return
    const frame = glide.parentElement!.getBoundingClientRect()
    const box = item.getBoundingClientRect()
    const x = box.left - frame.left
    const from = glideAtRef.current?.isConnected ? parseFloat(glide.style.left) : null
    glide.classList.remove(s.up, s.east, s.west)
    if (from !== null) glide.classList.add(s.up, x > from ? s.east : s.west)
    glide.style.left = `${x}px`
    glide.style.right = `${frame.right - box.right}px`
    if (from === null) void glide.offsetWidth // place it first, then let it rise
    glide.classList.add(s.up)
    glideAtRef.current = item
  }

  const switchLocale = () => {
    setMenuOpen(false)
    const nextLocale = locale === 'nl' ? 'en' : 'nl'
    rememberLanguage(nextLocale)
    if (nextLocale === 'nl') {
      const newPath = pathname.replace(/^\/en/, '') || '/'
      router.push(newPath)
    } else {
      const newPath = '/en' + (pathname === '/' ? '' : pathname)
      router.push(newPath)
    }
  }

  const navLinks = [
    { label: t('product'), hash: 'products' },
    { label: t('pricing'), hash: 'pricing' },
    { label: t('about'), hash: 'ownership' },
  ]

  const loginHref = locale === 'nl' ? '/login' : '/en/login'

  const otherLocale = locale === 'nl' ? 'EN' : 'NL'

  return (
    <header
      ref={headerRef}
      data-app-hide
      data-in={hero ? '' : undefined}
      data-tone={light ? 'light' : 'dark'}
      className={`${s.nav} ${menuOpen ? s.open : ''}`}
      onPointerOver={moveGlide}
      onPointerLeave={hideGlide}
    >
      <div className={s.bar} data-bar>
        <div className={s.glass} data-glass aria-hidden="true">
          <i ref={glideRef} className={s.glide} />
        </div>
        <svg className={s.rim} aria-hidden="true">
          <path data-rim />
        </svg>

        <div className={`${s.island} ${s.brand}`} data-island>
          <Link href={locale === 'nl' ? '/' : '/en'} className={s.logo} aria-label={t('home')}>
            <TafelLogo className={s.logoSvg} />
            <span className={s.srOnly}>TAFEL</span>
          </Link>
        </div>

        <nav className={`${s.island} ${s.links}`} aria-label="Primary" data-island>
          {navLinks.map((link) => (
            <LocaleLink key={link.hash} href={{ pathname: '/', hash: link.hash }} className={s.link} aria-label={link.label} data-glide>
              <Letters>{link.label}</Letters>
            </LocaleLink>
          ))}
          <Link href={loginHref} className={s.link} aria-label={t('login')} data-glide>
            <Letters>{t('login')}</Letters>
          </Link>
        </nav>

        <div className={`${s.island} ${s.actions}`} data-island>
          <button type="button" onClick={switchLocale} className={s.link} aria-label={otherLocale} data-glide>
            <Letters>{otherLocale}</Letters>
          </button>
          <a
            href={WHATSAPP_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className={`${s.link} ${s.touch}`}
            aria-label={t('getInTouch')}
            data-glide
          >
            <Letters>{t('getInTouch')}</Letters>
          </a>
          <span className={s.pop}>
            <button type="button" onClick={openModal} className={`${pill.btn} ${pill.white} ${pill.fill} ${s.call}`}>
              <span className={pill.roll} data-x={t('bookCall')}>{t('bookCall')}</span>
            </button>
          </span>
        </div>

        <div className={`${s.island} ${s.toggle}`} data-island>
          <button
            ref={burgerRef}
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className={`${s.burger} ${s.pop}`}
            aria-label={menuOpen ? t('close') : t('menu')}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
          >
            <i />
            <i />
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="site-menu" className={s.menu} aria-label={t('menu')}>
          {navLinks.map((link) => (
            <LocaleLink key={link.hash} href={{ pathname: '/', hash: link.hash }} onClick={() => setMenuOpen(false)}>
              {link.label}
            </LocaleLink>
          ))}
          <Link href={loginHref} onClick={() => setMenuOpen(false)}>
            {t('login')}
          </Link>
          <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)}>
            {t('getInTouch')}
          </a>
          <button type="button" onClick={switchLocale}>
            {locale === 'nl' ? 'English' : 'Nederlands'}
          </button>
          <button
            type="button"
            className={`${pill.btn} ${pill.white} ${s.menuCall}`}
            onClick={() => {
              setMenuOpen(false)
              openModal()
            }}
          >
            {t('bookCall')}
          </button>
        </nav>
      )}
    </header>
  )
}
