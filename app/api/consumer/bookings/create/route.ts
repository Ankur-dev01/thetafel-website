// app/api/consumer/bookings/create/route.ts
//
// POST /api/consumer/bookings/create
//
// Order: rate limit → parse → Zod → Turnstile → config (doorman) → createBooking → dispatcher → audit → response

import { after, NextResponse, type NextRequest } from 'next/server';
import { createBookingInputSchema } from '@/lib/booking/createBookingSchema';
import { createBooking } from '@/lib/booking/createBooking';
import { loadBookingConfig } from '@/lib/booking/config';
import { checkConsumerRateLimit, checkEmailPhoneRateLimit, getCallerIp, redactIp } from '@/lib/consumer/rateLimit';
import { verifyTurnstileToken } from '@/lib/consumer/turnstile';
import { assertConsumerWriteAllowed, rejectionPayload } from '@/lib/consumer/guards';
import { auditLog } from '@/lib/consumer/audit';
import { sendBookingConfirmationNotification } from '@/lib/consumer/notifications/dispatcher';
import { sendRestaurantNewBookingEmail } from '@/lib/notifications/restaurant/dispatchNewBooking';
import { pushNewBooking } from '@/lib/push/server';
import { refundPaidIntent } from '@/lib/payments/refundIntent';
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const ip = getCallerIp(req);

  // 1. Rate limit.
  const rl = await checkConsumerRateLimit('booking_submit', ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } },
    );
  }

  // 2. Parse + Zod validate.
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 });
  }

  const parsed = createBookingInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'invalid_body', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const input = parsed.data;

  // 3. Turnstile verify.
  //    A booking that carries a depositIntentId may omit the token: the guest
  //    already passed Turnstile at start-deposit and paid real money, and the
  //    intent itself is re-validated inside createBooking. (The return-from-
  //    Mollie page has no live widget session.)
  if (input.turnstileToken || !input.depositIntentId) {
    const tv = await verifyTurnstileToken(input.turnstileToken, ip);
    if (!tv.ok) {
      return NextResponse.json({ ok: false, error: 'turnstile_failed' }, { status: 403 });
    }
  }

  // 4. Load config — serves as doorman (checks live + reservations enabled).
  const cfgResult = await loadBookingConfig(input.slug);
  if (!cfgResult.ok) {
    return NextResponse.json({ ok: false, error: cfgResult.error }, { status: 200 });
  }
  const config = cfgResult.config;

  // 4b. Named mutation doorman — same fields loadBookingConfig already
  //     checked above, kept in lockstep so this endpoint follows the same
  //     doorman convention as every other consumer write route.
  const doorman = await assertConsumerWriteAllowed(config.restaurantId, 'booking.create');
  if (!doorman.ok) {
    return NextResponse.json(rejectionPayload(doorman), { status: doorman.httpStatus });
  }

  // 4c. Per-(email, phone) rate limit — catches a single guest identity
  //     spamming bookings across rotating IPs.
  //     Skipped for deposit-backed submits: start-deposit already counted this
  //     identity, and counting again would lock out a guest who retries a
  //     failed payment.
  const emailPhoneRl = input.depositIntentId
    ? { allowed: true as const, retryAfterSeconds: 0 }
    : await checkEmailPhoneRateLimit(input.guest.email, input.guest.phone, 'booking');
  if (!emailPhoneRl.allowed) {
    await auditLog({
      restaurantId: config.restaurantId,
      eventType: 'rate_limit.email_phone_exceeded',
      eventData: { scope: 'booking', retryAfterSeconds: emailPhoneRl.retryAfterSeconds },
      actorType: 'guest',
      ipAddress: ip,
    }).catch(() => {});
    return NextResponse.json(
      { ok: false, error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(emailPhoneRl.retryAfterSeconds ?? 3600) } },
    );
  }

  // 5. Create booking.
  const result = await createBooking(input, config);
  if (!result.ok) {
    await auditLog({
      restaurantId: config.restaurantId,
      eventType: 'booking.create.failed',
      eventData: { slug: input.slug, error: result.error, ip_masked: redactIp(ip) },
      actorType: 'guest',
      ipAddress: ip,
    }).catch(() => {});

    // Map error codes to appropriate HTTP status codes so the client can
    // distinguish "try a different slot" (409) from "try again in a moment" (409 with retry)
    // from "our fault" (200 with error body preserved for consumer surfaces).
    const status =
      result.error === 'slot_no_longer_available' ||
      result.error === 'slot_temporarily_busy' ||
      result.error === 'deposit_required' ||
      result.error === 'deposit_invalid'
        ? 409
        : 200;

    // The guest paid but the slot is gone: give the money back automatically
    // (same refund machinery as the dashboard). Whatever happens is audited;
    // the orphan-deposit cron is the safety net if this refund fails.
    let depositRefund: 'refunded' | 'refund_failed' | null = null;
    if (result.depositRefundable) {
      const admin = await createSupabaseServerClientAdmin();
      const refund = await refundPaidIntent(admin, {
        intentId: result.depositRefundable,
        restaurantId: config.restaurantId,
        description: `Deposit refund — slot no longer available`,
      });
      depositRefund = refund.ok ? 'refunded' : 'refund_failed';
      await auditLog({
        restaurantId: config.restaurantId,
        eventType: refund.ok ? 'deposit.refunded_slot_taken' : 'deposit.refund_failed',
        eventData: {
          reason: 'slot_no_longer_available',
          refundId: refund.ok ? refund.refundId : (refund.refundId ?? null),
          failure: refund.ok ? null : refund.reason,
          message: refund.ok ? null : (refund.message ?? null),
        },
        actorType: 'system',
        paymentIntentId: result.depositRefundable,
      }).catch(() => {});
    }

    return NextResponse.json(
      { ok: false, error: result.error, errorDetail: result.errorDetail, depositRefund },
      { status },
    );
  }

  // 6. Dispatch notifications AFTER the response is sent. `after()` guarantees
  //    Vercel keeps this invocation alive until the promise settles, unlike a
  //    bare `.catch()` chain which gets torn down on cold-start invocations
  //    once the response is written (root cause of TFL-0YX13N's silent drop,
  //    Sep 1 2026 — no email.sent, no notification.dispatched, no trail).
  if (!result.idempotentReplay) {
    const restaurantName =
      config.displayName ?? config.legalName ?? config.slug;
    const bookingLocale = input.locale as 'nl' | 'en';
    const rawTemplate =
      bookingLocale === 'en' ? cfgResult.confirmationTemplateEn : cfgResult.confirmationTemplateNl;
    const customMessageTemplate = rawTemplate?.trim() ? rawTemplate : null;
    after(async () => {
      try {
        await sendBookingConfirmationNotification({
          locale: bookingLocale,
          guestFullName: input.guest.name.trim(),
          guestEmail: input.guest.email.trim(),
          guestPhone: input.guest.phone.trim() || null,
          restaurantId: config.restaurantId,
          restaurantName,
          restaurantSlug: config.slug,
          restaurantPhone: config.contactPhone ?? null,
          restaurantAddress: config.addressBlock ?? null,
          restaurantAddressLine: config.addressLine ?? null,
          customMessageTemplate,
          restaurantContactEmail: cfgResult.contactEmail ?? null,
          bookingId: result.bookingId,
          bookingRef: result.bookingRef,
          slotTime: input.slotInstant,
          partySize: input.partySize,
          durationMinutes: result.occupancyMinutes,
          depositAmountCents: result.depositAmountCents,
          depositCurrency: result.depositCurrency,
          magicLinkToken: result.magicLinkPlaintext,
          restaurantNotifyBookingConfirmed: config.notifyBookingConfirmed,
        });
      } catch (e) {
        console.error('[booking/create] dispatcher error', { err: String(e) });
      }
    });

    // LAUNCH-2: push to staff phones. pushNewBooking never throws and carries no guest name.
    after(() =>
      pushNewBooking({
        restaurantId: config.restaurantId,
        bookingId: result.bookingId,
        slotIso: new Date(input.slotInstant).toISOString(),
        partySize: input.partySize,
      }),
    );

    // Restaurant-facing "new booking" email — separate after() so a
    // failure here never skips the guest confirmation above, or vice
    // versa (D5.6b).
    after(async () => {
      try {
        await sendRestaurantNewBookingEmail({
          restaurantId: config.restaurantId,
          bookingId: result.bookingId,
          bookingRef: result.bookingRef,
          guestFullName: input.guest.name.trim(),
          guestEmail: input.guest.email.trim(),
          guestPhone: input.guest.phone.trim() || null,
          slotTime: input.slotInstant,
          partySize: input.partySize,
          allergies: input.allergies,
          occasion: input.occasion,
          requests: input.requests,
          guestNote: input.guest.note,
        });
      } catch (e) {
        console.error('[booking/create] restaurant notify dispatcher error', { err: String(e) });
      }
    });
  }

  // 7. Audit success.
  auditLog({
    restaurantId: config.restaurantId,
    eventType: result.idempotentReplay ? 'booking.create.replay' : 'booking.create.succeeded',
    eventData: {
      slug: input.slug,
      booking_ref: result.bookingRef,
      booking_id: result.bookingId,
      deposit_intent_id: input.depositIntentId ?? null,
    },
    actorType: 'guest',
    bookingId: result.bookingId,
    ipAddress: ip,
  }).catch(() => {});

  return NextResponse.json(
    {
      ok: true,
      bookingRef: result.bookingRef,
      magicLinkToken: result.magicLinkPlaintext,
    },
    { status: 200 },
  );
}
