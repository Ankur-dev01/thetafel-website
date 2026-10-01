'use client';

// components/consumer/booking/DepositReturn.tsx
//
// Return-from-Mollie state machine:
//   checking → (paid) → creating → confirmed page
//            → (failed / cancelled) → "payment failed, try again" — no booking
//            → (still pending after ~90s) → "not confirmed yet" with re-check
//   creating → slot taken → clear message + automatic refund notice
//
// The booking is created here, by the returning browser, never by the webhook.

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { clearDepositStash, readDepositStash } from '@/lib/booking/depositStash';

type Phase =
  | 'checking'
  | 'creating'
  | 'failed'
  | 'timeout'
  | 'slot_taken'
  | 'lost_draft'
  | 'already_booked'
  | 'error';

const POLL_INTERVAL_MS = 2000;
const POLL_BUDGET_MS = 90_000;

export function DepositReturn({ slug, intentId }: { slug: string; intentId: string }) {
  const t = useTranslations('booking.depositReturn');
  const locale = useLocale();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('checking');
  const [refunded, setRefunded] = useState<boolean | null>(null);
  const [attempt, setAttempt] = useState(0);
  const submittedRef = useRef(false);

  const localePath = locale === 'nl' ? '' : `/${locale}`;
  const bookHref = `${localePath}/r/${slug}/book`;

  const submitBooking = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const stash = readDepositStash(intentId);
    if (!stash) {
      setPhase('lost_draft');
      return;
    }
    setPhase('creating');
    const d = stash.draft;
    try {
      const res = await fetch('/api/consumer/bookings/create', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          slug,
          partySize: d.partySize,
          date: d.date,
          slotInstant: d.slotInstant,
          zoneId: d.zoneId,
          selectedSlotZoneIds: d.selectedSlotZoneIds,
          guest: { name: d.guest.name, email: d.guest.email, phone: d.guest.phone, note: d.guest.note },
          allergies: d.guest.allergies,
          occasion: d.guest.occasion,
          requests: d.guest.requests,
          marketingConsent: d.marketingConsent,
          locale: stash.locale === 'en' ? 'en' : 'nl',
          idempotencyKey: stash.bookingIdempotencyKey,
          depositIntentId: intentId,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        clearDepositStash(intentId);
        const ref = encodeURIComponent(json.bookingRef);
        const tok = encodeURIComponent(json.magicLinkToken ?? '');
        const embed = stash.embed ? '&embed=1' : '';
        router.replace(`${localePath}/r/${slug}/book/confirmed?ref=${ref}&t=${tok}${embed}`);
        return;
      }
      clearDepositStash(intentId);
      if (json.error === 'slot_no_longer_available') {
        setRefunded(json.depositRefund === 'refunded');
        setPhase('slot_taken');
        return;
      }
      setPhase('error');
    } catch {
      // Network blip: allow a retry with the same idempotency key.
      submittedRef.current = false;
      setPhase('error');
    }
  }, [intentId, localePath, router, slug]);

  useEffect(() => {
    let cancelled = false;
    const startedAt = Date.now();
    submittedRef.current = false;

    async function poll() {
      while (!cancelled) {
        try {
          const res = await fetch(
            `/api/v1/public/${encodeURIComponent(slug)}/book/deposit-status/${encodeURIComponent(intentId)}`,
            { cache: 'no-store' },
          );
          if (res.ok) {
            const json = await res.json();
            if (json.status === 'paid') {
              if (json.bookingCreated && !readDepositStash(intentId)) {
                if (!cancelled) setPhase('already_booked');
              } else if (!cancelled) {
                await submitBooking();
              }
              return;
            }
            if (json.status === 'failed' || json.status === 'cancelled') {
              clearDepositStash(intentId);
              if (!cancelled) setPhase('failed');
              return;
            }
            if (json.status === 'refunded') {
              clearDepositStash(intentId);
              if (!cancelled) setPhase(json.bookingCreated ? 'already_booked' : 'error');
              return;
            }
          } else if (res.status === 404) {
            if (!cancelled) setPhase('error');
            return;
          }
        } catch {
          // transient — keep polling inside the budget
        }
        if (Date.now() - startedAt > POLL_BUDGET_MS) {
          if (!cancelled) setPhase('timeout');
          return;
        }
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      }
    }

    void poll();
    return () => {
      cancelled = true;
    };
  }, [intentId, slug, submitBooking, attempt]);

  const body = (() => {
    switch (phase) {
      case 'checking':
        return { title: t('checking_title'), text: t('checking_body'), busy: true };
      case 'creating':
        return { title: t('creating_title'), text: t('creating_body'), busy: true };
      case 'failed':
        return { title: t('failed_title'), text: t('failed_body'), cta: t('try_again') };
      case 'timeout':
        return {
          title: t('timeout_title'),
          text: t('timeout_body'),
          recheck: true,
        };
      case 'slot_taken':
        return {
          title: t('slot_taken_title'),
          text: refunded ? t('slot_taken_refunded') : t('slot_taken_refund_pending'),
          cta: t('pick_other_time'),
        };
      case 'lost_draft':
        return { title: t('lost_title'), text: t('lost_body'), cta: t('try_again') };
      case 'already_booked':
        return { title: t('already_title'), text: t('already_body') };
      default:
        return { title: t('error_title'), text: t('error_body'), cta: t('try_again') };
    }
  })();

  return (
    <div
      className="flex flex-col items-center gap-4 py-16 text-center"
      data-testid="deposit-return"
      data-phase={phase}
      role="status"
      aria-live="polite"
    >
      <h1 className="font-display text-2xl text-night">{body.title}</h1>
      <p className="max-w-[440px] text-sm text-night/70">{body.text}</p>
      {body.busy && (
        <div
          aria-hidden="true"
          className="h-6 w-6 animate-spin rounded-full border-2 border-night/20 border-t-amber"
        />
      )}
      {body.recheck && (
        <button
          type="button"
          onClick={() => {
            setPhase('checking');
            setAttempt((n) => n + 1);
          }}
          className="rounded-md bg-amber px-6 py-2.5 text-sm font-medium text-white"
        >
          {t('recheck')}
        </button>
      )}
      {body.cta && (
        <Link
          href={bookHref}
          className="rounded-md bg-amber px-6 py-2.5 text-sm font-medium text-white"
          data-testid="deposit-return-cta"
        >
          {body.cta}
        </Link>
      )}
    </div>
  );
}
