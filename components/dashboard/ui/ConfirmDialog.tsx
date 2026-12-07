'use client';

import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import Modal from './Modal';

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
  if (!open) return null;

  return (
    <Modal
      title={title}
      onClose={onCancel}
      busy={pending}
      size="sm"
      layer="top"
      role="alertdialog"
      footer={
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            autoFocus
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
      }
    >
      <div className="flex gap-4">
        <span
          aria-hidden="true"
          className={`inline-flex h-11 w-11 flex-none items-center justify-center rounded-full ${destructive ? 'bg-danger-bg text-danger' : 'bg-ochre text-ink'}`}
        >
          <Icon name={destructive ? 'alert' : 'check'} size={20} />
        </span>
        <div className="min-w-0 flex-1 pt-1 text-[15px] leading-relaxed text-muted">{body}</div>
      </div>
    </Modal>
  );
}
