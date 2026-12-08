// components/consumer/booking/BookingStepShell.tsx
//
// The interactive booking shell. Renders chrome (back-to-restaurant link,
// title, progress bar, step counter, footer button row) plus a slot for
// step content. Progress and counter reflect the VISIBLE step set
// (R3/R5 may be skipped), not the raw step ID.

'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useBookingFlow } from '@/lib/booking/state';
import { BookingProgressDots } from './BookingProgressDots';
import HideInEmbed from '@/components/consumer/HideInEmbed';
import { ArrowRightIcon, ChevronLeftIcon } from './GuestIcons';
import s from './guest.module.css';

interface Props {
  restaurantName: string;
  /** Locale-prefixed path back to the restaurant page. */
  restaurantHref: string;
  children: ReactNode;
}

export function BookingStepShell({ restaurantName, restaurantHref, children }: Props) {
  const shared = useTranslations('booking.shared');
  const shell = useTranslations('booking.shell');
  const { currentVisibleIndex, totalVisibleSteps, goBack, goNext, canContinue } = useBookingFlow();
  const atFirst = currentVisibleIndex <= 1;
  const atLast = totalVisibleSteps > 1 && currentVisibleIndex >= totalVisibleSteps;

  return (
    <div className={`${s.root} ${s.shell}`}>
      {/* Back-to-restaurant link (hidden inside a restaurant's own website) */}
      <HideInEmbed>
        <div>
          <Link href={restaurantHref} className={s.backLink}>
            <ChevronLeftIcon size={18} />
            <span>{shell('back_to_restaurant')}</span>
          </Link>
        </div>
      </HideInEmbed>

      {/* Heading */}
      <header className={s.header}>
        <p className={s.eyebrow}>
          <span className={s.eyebrowDot} aria-hidden="true" />
          <span>{shell('subtitle_at', { name: restaurantName })}</span>
        </p>
        <h1 className={s.title}>{shell('title')}</h1>
      </header>

      {/* Progress: segments + counter */}
      <div className={s.progress}>
        <BookingProgressDots current={currentVisibleIndex} total={totalVisibleSteps} />
        <p className={s.progressLabel}>
          {shared('step_of', { current: currentVisibleIndex, total: totalVisibleSteps })}
        </p>
      </div>

      {/* Step content slot */}
      <section aria-live="polite" className={s.sheet}>
        {children}
      </section>

      {/* Footer button row */}
      <footer className={s.footer}>
        <button type="button" onClick={goBack} disabled={atFirst} className={s.btnGhost}>
          <span className={s.btnGhostCircle} aria-hidden="true">
            <ChevronLeftIcon size={18} />
          </span>
          <span>{shared('back')}</span>
        </button>
        {/* The review step has its own confirm/pay buttons, so the
            (always disabled) Continue is not shown there. */}
        {!atLast && (
          <button
            type="button"
            onClick={canContinue ? goNext : undefined}
            disabled={!canContinue}
            className={s.btnPrimary}
          >
            <span>{shared('continue')}</span>
            <span className={s.btnArrow} aria-hidden="true">
              <ArrowRightIcon size={18} />
            </span>
          </button>
        )}
      </footer>
    </div>
  );
}
