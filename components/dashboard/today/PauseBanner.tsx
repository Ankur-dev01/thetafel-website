'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import { resumeRestaurant } from '@/lib/dashboard/actions/pauseResume';

type PauseBannerProps = {
  pausedAt: string;
  pauseReason: 'manual' | 'billing_suspended' | 'subscription_cancelled';
  /** Only roles that may resume (owner, manager) get the button. */
  canResume?: boolean;
};

export default function PauseBanner({ pausedAt, pauseReason, canResume = true }: PauseBannerProps) {
  void pausedAt;
  const t = useTranslations('dashboard.pause.banner');
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ns =
    pauseReason === 'manual' ? 'manual' : pauseReason === 'subscription_cancelled' ? 'ended' : 'billing';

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

  return (
    <div className="max-md:sticky max-md:top-0 max-md:z-10 flex flex-wrap items-center gap-4 rounded-block bg-ochre p-4 md:flex-nowrap md:p-5">
      <span className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-ink text-ochre">
        <Icon name="pause" size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[17px] font-semibold leading-snug text-ink">{t(`${ns}.title`)}</div>
        <div className="mt-0.5 text-[14px] text-ink/75">{t(`${ns}.body`)}</div>
        {error && <div className="mt-1 text-[13px] font-medium text-danger">{error}</div>}
      </div>
      {pauseReason === 'manual' ? (
        canResume ? (
          <button
            type="button"
            onClick={handleResume}
            disabled={pending}
            className={buttonClasses({ variant: 'primary', className: 'flex-shrink-0' })}
          >
            <Icon name="play" size={18} />
            {pending ? '…' : t(`${ns}.action`)}
          </button>
        ) : null
      ) : (
        <Link href="/dashboard/settings/billing" className={buttonClasses({ variant: 'primary', className: 'flex-shrink-0' })}>
          {t(`${ns}.action`)}
          <Icon name="arrow" size={18} />
        </Link>
      )}
    </div>
  );
}
