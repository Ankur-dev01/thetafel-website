// components/consumer/booking/StepR7.tsx
//
// Step R7 — booking confirmation screen.
//
// Server component. Rendered by the /book/confirmed page after a successful
// booking. Shows a big tick, the booking ref, the summary, calendar buttons,
// and a link to the manage page.

import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { buildGoogleCalendarUrl } from '@/lib/booking/icsExport';
import { CalendarIcon, CheckIcon } from './GuestIcons';
import s from './guest.module.css';

export type StepR7Data = {
  locale: 'nl' | 'en';
  restaurant: {
    slug: string;
    displayName: string;
    addressLine: string | null;
    phone: string | null;
  };
  booking: {
    ref: string;
    slotStartUtc: Date;
    partySize: number;
    durationMinutes: number;
    depositAmountCents: number | null;
    depositCurrency: string | null;
    /** Empty when only the reference is known; then there is nothing to manage or download. */
    magicLinkToken: string;
    cancelled: boolean;
    emailed: boolean;
  };
};

function formatSlotForLocale(d: Date, locale: 'nl' | 'en'): string {
  const dtf = new Intl.DateTimeFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Amsterdam',
  });
  return dtf.format(d);
}

function formatMoney(cents: number, currency: string, locale: 'nl' | 'en'): string {
  return new Intl.NumberFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

export async function StepR7({ data }: { data: StepR7Data }) {
  const t = await getTranslations({ locale: data.locale, namespace: 'booking.r7' });
  const { restaurant, booking } = data;

  const hasToken = booking.magicLinkToken !== '';
  const slotStr = formatSlotForLocale(booking.slotStartUtc, data.locale);
  const description =
    data.locale === 'nl'
      ? `Reservering bij ${restaurant.displayName}\nReferentie: ${booking.ref}\nAantal gasten: ${booking.partySize}`
      : `Reservation at ${restaurant.displayName}\nReference: ${booking.ref}\nParty size: ${booking.partySize}`;

  const googleUrl = buildGoogleCalendarUrl({
    startUtc: booking.slotStartUtc,
    durationMinutes: booking.durationMinutes,
    summary:
      data.locale === 'nl'
        ? `Reservering — ${restaurant.displayName}`
        : `Reservation — ${restaurant.displayName}`,
    description,
    location: restaurant.addressLine,
  });

  const icsUrl = `/api/v1/public/${restaurant.slug}/book/${booking.magicLinkToken}/ics`;
  const localePrefix = data.locale === 'en' ? '/en' : '';
  const manageUrl = `${localePrefix}/r/${restaurant.slug}/bookings/manage?t=${booking.magicLinkToken}`;

  return (
    <div className={s.root}>
      <div className={s.done}>
        {/* Tick + heading */}
        <div className={s.doneHero}>
          {!booking.cancelled && (
            <div aria-hidden="true" className={s.doneTick}>
              <CheckIcon size={38} strokeWidth={2.6} />
            </div>
          )}
          <h1 className={s.doneTitle}>{t(booking.cancelled ? 'cancelled_heading' : 'heading')}</h1>
          <p className={s.doneSub}>
            {t(booking.cancelled ? 'cancelled_sub' : booking.emailed ? 'sub' : 'sub_no_email', {
              restaurant: restaurant.displayName,
            })}
          </p>
        </div>

        {/* Ticket: reference on top, details below */}
        <div className={s.ticket}>
          <div className={s.ticketTop} style={{ alignItems: 'center', textAlign: 'center' }}>
            <span className={s.ticketWhenLabel}>{t('ref_label')}</span>
            <span className={s.doneRef}>{booking.ref}</span>
          </div>
          <div className={s.ticketRows}>
            <SummaryRow label={t('when_label')} value={slotStr} wide />
            <SummaryRow
              label={t('party_label')}
              value={
                data.locale === 'nl'
                  ? `${booking.partySize} personen`
                  : `${booking.partySize} guests`
              }
            />
            {restaurant.addressLine && (
              <SummaryRow label={t('where_label')} value={restaurant.addressLine} />
            )}
            {booking.depositAmountCents && booking.depositCurrency && (
              <SummaryRow
                label={t('deposit_label')}
                value={`${formatMoney(booking.depositAmountCents, booking.depositCurrency, data.locale)} ${t('deposit_paid_suffix')}`}
                accent
                wide
              />
            )}
          </div>
        </div>

        {/* Calendar buttons */}
        {!booking.cancelled && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className={s.label}>{t('calendar_label')}</span>
            <div className={s.doneCalRow}>
              <a href={googleUrl} target="_blank" rel="noopener noreferrer" className={s.btnSecondary}>
                <CalendarIcon size={18} />
                {t('calendar_google')}
              </a>
              {hasToken && (
                <a href={icsUrl} download={`thetafel-${booking.ref}.ics`} className={s.btnSecondary}>
                  <CalendarIcon size={18} />
                  {t('calendar_apple_outlook')}
                </a>
              )}
            </div>
          </div>
        )}

        {/* Manage / restaurant links */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, paddingTop: 4 }}>
          {hasToken && !booking.cancelled && (
            <Link href={manageUrl} className={s.textLink} style={{ fontSize: 15 }}>
              {t('manage_link')}
            </Link>
          )}
          {restaurant.phone && (
            <p className={s.small} style={{ fontSize: 13, textAlign: 'center' }}>
              {t('contact_prefix')}{' '}
              <a
                href={`tel:${restaurant.phone.replace(/\s+/g, '')}`}
                style={{ color: 'var(--g-ink)', fontWeight: 600, textDecoration: 'none' }}
              >
                {restaurant.phone}
              </a>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  accent,
  wide,
}: {
  label: string;
  value: string;
  accent?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={wide ? s.ticketRowWide : undefined}>
      <span className={s.rowLabel}>{label}</span>
      <span
        className={`${s.rowValue} ${s.ticketWhenFirst}`}
        style={accent ? { color: 'var(--g-orange-deep)', fontWeight: 600 } : undefined}
      >
        {value}
      </span>
    </div>
  );
}
