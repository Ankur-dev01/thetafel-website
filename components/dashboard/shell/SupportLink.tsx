'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import OverlayPortal from '@/components/dashboard/ui/OverlayPortal';
import { SUPPORT_EMAIL, SUPPORT_PHONE, supportHelpText } from '@/lib/support/contact';

/**
 * "Need help? hello@thetafel.nl" on every dashboard surface: sidebar footer
 * (full text ≥1100px, a small "?" on the icon rail), the phone "Meer" sheet,
 * and the kitchen shell. One component, one constants file
 * (lib/support/contact.ts).
 *
 * It used to be a bare mailto: link, which does nothing on a computer with
 * no mail app set up (most Windows PCs using Gmail in the browser). Now it
 * opens a small card with the address and three ways to reach us: open the
 * mail app, write in Gmail on the web, or copy the address.
 */

type SupportLinkProps = {
  locale: 'nl' | 'en';
  variant: 'sidebar' | 'sheet' | 'footer';
};

const COPY = {
  nl: {
    title: 'We helpen je graag',
    body: 'Mail ons, we reageren meestal binnen een werkdag.',
    mailApp: 'Open in je mailprogramma',
    gmail: 'Schrijf in Gmail',
    copy: 'Kopieer e-mailadres',
    copied: 'Gekopieerd',
    call: 'Bel ons',
    subject: 'Hulp met mijn Tafel-dashboard',
  },
  en: {
    title: 'Happy to help',
    body: 'Email us, we usually reply within one working day.',
    mailApp: 'Open in your mail app',
    gmail: 'Write in Gmail',
    copy: 'Copy email address',
    copied: 'Copied',
    call: 'Call us',
    subject: 'Help with my Tafel dashboard',
  },
} as const;

export default function SupportLink({ locale, variant }: SupportLinkProps) {
  const help = supportHelpText(locale);
  const label = `${help} ${SUPPORT_EMAIL}`;
  const c = COPY[locale];
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);

  // The sidebar scrolls (overflow), so the card is portalled and placed
  // next to the button with fixed coordinates instead of inside it.
  function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    if (open) {
      setOpen(false);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const W = 300;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rail = variant === 'sidebar' && vw < 1100;
    const left = rail ? r.right + 14 : Math.min(Math.max(12, variant === 'sidebar' ? r.left : r.left + r.width / 2 - W / 2), vw - W - 12);
    const bottom = rail ? vh - r.bottom : vh - r.top + 10;
    setPos({ left, bottom });
    setOpen(true);
  }

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
    } catch {
      // Older browsers / insecure context: select-and-copy fallback.
      const ta = document.createElement('textarea');
      ta.value = SUPPORT_EMAIL;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const subject = encodeURIComponent(c.subject);
  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${subject}`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}&su=${subject}`;

  const rowClass =
    'tafel-tap flex w-full items-center gap-3 rounded-full px-3 py-2.5 text-left text-[14px] font-semibold text-ink transition-colors hover:bg-sheet';

  const popover = open && pos && (
    <OverlayPortal>
    <div
      ref={popRef}
      role="dialog"
      aria-label={c.title}
      data-testid="support-popover"
      style={{ left: pos.left, bottom: pos.bottom }}
      className="tf-modal-in fixed z-[80] w-[300px] max-w-[calc(100vw-24px)] rounded-block bg-paper p-3 text-ink shadow-[0_18px_40px_-12px_rgba(16,16,16,0.45)]"
    >
      <div className="px-3 pb-2 pt-2">
        <p className="tf-display text-[24px] text-ink">{c.title}</p>
        <p className="mt-1 text-[13px] leading-snug text-muted">{c.body}</p>
        <p className="tf-num mt-2 select-all text-[14px] text-ink">{SUPPORT_EMAIL}</p>
      </div>
      <a href={mailto} className={rowClass} data-testid="support-mailto">
        <span className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-full bg-sheet"><Icon name="mail" size={16} /></span>
        {c.mailApp}
      </a>
      <a href={gmail} target="_blank" rel="noopener noreferrer" className={rowClass} data-testid="support-gmail">
        <span className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-full bg-sheet"><Icon name="external" size={16} /></span>
        {c.gmail}
      </a>
      <button type="button" onClick={copyAddress} className={rowClass} data-testid="support-copy">
        <span className={`inline-flex h-8 w-8 flex-none items-center justify-center rounded-full ${copied ? 'bg-sage text-sage-ink' : 'bg-sheet'}`}>
          <Icon name={copied ? 'check' : 'copy'} size={16} />
        </span>
        <span aria-live="polite">{copied ? c.copied : c.copy}</span>
      </button>
      {SUPPORT_PHONE && (
        <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className={rowClass}>
          <span className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-full bg-sheet"><Icon name="phone" size={16} /></span>
          {c.call} <span className="tf-num font-medium text-muted">{SUPPORT_PHONE}</span>
        </a>
      )}
    </div>
    </OverlayPortal>
  );

  if (variant === 'sidebar') {
    return (
      <div ref={rootRef} className="relative" data-testid="support-link-sidebar">
        {/* Icon rail (768–1100px): just a small "?" */}
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          title={label}
          aria-label={label}
          className="tafel-tap mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-ink-2 text-[14px] font-medium text-muted-on-dark hover:text-sheet min-[1100px]:hidden"
        >
          ?
        </button>
        {/* Full sidebar (≥1100px) */}
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="tafel-tap hidden w-full items-center gap-2 rounded-full text-left text-[12px] font-medium leading-relaxed text-muted-on-dark hover:text-sheet min-[1100px]:flex"
        >
          <Icon name="mail" size={15} />
          <span className="truncate">{label}</span>
        </button>
        {popover}
      </div>
    );
  }

  const cls =
    variant === 'sheet'
      ? 'mx-4 mt-2 flex items-center gap-2 pt-4 text-[13px] text-muted hover:text-ink'
      : 'mx-auto flex items-center justify-center gap-2 py-6 text-[12px] text-muted hover:text-ink';
  return (
    <div ref={rootRef} className="relative flex justify-center">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className={`tafel-tap ${cls} font-medium`}
        data-testid={`support-link-${variant}`}
      >
        <Icon name="mail" size={15} />
        {label}
      </button>
      {popover}
    </div>
  );
}
