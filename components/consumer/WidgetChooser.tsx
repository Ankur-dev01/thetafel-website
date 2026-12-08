// components/consumer/WidgetChooser.tsx
//
// The guest's first screen inside the website widget: two big colour tiles,
// "book a table" (brand orange) and "order takeaway" (ochre). Server
// component; the page decides whether this screen is shown at all.

import { Link } from '@/i18n/routing'
import {
  ArrowRightIcon,
  BagArt,
  BagIcon,
  CalendarIcon,
  ClocheArt,
} from '@/components/consumer/booking/GuestIcons'
import g from '@/components/consumer/booking/guest.module.css'

export interface WidgetChooserText {
  title: string
  bookTitle: string
  bookBody: string
  takeawayTitle: string
  takeawayBody: string
  poweredBy: string
}

export function WidgetChooser({
  name,
  bookHref,
  takeawayHref,
  text,
}: {
  name: string
  bookHref: string
  takeawayHref: string
  text: WidgetChooserText
}) {
  const t = (k: keyof WidgetChooserText) => text[k]
  return (
    <div className={`${g.root} ${g.chooser}`}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p className={g.eyebrow}>
          <span className={g.eyebrowDot} aria-hidden="true" />
          <span>{name}</span>
        </p>
        <h1 className={g.chooserGreeting}>{t('title')}</h1>
      </header>

      <nav aria-label={t('title')} className={g.choices}>
        <Link
          href={bookHref}
          className={`${g.choice} ${g.choiceBook}`}
          data-testid="widget-choose-book"
        >
          <span className={g.choiceArt} aria-hidden="true">
            <ClocheArt size={96} />
          </span>
          <span className={g.choiceIcon} aria-hidden="true">
            <CalendarIcon size={24} />
          </span>
          <span className={g.choiceBottom}>
            <span className={g.choiceText}>
              <span className={g.choiceTitle}>{t('bookTitle')}</span>
              <span className={g.choiceBody}>{t('bookBody')}</span>
            </span>
            <span className={g.choiceGo} aria-hidden="true">
              <ArrowRightIcon size={20} />
            </span>
          </span>
        </Link>
        <Link
          href={takeawayHref}
          className={`${g.choice} ${g.choiceTakeaway}`}
          data-testid="widget-choose-takeaway"
        >
          <span className={g.choiceArt} aria-hidden="true">
            <BagArt size={96} />
          </span>
          <span className={g.choiceIcon} aria-hidden="true">
            <BagIcon size={24} />
          </span>
          <span className={g.choiceBottom}>
            <span className={g.choiceText}>
              <span className={g.choiceTitle}>{t('takeawayTitle')}</span>
              <span className={g.choiceBody}>{t('takeawayBody')}</span>
            </span>
            <span className={g.choiceGo} aria-hidden="true">
              <ArrowRightIcon size={20} />
            </span>
          </span>
        </Link>
      </nav>

      <p className={g.chooserFoot}>{t('poweredBy')}</p>
    </div>
  )
}
