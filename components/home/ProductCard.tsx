'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { cx } from './layout'
import { ArrowIcon, CalendarIcon, ClockIcon, TafelMark } from './svgs'
import HoverText from './HoverText'
import s from './products.module.css'

export const PRODUCTS = ['reservations', 'qr', 'takeaway', 'floor', 'insights', 'delivery'] as const
export type Product = (typeof PRODUCTS)[number]

/** `tab` is the tabIndex of the controls on the card: only the card in front takes part in tabbing. */
type Props = { product: Product; split: boolean; tab: 0 | -1 }

/**
 * One card of the products section: the words on the left, something to look at or play with on the
 * right. All sizes are in --u, a 1421st of the card's width. Products.tsx moves the card, and what is on
 * it (data-art) a little less than the card itself.
 */
export default function ProductCard({ product, split, tab }: Props) {
  const t = useTranslations(`home.products.${product}`)
  const soon = product === 'delivery'

  return (
    <div className={s.face} data-face="">
      {!soon && <Picture name="bg" width={1198} height={760} className={s.bg} />}
      <div className={s.words} data-words="">
        <p className={s.label}><TafelMark /><span>{t('label')}</span></p>
        <h3>
          {t('title').split('\n').map((line) => <HoverText key={line} split={split}>{line}</HoverText>)}
        </h3>
        <div className={s.body}><HoverText split={split}>{t('body')}</HoverText></div>
        {soon && <span className={s.soon}>{t('soon')}</span>}
      </div>
      {product === 'reservations' && <Booking tab={tab} />}
      {(product === 'qr' || product === 'takeaway') && (
        <Picture name={product} alt={t('phoneAlt')} width={932} height={908} className={cx(s.art, s.phone)} art />
      )}
      {product === 'qr' && <i className={s.scan} />}
      {product === 'floor' && <FloorPlan tab={tab} />}
      {product === 'insights' && <Week />}
      {soon && <Route />}
    </div>
  )
}

/** Small files that are also needed in the copy on the turning commission card, so they load early. */
function Picture({ name, alt = '', art, ...rest }: { name: string; alt?: string; art?: boolean; width: number; height: number; className: string }) {
  return (
    <Image src={`/images/home/products/${name}.webp`} alt={alt} unoptimized loading="eager" fetchPriority="low" draggable={false} data-art={art ? '' : undefined} {...rest} />
  )
}

/* ---------- Reservations: pick a day and a time, and confirm ---------- */

const DAYS = ['day1', 'day2', 'day3', 'day4'] as const
const TIMES = ['18:00', '18:30', '19:00', '19:30']

function Booking({ tab }: { tab: 0 | -1 }) {
  const t = useTranslations('home.products.reservations')
  const [day, setDay] = useState(1)
  const [time, setTime] = useState(2)
  const [booked, setBooked] = useState(false)

  return (
    <div className={cx(s.art, s.panel)} data-art="" data-control="">
      <div>
        <p className={s.top}><CalendarIcon />{t('selectDay')}</p>
        <div className={cx(s.chips, s.days)}>
          {DAYS.map((key, i) => (
            <button key={key} type="button" tabIndex={tab} className={s.chip} aria-pressed={i === day} onClick={() => { setDay(i); setBooked(false) }}>{t(key)}</button>
          ))}
        </div>
      </div>
      <div>
        <p className={s.top}><ClockIcon />{t('selectTime')}</p>
        <div className={cx(s.chips, s.times)}>
          {TIMES.map((at, i) => (
            <button key={at} type="button" tabIndex={tab} className={s.chip} aria-pressed={i === time} onClick={() => { setTime(i); setBooked(false) }}>{at}</button>
          ))}
        </div>
      </div>
      <button type="button" tabIndex={tab} className={cx(s.confirm, booked && s.booked)} onClick={() => setBooked(!booked)}>
        <span aria-live="polite">{booked ? t('booked', { day: t(DAYS[day]), time: TIMES[time] }) : t('confirm')}</span>
        <ArrowIcon />
      </button>
    </div>
  )
}

/* ---------- Floor plan: open and close tables ---------- */

const ZONES = [{ key: 'inside', seats: [2, 4, 4, 6] }, { key: 'terrace', seats: [2, 2, 4, 4] }] as const

function FloorPlan({ tab }: { tab: 0 | -1 }) {
  const t = useTranslations('home.products.floor')
  const [closed, setClosed] = useState<number[]>([7])

  return (
    <div className={cx(s.art, s.panel)} data-art="" data-control="">
      {ZONES.map((zone, z) => (
        <div key={zone.key}>
          <p className={s.zone}>
            <span>{t(zone.key)}</span>
            <span>{t('seats', { n: zone.seats.reduce((sum, n) => sum + n, 0) })}</span>
          </p>
          <div className={s.room}>
            {zone.seats.map((seats, i) => {
              const table = z * 4 + i + 1
              const open = !closed.includes(table)
              return (
                <button
                  key={table}
                  type="button"
                  tabIndex={tab}
                  className={s.table}
                  aria-pressed={open}
                  aria-label={`T${table}, ${t('seats', { n: seats })}`}
                  onClick={() => setClosed(open ? [...closed, table] : closed.filter((one) => one !== table))}
                >
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <g>{Array.from({ length: seats }, (_, n) => <path key={n} d="M43 11a40 40 0 0 1 14 0" transform={`rotate(${(n / seats) * 360} 50 50)`} />)}</g>
                    <circle cx="50" cy="50" r="28" />
                  </svg>
                  <b>T{table}</b>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <p className={s.foot} aria-live="polite">{t('open', { n: 8 - closed.length })}</p>
    </div>
  )
}

/* ---------- Insights: an example week ---------- */

const GUESTS = [22, 26, 31, 44, 68, 61, 39]
const MOST = Math.max(...GUESTS)

function Week() {
  const t = useTranslations('home.products.insights')
  const days = t('days').split(' ')

  return (
    <div className={cx(s.art, s.panel)} data-art="" data-control="">
      <p className={s.big}>{t('busiest')}</p>
      <div className={s.bars} role="img" aria-label={`${t('guests')}: ${GUESTS.map((n, i) => `${days[i]} ${n}`).join(', ')}`}>
        {GUESTS.map((n, i) => (
          <div key={i} className={cx(s.bar, n === MOST && s.most)} style={{ '--h': n / MOST, '--n': i } as React.CSSProperties}>
            <em>{n}</em><i /><span>{days[i]}</span>
          </div>
        ))}
      </div>
      <p className={s.small}>{t('guests')}</p>
    </div>
  )
}

/* ---------- Delivery: a ride from the restaurant to the door, which Products.tsx runs ---------- */

const ROAD = 'M150 700C330 760 420 660 360 540S300 330 470 330 690 300 650 170'

function Route() {
  return (
    <div className={cx(s.art, s.road)} data-art="">
      <svg viewBox="0 0 800 908" fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={ROAD} stroke="rgba(255, 255, 255, 0.28)" strokeDasharray="1 24" />
        <path d={ROAD} stroke="#fff" data-ridden="" />
        <circle cx="150" cy="700" r="58" fill="#fff" />
        <TafelMark x="116" y="671" width="68" height="60" color="#160a04" strokeWidth="0" />
        <circle cx="650" cy="150" r="58" fill="#e84f03" />
        <path d="M624 152 650 128 676 152M632 146v26h36v-26" stroke="#fff" />
        <g data-rider=""><circle r="26" fill="#ff8d34" /><circle r="11" fill="#fff" /></g>
      </svg>
    </div>
  )
}
