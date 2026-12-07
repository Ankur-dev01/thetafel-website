'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import type { BookingConfig } from '@/lib/booking/types';
import type { ConsumerZone } from '@/lib/booking/zones';
import { useBookingFlow } from '@/lib/booking/state';
import { TurnstileWidget } from '@/components/consumer/booking/TurnstileWidget';
import { computeDepositAmountCents, depositApplies } from '@/lib/booking/deposit';
import { DEPOSIT_STASH_PREFIX, type DepositStash } from '@/lib/booking/depositStash';
import { closePaymentTab, deliverToPaymentTab, openPaymentTab } from '@/lib/embed/paymentHandoff';
import { ArrowRightIcon, CheckIcon } from './GuestIcons';
import s from './guest.module.css';

interface Props {
  config: BookingConfig;
  zones: ConsumerZone[];
}

interface ErrorDetail {
  stage?: string;
  code?: string;
  message?: string;
  hint?: string;
  details?: string;
}


export function StepR6({ config, zones }: Props) {
  const t = useTranslations('booking.r6');
  const td = useTranslations('booking.r5');
  const tShared = useTranslations('booking.shared');
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { draft, setCanContinue } = useBookingFlow();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<ErrorDetail | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [payingMethod, setPayingMethod] = useState<'ideal' | 'creditcard' | null>(null);
  const [paymentInNewTab, setPaymentInNewTab] = useState(false);
  const te = useTranslations('embed');

  // Deposit required? Same rule the server re-derives on every call; evaluated
  // here only to decide what to render.
  const depositRequired =
    draft.partySize != null && depositApplies(config, draft.partySize, draft.slotInstant);
  const depositTotalCents =
    draft.partySize != null ? computeDepositAmountCents(config, draft.partySize) : 0;
  const currencySymbol = config.noShowPrepaidCurrency === 'EUR' ? '€' : config.noShowPrepaidCurrency;
  const formatAmount = (cents: number) =>
    (cents / 100).toFixed(2).replace('.', locale === 'nl' ? ',' : '.');

  useEffect(() => {
    setCanContinue(false);
  }, [setCanContinue]);

  const zoneLabel = useMemo(() => {
    if (!draft.zoneId) return t('zone_no_preference');
    return zones.find((z) => z.id === draft.zoneId)?.name ?? t('zone_no_preference');
  }, [draft.zoneId, zones, t]);

  const slotLabel = useMemo(() => {
    if (!draft.slotInstant) return '';
    return new Intl.DateTimeFormat(locale === 'nl' ? 'nl' : 'en', {
      timeZone: 'Europe/Amsterdam',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(draft.slotInstant));
  }, [draft.slotInstant, locale]);

  async function handleConfirm() {
    if (submitting || !turnstileToken) return;
    setSubmitting(true);
    setError(null);
    setErrorDetail(null);

    const body = {
      slug: config.slug,
      partySize: draft.partySize,
      date: draft.date,
      slotInstant: draft.slotInstant,
      zoneId: draft.zoneId,
      selectedSlotZoneIds: draft.selectedSlotZoneIds,
      guest: {
        name: draft.guest.name,
        email: draft.guest.email,
        phone: draft.guest.phone,
        note: draft.guest.note,
      },
      allergies: draft.guest.allergies,
      occasion: draft.guest.occasion,
      requests: draft.guest.requests,
      marketingConsent: draft.marketingConsent,
      locale,
      turnstileToken,
      idempotencyKey: crypto.randomUUID(),
    };

    try {
      const res = await fetch('/api/consumer/bookings/create', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.ok) {
        const errorKey = `errors.${json.error}`;
        setError(
          t.has(errorKey as Parameters<typeof t>[0])
            ? t(errorKey as Parameters<typeof t>[0])
            : t('errors.generic'),
        );
        if (json.errorDetail) setErrorDetail(json.errorDetail as ErrorDetail);
        setSubmitting(false);
        return;
      }
      const ref = encodeURIComponent(json.bookingRef);
      const tok = encodeURIComponent(json.magicLinkToken ?? '');
      const localePath = locale === 'nl' ? '' : `/${locale}`;
      // Preserve ?embed=1 across the redirect — otherwise an embedded
      // booking loses its chrome-hidden state the moment it lands on the
      // confirmation screen, even though HideInEmbed matches this route.
      const embedSuffix = searchParams?.get('embed') === '1' ? '&embed=1' : '';
      router.push(`${localePath}/r/${config.slug}/book/confirmed?ref=${ref}&t=${tok}${embedSuffix}`);
    } catch (e) {
      setError(t('errors.generic'));
      setErrorDetail({ stage: 'network', message: e instanceof Error ? e.message : String(e) });
      setSubmitting(false);
    }
  }

  // Deposit flow: start-deposit → stash the draft → hand off to Mollie. The
  // booking is only created after the guest returns and the payment is
  // verified (see the /book/return/[intentId] page). Nothing is created here.
  async function handlePay(method: 'ideal' | 'creditcard') {
    if (payingMethod || submitting || !turnstileToken) return;
    setPayingMethod(method);
    setError(null);
    setErrorDetail(null);
    const localePath = locale === 'nl' ? '' : `/${locale}`;
    // Inside a restaurant's website the payment opens in its own Tafel tab.
    // Opened here, on the click, so popup blockers allow it.
    const payTab = openPaymentTab(localePath, config.slug);
    try {
      const res = await fetch(
        `/api/v1/public/${encodeURIComponent(config.slug)}/book/start-deposit`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            slug: config.slug,
            partySize: draft.partySize,
            date: draft.date,
            slotInstant: draft.slotInstant,
            guest: { name: draft.guest.name, email: draft.guest.email, phone: draft.guest.phone },
            method,
            locale,
            turnstileToken,
            idempotencyKey: crypto.randomUUID(),
          }),
        },
      );
      const json = await res.json();
      if (!json.ok) {
        closePaymentTab(payTab);
        const errorKey = `errors.${json.error}`;
        setError(
          td.has(errorKey as Parameters<typeof td>[0])
            ? td(errorKey as Parameters<typeof td>[0])
            : td('errors.generic'),
        );
        setPayingMethod(null);
        return;
      }
      const stash: DepositStash = {
        slug: config.slug,
        locale,
        embed: searchParams?.get('embed') === '1',
        draft,
        bookingIdempotencyKey: crypto.randomUUID(),
        at: Date.now(),
      };
      const stashKey = `${DEPOSIT_STASH_PREFIX}${json.intentId}`;
      const stashValue = JSON.stringify(stash);
      try {
        sessionStorage.setItem(stashKey, stashValue);
      } catch {
        // Storage blocked: the return page falls back to its "lost draft"
        // state and the orphan-deposit cron refunds the payment.
      }
      const target: string =
        json.checkoutUrl ?? `${localePath}/r/${config.slug}/book/return/${json.intentId}`;
      if (payTab) {
        const handedOver = await deliverToPaymentTab(payTab, {
          next: target,
          stash: { key: stashKey, value: stashValue },
        });
        if (handedOver) {
          setPaymentInNewTab(true);
          return;
        }
        closePaymentTab(payTab);
      }
      window.location.href = target;
    } catch {
      closePaymentTab(payTab);
      setError(td('errors.generic'));
      setPayingMethod(null);
    }
  }

  const notes = [
    draft.guest.allergies && `${t('label_allergies')}: ${draft.guest.allergies}`,
    draft.guest.occasion && `${t('label_occasion')}: ${draft.guest.occasion}`,
    draft.guest.requests && `${t('label_requests')}: ${draft.guest.requests}`,
    draft.guest.note && `${t('label_note')}: ${draft.guest.note}`,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div className={s.section} style={{ gap: 22 }}>
      <h2 className={s.sectionTitle}>
        <span className={s.stepBadge} aria-hidden="true">
          <CheckIcon size={17} />
        </span>
        {t('heading')}
      </h2>

      {/* Booking "ticket": when on top, the rest below */}
      <div className={s.ticket}>
        <div className={s.ticketTop}>
          <span className={s.ticketWhenLabel}>{t('summary_when')}</span>
          <span className={s.ticketWhen}>{slotLabel}</span>
        </div>
        <div className={s.ticketRows}>
          <SummaryRow
            label={t('summary_party')}
            value={
              draft.partySize == null
                ? ''
                : draft.partySize === 1
                  ? tShared('guests_one', { count: 1 })
                  : tShared('guests_other', { count: draft.partySize })
            }
          />
          <SummaryRow label={t('summary_zone')} value={zoneLabel} />
          <SummaryRow label={t('summary_name')} value={draft.guest.name} />
          <SummaryRow label={t('summary_phone')} value={draft.guest.phone} />
          <SummaryRow label={t('summary_email')} value={draft.guest.email} wide />
          {notes && <SummaryRow label={t('summary_notes')} value={notes} multiline wide />}
        </div>
      </div>

      {depositRequired && (
        <div className={s.deposit} data-testid="r6-deposit-block">
          <h3 className={s.depositTitle}>{td('heading')}</h3>
          <p className={s.small} style={{ fontSize: 14, color: 'var(--g-ink-2)' }}>{td('intro')}</p>
          <div className={s.depositLine}>
            <span>
              {td('per_guest_label', {
                amount: `${currencySymbol} ${formatAmount(config.noShowPrepaidAmountCents ?? 0)}`,
              })}
            </span>
            <span>× {draft.partySize}</span>
          </div>
          <div className={s.depositTotal}>
            <span>{td('total_label')}</span>
            <span data-testid="r6-deposit-total">
              {currencySymbol} {formatAmount(depositTotalCents)}
            </span>
          </div>
          <p className={s.small}>{td('cancellation_policy')}</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <TurnstileWidget onSuccess={setTurnstileToken} onError={() => setTurnstileToken(null)} />
        {error && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <p className={s.errorBox}>{error}</p>
            {errorDetail && <pre className={s.errorDetail}>{JSON.stringify(errorDetail, null, 2)}</pre>}
          </div>
        )}
        {depositRequired && paymentInNewTab ? (
          <p role="status" data-testid="r6-pay-new-tab" className={s.status}>
            {te('paymentInNewTab')}
          </p>
        ) : depositRequired ? (
          <div className={s.payStack}>
            <button
              type="button"
              onClick={() => handlePay('ideal')}
              disabled={payingMethod !== null || !turnstileToken}
              data-testid="r6-pay-ideal"
              className={s.btnPrimary}
            >
              <span>{payingMethod === 'ideal' ? td('processing') : td('pay_ideal')}</span>
              <span className={s.btnArrow} aria-hidden="true">
                <ArrowRightIcon size={18} />
              </span>
            </button>
            <button
              type="button"
              onClick={() => handlePay('creditcard')}
              disabled={payingMethod !== null || !turnstileToken}
              data-testid="r6-pay-card"
              className={s.btnSecondary}
            >
              {payingMethod === 'creditcard' ? td('processing') : td('pay_card')}
            </button>
            <p className={s.small}>{td('pay_note')}</p>
          </div>
        ) : (
          <div className={s.confirmRow}>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting || !turnstileToken}
              className={s.btnPrimary}
            >
              <span>{submitting ? t('confirming') : t('confirm')}</span>
              <span className={s.btnArrow} aria-hidden="true">
                <CheckIcon size={18} />
              </span>
            </button>
          </div>
        )}
        <p className={s.small}>{t('terms_disclaimer')}</p>
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  multiline,
  wide,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={wide ? s.ticketRowWide : undefined}>
      <span className={s.rowLabel}>{label}</span>
      <span className={`${s.rowValue} ${multiline ? s.rowValueMulti : ''}`}>{value}</span>
    </div>
  );
}
