'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { useTranslations, useLocale } from 'next-intl';
import ConfirmDialog from '@/components/dashboard/ui/ConfirmDialog';
import { pauseRestaurant, resumeRestaurant } from '@/lib/dashboard/actions/pauseResume';

type PauseControlProps = {
  initialPausedAt: string | null;
  initialPauseReason: 'manual' | 'billing_suspended' | 'subscription_cancelled' | null;
};

export default function PauseControl({ initialPausedAt, initialPauseReason }: PauseControlProps) {
  const t = useTranslations('dashboard.settings');
  const locale = useLocale();
  const router = useRouter();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state: 'live' | 'paused' | 'billing' | 'ended' =
    initialPausedAt === null
      ? 'live'
      : initialPauseReason === 'subscription_cancelled'
        ? 'ended'
        : initialPauseReason === 'billing_suspended'
          ? 'billing'
        : 'paused';

  const handlePauseConfirm = async () => {
    setPending(true);
    setError(null);
    const result = await pauseRestaurant();
    setPending(false);
    setConfirmOpen(false);
    if (result.ok) {
      router.refresh();
    } else {
      setError(result.error);
    }
  };

  const handleResume = async () => {
    setPending(true);
    setError(null);
    const result = await resumeRestaurant();
    setPending(false);
    if (result.ok) {
      router.refresh();
    } else {
      setError(result.error);
    }
  };

  // Explicit timeZone — server render (host machine tz) and client hydration
  // (browser tz) must agree, or React flags a hydration mismatch. Amsterdam
  // matches every other wall-clock display in the dashboard.
  const formattedPausedAt = initialPausedAt
    ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
        timeZone: 'Europe/Amsterdam',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(initialPausedAt))
    : '';

  return (
    <div className={`rounded-block p-5 md:p-6 ${state === 'live' ? 'bg-sage' : 'bg-ochre'}`}>
      {state === 'live' && (
        <>
          <h3 className="tf-display text-[30px] text-ink md:text-[36px]">
            {t('status.live.title')}
          </h3>
          <p
            className="mt-1.5 text-[15px] leading-relaxed text-ink/75"
          >
            {t('status.live.body')}
          </p>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="tafel-tap mt-4 inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-ink text-sheet font-semibold"
          >
            {t('status.live.action')}
          </button>
        </>
      )}

      {state === 'paused' && (
        <>
          <h3 className="tf-display text-[30px] text-ink md:text-[36px]">
            {t('status.paused.title', { when: formattedPausedAt })}
          </h3>
          <p
            className="mt-1.5 text-[15px] leading-relaxed text-ink/75"
          >
            {t('status.paused.body')}
          </p>
          <button
            type="button"
            onClick={handleResume}
            disabled={pending}
            className="tafel-tap mt-4 inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-ink text-sheet font-semibold"
          >
            {pending ? '…' : t('status.paused.action')}
          </button>
        </>
      )}

      {(state === 'billing' || state === 'ended') && (
        <>
          <h3 className="tf-display text-[30px] text-ink md:text-[36px]">
            {t(`status.${state}.title`)}
          </h3>
          <p
            className="mt-1.5 text-[15px] leading-relaxed text-ink/75"
          >
            {t(`status.${state}.body`)}
          </p>
          <Link
            href="/dashboard/settings/billing"
            className="tafel-tap inline-block mt-4 inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-ink text-sheet font-semibold"
          >
            {t(`status.${state}.action`)}
          </Link>
        </>
      )}

      {error && (
        <div
          className="mt-3 text-[12px] text-danger font-medium"
        >
          {error}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handlePauseConfirm}
        title={t('confirmPause.title')}
        body={t('confirmPause.body')}
        confirmLabel={t('confirmPause.confirm')}
        cancelLabel={t('confirmPause.cancel')}
        destructive
        pending={pending}
      />
    </div>
  );
}
