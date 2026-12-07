import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';

/**
 * DisconnectedStrip — shown when usePolling's isDisconnected flips true
 * (3 consecutive failures). Sticky at the top of the sheet; retry
 * re-triggers the poll immediately. Redesign: ochre "needs you" card.
 */

type DisconnectedStripProps = {
  onRetry: () => void;
  locale?: 'nl' | 'en';
};

export default function DisconnectedStrip({
  onRetry,
  locale = 'nl',
}: DisconnectedStripProps) {
  return (
    <div className="sticky top-2 z-10 mb-3 flex items-center justify-between gap-3 rounded-row bg-ochre p-2 pl-2">
      <div className="flex items-center gap-3 text-ink">
        <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-[14px] bg-ink text-ochre">
          <Icon name="alert" size={20} />
        </span>
        <span className="text-[15px] font-semibold">
          {locale === 'nl' ? 'Verbinding verbroken' : 'Connection lost'}
        </span>
      </div>
      <button type="button" onClick={onRetry} className={buttonClasses({ variant: 'primary', size: 'sm' })}>
        {locale === 'nl' ? 'Opnieuw proberen' : 'Retry'}
      </button>
    </div>
  );
}
