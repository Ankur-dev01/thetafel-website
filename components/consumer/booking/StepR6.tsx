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

const AMBER = '#d4820a';
const AMBER_HOVER = '#b8710a';
const NIGHT = '#1a1a1a';
const WHITE = '#ffffff';
const DISABLED_BG = '#e8e4dc';
const DISABLED_TEXT = '#7a7670';

export function StepR6({ config, zones }: Props) {
  const t = useTranslations('booking.r6');
  const td = useTranslations('booking.r5');
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { draft, setCanContinue } = useBookingFlow();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<ErrorDetail | null>(null);
  const [isHover, setIsHover] = useState(false);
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

  const buttonStyle: React.CSSProperties = submitting
    ? {
        backgroundColor: DISABLED_BG,
        color: DISABLED_TEXT,
        cursor: 'not-allowed',
        border: 'none',
        borderRadius: 6,
        padding: '10px 24px',
        fontSize: 14,
        fontWeight: 500,
        boxShadow: 'none',
        alignSelf: 'flex-end',
        transition: 'background-color 120ms',
      }
    : {
        backgroundColor: isHover ? AMBER_HOVER : AMBER,
        color: WHITE,
        cursor: 'pointer',
        border: 'none',
        borderRadius: 6,
        padding: '10px 24px',
        fontSize: 14,
        fontWeight: 500,
        boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
        alignSelf: 'flex-end',
        transition: 'background-color 120ms',
      };

  return (
    <div className="flex flex-col gap-6">
      <h2 className="font-display text-xl text-night sm:text-2xl">{t('heading')}</h2>

      <div className="flex flex-col gap-4">
        <SummaryRow label={t('summary_when')} value={slotLabel} />
        <SummaryRow label={t('summary_party')} value={String(draft.partySize ?? '')} />
        <SummaryRow label={t('summary_zone')} value={zoneLabel} />
        <SummaryRow label={t('summary_name')} value={draft.guest.name} />
        <SummaryRow label={t('summary_email')} value={draft.guest.email} />
        <SummaryRow label={t('summary_phone')} value={draft.guest.phone} />
        {(draft.guest.allergies || draft.guest.occasion || draft.guest.requests || draft.guest.note) && (
          <SummaryRow
            label={t('summary_notes')}
            value={[
              draft.guest.allergies && `${t('label_allergies')}: ${draft.guest.allergies}`,
              draft.guest.occasion && `${t('label_occasion')}: ${draft.guest.occasion}`,
              draft.guest.requests && `${t('label_requests')}: ${draft.guest.requests}`,
              draft.guest.note && `${t('label_note')}: ${draft.guest.note}`,
            ]
              .filter(Boolean)
              .join('\n')}
            multiline
          />
        )}
      </div>

      {depositRequired && (
        <div className="flex flex-col gap-3 rounded-card bg-warm p-4" data-testid="r6-deposit-block">
          <h3 className="font-display text-base text-night">{td('heading')}</h3>
          <p className="text-sm text-night/70">{td('intro')}</p>
          <div className="flex justify-between text-sm text-night/70">
            <span>
              {td('per_guest_label', {
                amount: `${currencySymbol} ${formatAmount(config.noShowPrepaidAmountCents ?? 0)}`,
              })}
            </span>
            <span>× {draft.partySize}</span>
          </div>
          <div className="flex justify-between border-t border-night/10 pt-2 text-lg font-bold text-night">
            <span>{td('total_label')}</span>
            <span data-testid="r6-deposit-total">
              {currencySymbol} {formatAmount(depositTotalCents)}
            </span>
          </div>
          <p className="text-xs text-night/60">{td('cancellation_policy')}</p>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-night/10 pt-4">
        <TurnstileWidget onSuccess={setTurnstileToken} onError={() => setTurnstileToken(null)} />
        {error && (
          <div className="flex flex-col gap-1">
            <p className="text-sm text-red-700">{error}</p>
            {errorDetail && (
              <pre
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                  fontSize: 11,
                  color: NIGHT,
                  backgroundColor: '#f5efe6',
                  padding: 8,
                  borderRadius: 4,
                  whiteSpace: 'pre-wrap',
                  margin: 0,
                  border: '1px solid #e0d8c8',
                }}
              >
                {JSON.stringify(errorDetail, null, 2)}
              </pre>
            )}
          </div>
        )}
        {depositRequired && paymentInNewTab ? (
          <p
            role="status"
            data-testid="r6-pay-new-tab"
            className="rounded-md bg-[#fef3e2] px-4 py-3 text-sm text-night"
          >
            {te('paymentInNewTab')}
          </p>
        ) : depositRequired ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => handlePay('ideal')}
              disabled={payingMethod !== null || !turnstileToken}
              data-testid="r6-pay-ideal"
              className="rounded-md bg-amber px-6 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-[#e8e4dc] disabled:text-[#7a7670]"
            >
              {payingMethod === 'ideal' ? td('processing') : td('pay_ideal')}
            </button>
            <button
              type="button"
              onClick={() => handlePay('creditcard')}
              disabled={payingMethod !== null || !turnstileToken}
              data-testid="r6-pay-card"
              className="rounded-md border border-night/20 px-6 py-2.5 text-sm font-medium text-night disabled:cursor-not-allowed disabled:opacity-50"
            >
              {payingMethod === 'creditcard' ? td('processing') : td('pay_card')}
            </button>
            <p className="text-xs text-night/60">{td('pay_note')}</p>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting || !turnstileToken}
            onMouseEnter={() => setIsHover(true)}
            onMouseLeave={() => setIsHover(false)}
            style={buttonStyle}
          >
            {submitting ? t('confirming') : t('confirm')}
          </button>
        )}
        <p className="text-xs text-night/50">{t('terms_disclaimer')}</p>
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  multiline,
}: {
  label: string;
  value: string;
  multiline?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs uppercase tracking-wider text-night/50">{label}</span>
      <span className={['text-sm text-night', multiline ? 'whitespace-pre-line' : ''].join(' ')}>
        {value}
      </span>
    </div>
  );
}
