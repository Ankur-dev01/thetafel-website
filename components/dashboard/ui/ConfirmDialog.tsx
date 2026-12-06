'use client';

import { useEffect, useRef } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';

/**
 * ConfirmDialog — centered modal with cancel + confirm. `pending` disables
 * both buttons while a mutation is in flight. `destructive` renders the
 * confirm button in the danger tone.
 */

type ConfirmDialogProps = {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  pending?: boolean;
  /** Disables only the confirm button (e.g. a required field is still empty) — cancel stays enabled. */
  confirmDisabled?: boolean;
  /** Drops the confirm button entirely, leaving a dismiss-only dialog for "this can't be done" states. */
  hideConfirm?: boolean;
  /** Label shown on the confirm button while `pending` (default '…'). Money dialogs spell it out. */
  pendingLabel?: string;
};

export default function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  body,
  confirmLabel,
  cancelLabel,
  destructive = false,
  pending = false,
  confirmDisabled = false,
  hideConfirm = false,
  pendingLabel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) cancelRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !pending) onCancel();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, pending, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-ink/55 backdrop-blur-[2px]"
        onClick={pending ? undefined : onCancel}
        aria-hidden="true"
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full max-w-[460px] rounded-sheet bg-sheet p-6 text-ink md:p-7"
      >
        <span
          aria-hidden="true"
          className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full ${destructive ? 'bg-danger-bg text-danger' : 'bg-ochre text-ink'}`}
        >
          <Icon name={destructive ? 'alert' : 'check'} size={22} />
        </span>
        <h2 className="tf-display text-[32px] text-ink md:text-[36px]">
          {title}
        </h2>
        <div
          className="mt-2 text-[15px] leading-relaxed text-muted"
        >
          {body}
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={pending}
            className={buttonClasses({ variant: 'outline' })}
          >
            {cancelLabel}
          </button>
          {!hideConfirm && (
            <button
              type="button"
              onClick={onConfirm}
              disabled={pending || confirmDisabled}
              className={buttonClasses({
                variant: 'accent',
                className: `disabled:opacity-60 ${destructive ? 'bg-danger! text-sheet! hover:bg-danger!' : ''}`,
              })}
            >
              {pending ? (pendingLabel ?? '…') : confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
