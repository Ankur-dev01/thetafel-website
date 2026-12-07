'use client';

import { useLocale } from 'next-intl';
import { useEffect, useRef } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import { useBodyScrollLock } from '@/lib/dashboard/useBodyScrollLock';
import { useOverlayStack } from '@/lib/dashboard/overlayStack';
import OverlayPortal from './OverlayPortal';
import { useIsDesktop } from '@/lib/dashboard/useIsDesktop';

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
  testId?: string;
};

export default function DetailPanel({
  title,
  onClose,
  children,
  footerAction,
  testId,
}: DetailPanelProps) {
  // Desktop only: the phone equivalent is DetailSheet. The portal escapes
  // the caller's `hidden md:block` wrapper, so the check lives here.
  if (!useIsDesktop()) return null;
  return (
    <DetailPanelBody title={title} onClose={onClose} footerAction={footerAction} testId={testId}>
      {children}
    </DetailPanelBody>
  );
}

function DetailPanelBody({
  title,
  onClose,
  children,
  footerAction,
  testId,
}: DetailPanelProps) {
  const closeLabel = useLocale() === 'en' ? 'Close' : 'Sluiten';
  const panelRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  // Focus management: remember the opener, focus the panel, restore on close.
  useEffect(() => {
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    return () => {
      restoreFocusRef.current?.focus?.();
      restoreFocusRef.current = null;
    };
  }, []);

  // Prevent body scroll while open (counted lock, safe with other overlays).
  useBodyScrollLock(true);
  const isTop = useOverlayStack(true);

  // Close on Escape; trap Tab inside.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // A dialog opened on top of this panel handles its own keys.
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
  }, [onClose, isTop]);

  return (
    <OverlayPortal>
      <div
        className="tf-fade-in fixed inset-0 z-40 bg-ink/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={(el) => {
          const first = el && panelRef.current !== el;
          panelRef.current = el;
          if (first) el.focus({ preventScroll: true });
        }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
        tabIndex={-1}
        className="tf-panel-in fixed inset-y-3 right-3 z-50 flex w-[calc(100%-24px)] max-w-[560px] flex-col overflow-hidden rounded-sheet bg-sheet text-ink outline-none"
      >
        <div className="flex items-center justify-between gap-3 px-6 pb-3 pt-5">
          <h2 className="tf-display truncate pt-1 text-[32px] text-ink md:text-[36px]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={iconButtonClasses('ink', 44, 'flex-shrink-0')}
            aria-label={closeLabel}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 pb-6 pt-2">{children}</div>
        {footerAction && <div className="border-t border-hairline bg-paper px-6 py-4">{footerAction}</div>}
      </aside>
    </OverlayPortal>
  );
}
