'use client';

import { useLocale } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import { useBodyScrollLock } from '@/lib/dashboard/useBodyScrollLock';
import { useOverlayStack } from '@/lib/dashboard/overlayStack';
import OverlayPortal from './OverlayPortal';

/**
 * DetailSheet — phone full-screen sheet sliding in from the right.
 * Backdrop tap closes. Traps focus while open; restores focus on close.
 *
 * Callers render this unconditionally inside a `md:hidden` wrapper (the
 * desktop equivalent is a separate `DetailPanel` in a `hidden md:block`
 * sibling) — the CSS hides the sheet's markup on desktop, but React effects
 * don't know that. Without the `min-width: 768px` check below, `open`'s
 * scroll-lock and focus-trap effects still fire on desktop the moment an
 * item is selected, locking body scroll and stealing focus into an
 * invisible panel until the item selection is cleared.
 */

type DetailSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footerAction?: React.ReactNode;
  testId?: string;
};

export default function DetailSheet({
  open,
  onClose,
  title,
  children,
  footerAction,
  testId,
}: DetailSheetProps) {
  const closeLabel = useLocale() === 'en' ? 'Close' : 'Sluiten';
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)');
    setIsDesktop(mql.matches);
    const onChange = () => setIsDesktop(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const effectiveOpen = open && !isDesktop;

  // Focus management: remember the opener, focus the panel, restore on close.
  useEffect(() => {
    if (effectiveOpen) {
      restoreFocusRef.current = document.activeElement as HTMLElement | null;
      panelRef.current?.focus();
    } else {
      restoreFocusRef.current?.focus?.();
      restoreFocusRef.current = null;
    }
  }, [effectiveOpen]);

  // Prevent body scroll while open (counted lock, safe with other overlays).
  useBodyScrollLock(effectiveOpen);
  const isTop = useOverlayStack(effectiveOpen);

  // Close on Escape; trap Tab inside.
  useEffect(() => {
    if (!effectiveOpen) return;

    function onKeyDown(e: KeyboardEvent) {
      if (!isTop()) return;
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [effectiveOpen, onClose, isTop]);

  return (
    <OverlayPortal>
      <div
        className={
          'fixed inset-0 bg-ink/50 z-40 transition-opacity duration-200 ' +
          (effectiveOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')
        }
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-hidden={!effectiveOpen}
        data-testid={testId}
        tabIndex={-1}
        className={
          'fixed inset-y-0 right-0 z-50 w-full max-w-[480px] bg-sheet text-ink flex flex-col outline-none transition-transform duration-200 ' +
          (effectiveOpen ? 'translate-x-0' : 'translate-x-full')
        }
      >
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
          <h2 className="tf-display truncate pt-1 text-[32px] text-ink md:text-[36px]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            tabIndex={effectiveOpen ? 0 : -1}
            className={iconButtonClasses('ink', 44, 'flex-shrink-0')}
            aria-label={closeLabel}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 md:px-6">{children}</div>
        {footerAction && (
          <div className="border-t border-hairline bg-paper px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footerAction}
          </div>
        )}
      </div>
    </OverlayPortal>
  );
}
