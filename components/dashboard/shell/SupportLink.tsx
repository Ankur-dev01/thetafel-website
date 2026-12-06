import { SUPPORT_EMAIL, SUPPORT_PHONE, supportHelpText } from '@/lib/support/contact';

/**
 * Quiet "Hulp nodig? hello@thetafel.nl" mailto link, shown on every dashboard
 * surface: sidebar footer (full text ≥1100px, a small "?" on the icon rail),
 * the phone "Meer" sheet, and the kitchen shell. One component, one constants
 * file (lib/support/contact.ts).
 */

type SupportLinkProps = {
  locale: 'nl' | 'en';
  variant: 'sidebar' | 'sheet' | 'footer';
};

const FONT = { fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 500 } as const;

export default function SupportLink({ locale, variant }: SupportLinkProps) {
  const help = supportHelpText(locale);
  const label = `${help} ${SUPPORT_EMAIL}`;
  const phone = SUPPORT_PHONE;

  if (variant === 'sidebar') {
    return (
      <div data-testid="support-link-sidebar">
        {/* Icon rail (768–1100px): just a small "?" */}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          title={label}
          aria-label={label}
          className="tafel-tap min-[1100px]:hidden mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-ink-2 text-[14px] text-muted-on-dark hover:text-sheet"
          style={FONT}
        >
          ?
        </a>
        {/* Full sidebar (≥1100px) */}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="tafel-tap hidden min-[1100px]:block text-[12px] leading-relaxed text-muted-on-dark hover:text-sheet underline-offset-2 hover:underline"
          style={FONT}
        >
          {label}
        </a>
        {phone && (
          <a href={`tel:${phone.replace(/\s+/g, '')}`} className="hidden min-[1100px]:block tf-num text-[12px] text-muted-on-dark" style={FONT}>
            {phone}
          </a>
        )}
      </div>
    );
  }

  const cls =
    variant === 'sheet'
      ? 'block px-4 pt-4 mt-2 text-[13px] text-muted hover:text-ink'
      : 'block text-center py-6 text-[12px] text-muted hover:text-ink';
  return (
    <a href={`mailto:${SUPPORT_EMAIL}`} className={cls} style={FONT} data-testid={`support-link-${variant}`}>
      {label}
    </a>
  );
}
