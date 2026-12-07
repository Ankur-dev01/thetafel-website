'use client';

import { useLocale } from 'next-intl';
import { useEffect, useRef } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import { useBodyScrollLock } from '@/lib/dashboard/useBodyScrollLock';
import { useOverlayStack } from '@/lib/dashboard/overlayStack';
import OverlayPortal from './OverlayPortal';

/**
 * Modal — the one dashboard dialog shell (redesign, Dec 2026).
 *
 *  - Rendered through OverlayPortal, so it always covers the viewport, never
 *    just the cream sheet.
 *  - Phone: a sheet that rises from the bottom, full height for long forms.
 *    Desktop: centred card with 36px corners, max 88vh tall.
 *  - Header: condensed caps title (+ optional kicker line) and a round close
 *    button. Body scrolls; the footer stays pinned at the bottom.
 *  - Locks page scroll (counted lock), closes on Escape / backdrop click
 *    unless `busy`, moves focus in on open and back to the opener on close.
 *  - `as="form"` turns the card into the <form>, so footer submit buttons work.
 *  - `layer="top"` for a dialog opened from inside another dialog.
 *
 * Callers keep their own `open` state and return nothing when closed, or pass
 * `open` here.
 */

type ModalProps = {
  open?: boolean;
  title: string;
  kicker?: React.ReactNode;
  onClose: () => void;
  busy?: boolean;
  size?: 'sm' | 'md' | 'lg';
  layer?: 'base' | 'top';
  /** Tall forms take the full phone screen; short confirmations stay compact. */
  tall?: boolean;
  as?: 'div' | 'form';
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  role?: 'dialog' | 'alertdialog';
  testId?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
};

const WIDTH = { sm: 'md:max-w-[460px]', md: 'md:max-w-[600px]', lg: 'md:max-w-[760px]' } as const;

export default function Modal({
  open = true,
  title,
  kicker,
  onClose,
  busy = false,
  size = 'md',
  layer = 'base',
  tall = false,
  as = 'div',
  onSubmit,
  role = 'dialog',
  testId,
  footer,
  children,
}: ModalProps) {
  const closeLabel = useLocale() === 'en' ? 'Close' : 'Sluiten';
  const cardRef = useRef<HTMLElement | null>(null);

  useBodyScrollLock(open);

  // Back to the opener on close. (Focus moves in from attachCard below,
  // because the portal only mounts the card on the second render pass.)
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    return () => opener?.focus?.({ preventScroll: true });
  }, [open]);

  function attachCard(el: HTMLElement | null) {
    const first = el && cardRef.current !== el;
    cardRef.current = el;
    // Respect an autoFocus field inside; otherwise focus the card itself.
    if (first && el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
  }

  const isTop = useOverlayStack(open);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape' || busy) return;
      if (!isTop()) return;
      onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose, isTop]);

  if (!open) return null;

  const z = layer === 'top' ? 'z-[70]' : 'z-[60]';
  const cardClass = [
    'tf-modal-in relative flex w-full flex-col overflow-hidden bg-sheet text-ink outline-none',
    'rounded-t-[32px] md:rounded-sheet',
    tall ? 'h-[calc(100dvh-24px)] md:h-auto md:max-h-[88vh]' : 'max-h-[calc(100dvh-24px)] md:max-h-[88vh]',
    WIDTH[size],
  ].join(' ');

  const inner = (
    <>
      <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-6 md:px-7 md:pt-7">
        <div className="min-w-0">
          {kicker && <div className="mb-1.5 text-[13px] font-medium text-muted">{kicker}</div>}
          <h2 className="tf-display text-[32px] text-ink md:text-[38px]">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label={closeLabel}
          title={closeLabel}
          className={iconButtonClasses('paper', 44, 'mt-[-4px]')}
        >
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-2 md:px-7">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center gap-2 bg-paper px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-7">
          {footer}
        </div>
      )}
    </>
  );

  const common = {
    role,
    'aria-modal': true as const,
    'aria-label': title,
    'data-testid': testId,
    tabIndex: -1,
    className: cardClass,
  };

  return (
    <OverlayPortal>
      <div className={`fixed inset-0 ${z} flex items-end justify-center md:items-center md:p-6`}>
        <div
          className="tf-fade-in absolute inset-0 bg-ink/55 backdrop-blur-[3px]"
          onClick={busy ? undefined : onClose}
          aria-hidden="true"
        />
        {as === 'form' ? (
          <form {...common} ref={attachCard} onSubmit={onSubmit} noValidate>
            {inner}
          </form>
        ) : (
          <div {...common} ref={attachCard}>
            {inner}
          </div>
        )}
      </div>
    </OverlayPortal>
  );
}
