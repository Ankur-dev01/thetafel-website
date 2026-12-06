'use client';

import { useLocale } from 'next-intl';
import { useEffect, useRef } from 'react';
import { useBodyScrollLock } from '@/lib/dashboard/useBodyScrollLock';

/**
 * DetailPanel — desktop overlay for list+detail pages: a right-side panel
 * over a blurred backdrop, closing on ESC or backdrop click.
 *
 * Previously this rendered inline as a `sticky` aside placed after the list
 * grid in the DOM — on a long list (e.g. many menu items) that put the panel
 * far below the fold, so opening it required scrolling down to see it. Fixed
 * positioning makes it an overlay regardless of where it sits in the list
 * page's markup. Mirrors DetailSheet's focus-trap/scroll-lock/ESC handling
 * (the mobile equivalent), just wider and without DetailSheet's viewport
 * guard, since callers only mount this inside a `hidden md:block` wrapper.
 */

type DetailPanelProps = {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footerAction?: React.ReactNode;
};

export default function DetailPanel({
  title,
  onClose,
  children,
  footerAction,
}: DetailPanelProps) {
  const closeLabel = useLocale() === 'en' ? 'Close' : 'Sluiten';
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  // Focus management: remember the opener, focus the panel, restore on close.
  useEffect(() => {
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => {
      restoreFocusRef.current?.focus?.();
      restoreFocusRef.current = null;
    };
  }, []);

  // Prevent body scroll while open (counted lock, safe with other overlays).
  useBodyScrollLock(true);

  // Close on Escape; trap Tab inside.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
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
  }, [onClose]);

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="fixed inset-y-0 right-0 z-50 w-full max-w-[560px] bg-white shadow-[0_12px_40px_rgba(30,21,8,0.18)] flex flex-col outline-none"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#e7ddc9]">
          <h2
            className="text-[18px] text-[#1e1508] truncate"
            style={{ fontFamily: 'var(--font-raleway), Raleway, sans-serif', fontWeight: 900 }}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="tafel-tap p-2 -m-1 rounded text-[#1e1508] hover:bg-[#f0e8d8] transition-colors flex-shrink-0"
            aria-label={closeLabel}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footerAction && <div className="px-5 py-4 bg-[#f7f2e9] border-t border-[#e7ddc9]">{footerAction}</div>}
      </aside>
    </>
  );
}
