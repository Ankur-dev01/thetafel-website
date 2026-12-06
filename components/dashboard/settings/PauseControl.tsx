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
    <div className="bg-paper rounded-row p-5">
      {state === 'live' && (
        <>
          <h3
            className="text-[16px] text-ink font-semibold"
          >
            {t('status.live.title')}
          </h3>
          <p
            className="mt-1.5 text-[14px] text-muted leading-relaxed font-normal"
          >
            {t('status.live.body')}
          </p>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="tafel-tap mt-4 inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-transparent text-danger ring-[1.5px] ring-inset ring-danger hover:bg-danger-bg font-semibold"
          >
            {t('status.live.action')}
          </button>
        </>
      )}

      {state === 'paused' && (
        <>
          <h3
            className="text-[16px] text-ink font-semibold"
          >
            {t('status.paused.title', { when: formattedPausedAt })}
          </h3>
          <p
            className="mt-1.5 text-[14px] text-muted leading-relaxed font-normal"
          >
            {t('status.paused.body')}
          </p>
          <button
            type="button"
            onClick={handleResume}
            disabled={pending}
            className="tafel-tap mt-4 inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink font-semibold"
          >
            {pending ? '…' : t('status.paused.action')}
          </button>
        </>
      )}

      {(state === 'billing' || state === 'ended') && (
        <>
          <h3
            className="text-[16px] text-ink font-semibold"
          >
            {t(`status.${state}.title`)}
          </h3>
          <p
            className="mt-1.5 text-[14px] text-muted leading-relaxed font-normal"
          >
            {t(`status.${state}.body`)}
          </p>
          <Link
            href="/dashboard/settings/billing"
            className="tafel-tap inline-block mt-4 inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink font-semibold"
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
