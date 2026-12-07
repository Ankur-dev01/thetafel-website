'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { useTranslations, useLocale } from 'next-intl';
import ConfirmDialog from '@/components/dashboard/ui/ConfirmDialog';
import Icon from '@/components/dashboard/kit/Icon';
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

  // Banner: live = ink with a sage check disc and an ochre pause button;
  // paused / billing / ended = ochre (needs attention) with an ink action.
  const dark = state === 'live';
  const title =
    state === 'live'
      ? t('status.live.title')
      : state === 'paused'
        ? t('status.paused.title', { when: formattedPausedAt })
        : t(`status.${state}.title`);
  const body = t(`status.${state}.body`);
  const actionCls =
    'tafel-tap inline-flex h-12 flex-none items-center justify-center gap-2 self-start rounded-full px-6 text-[15px] font-semibold md:self-center ' +
    (dark ? 'bg-ochre text-ink hover:bg-[#ffe680]' : 'bg-ink text-sheet hover:bg-charcoal');

  return (
    <div
      className={`flex flex-col gap-5 rounded-block p-5 md:flex-row md:items-center md:gap-6 md:p-6 ${
        dark ? 'bg-ink text-sheet' : 'bg-ochre text-ink'
      }`}
    >
      <span
        aria-hidden="true"
        className={`hidden h-16 w-16 flex-none items-center justify-center rounded-[20px] md:inline-flex ${
          dark ? 'bg-sage text-sage-ink' : 'bg-ink text-ochre'
        }`}
      >
        <Icon name={state === 'live' ? 'check' : 'pause'} size={28} strokeWidth={2.25} />
      </span>

      <div className="min-w-0 flex-1">
        <h3 className={`tf-display text-[30px] md:text-[36px] ${dark ? 'text-sheet' : 'text-ink'}`}>{title}</h3>
        <p className={`mt-1.5 max-w-[62ch] text-[15px] leading-relaxed ${dark ? 'text-sheet/75' : 'text-ink/75'}`}>
          {body}
        </p>
        {error && <div className="mt-3 text-[13px] font-medium text-danger">{error}</div>}
      </div>

      {state === 'live' && (
        <button type="button" onClick={() => setConfirmOpen(true)} className={actionCls}>
          <Icon name="pause" size={16} strokeWidth={2.25} />
          {t('status.live.action')}
        </button>
      )}

      {state === 'paused' && (
        <button type="button" onClick={handleResume} disabled={pending} className={actionCls}>
          <Icon name="play" size={16} strokeWidth={2.25} />
          {pending ? '…' : t('status.paused.action')}
        </button>
      )}

      {(state === 'billing' || state === 'ended') && (
        <Link href="/dashboard/settings/billing" className={actionCls}>
          {t(`status.${state}.action`)}
        </Link>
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
