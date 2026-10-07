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
      <div className="border-t border-white/10 pt-3" data-testid="support-link-sidebar">
        {/* Icon rail (768–1100px): just a small "?" */}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          title={label}
          aria-label={label}
          className="tafel-tap min-[1100px]:hidden mx-auto flex h-8 w-8 items-center justify-center rounded-full border border-white/20 text-[13px] text-[#fdfaf5]/60 hover:text-[#fdfaf5]"
          style={FONT}
        >
          ?
        </a>
        {/* Full sidebar (≥1100px) */}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="tafel-tap hidden min-[1100px]:block text-[12px] leading-relaxed text-[#9c8b6a] hover:text-[#fdfaf5] underline-offset-2 hover:underline"
          style={FONT}
        >
          {label}
        </a>
        {phone && (
          <a href={`tel:${phone.replace(/\s+/g, '')}`} className="hidden min-[1100px]:block text-[12px] text-[#9c8b6a]" style={FONT}>
            {phone}
          </a>
        )}
      </div>
    );
  }

  const cls =
    variant === 'sheet'
      ? 'block px-3 pt-4 mt-2 border-t border-[#f0e8d8] text-[13px] text-[#8c8577] hover:text-[#1e1508]'
      : 'block text-center py-6 text-[12px] text-[#8c8577] hover:text-[#1e1508]';
  return (
    <a href={`mailto:${SUPPORT_EMAIL}`} className={cls} style={FONT} data-testid={`support-link-${variant}`}>
      {label}
    </a>
  );
}
