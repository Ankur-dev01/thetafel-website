'use client';

import Icon from '@/components/dashboard/kit/Icon';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMenuItemActions } from '@/lib/dashboard/actions/menuItemActions';

// Mirrors the server's rules for fast feedback only — the route re-validates
// everything, including sniffing the real bytes, so nothing here is trusted.
const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

const ERROR_KEYS = new Set([
  'no_file',
  'too_large',
  'bad_mime',
  'mime_mismatch',
  'too_small',
  'bad_aspect_ratio',
  'corrupt',
  'processing_failed',
  'upload_failed',
  'not_found',
  'rate_limited',
  'db_error',
]);

type PhotoUploadDialogProps = {
  open: boolean;
  itemId: string;
  currentPhotoUrl: string | null;
  onCancel: () => void;
  onUploaded: () => void;
};

export default function PhotoUploadDialog({
  open,
  itemId,
  currentPhotoUrl,
  onCancel,
  onUploaded,
}: PhotoUploadDialogProps) {
  const t = useTranslations('dashboard.menu.item.photo');
  const { uploadPhoto, pending } = useMenuItemActions();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Object URLs leak unless explicitly revoked.
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!open) {
      setFile(null);
      setLocalError(null);
      if (inputRef.current) inputRef.current.value = '';
    }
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

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    setLocalError(null);
    const picked = e.target.files?.[0] ?? null;
    if (!picked) {
      setFile(null);
      return;
    }
    if (!ACCEPTED.includes(picked.type)) {
      setFile(null);
      setLocalError('bad_mime');
      return;
    }
    if (picked.size > MAX_SIZE_BYTES) {
      setFile(null);
      setLocalError('too_large');
      return;
    }
    setFile(picked);
  }

  async function handleUpload() {
    if (!file || pending) return;
    setLocalError(null);
    const result = await uploadPhoto(itemId, file);
    if (result.ok) {
      onUploaded();
    } else {
      setLocalError(ERROR_KEYS.has(result.code) ? result.code : 'upload_failed');
    }
  }

  const shownPreview = previewUrl ?? currentPhotoUrl;
  const title = currentPhotoUrl ? t('replace') : t('upload.title');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/55" onClick={pending ? undefined : onCancel} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        data-testid="photo-upload-dialog"
        className="relative bg-sheet text-ink rounded-sheet p-6 md:p-7 w-full max-w-[460px] "
      >
        <h2
          className="text-[30px] md:text-[34px] text-ink tf-display"
        >
          {title}
        </h2>

        <div className="mt-4 w-full aspect-square max-h-[220px] rounded-row overflow-hidden bg-sheet flex items-center justify-center">
          {shownPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shownPreview}
              alt=""
              data-testid="photo-upload-preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <Icon name="orders" size={40} className="text-muted/70" aria-hidden="true" />
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(',')}
          onChange={handlePick}
          disabled={pending}
          data-testid="photo-upload-file-input"
          className="mt-4 block w-full text-[13px] text-muted file:tafel-tap file:mr-3 file:px-3.5 file:py-2 file:rounded-full file:border-0 file:text-[12px] file:uppercase file:tracking-[0.08em] file:bg-sheet file:text-ink font-medium"
        />

        <p className="mt-2 text-[12px] text-muted" style={{ fontFamily: 'var(--font-jost), Jost, sans-serif' }}>
          {t('hint')}
        </p>

        {localError && (
          <p className="mt-2 text-[13px] text-danger" data-testid="photo-upload-error">
            {t(`error.${localError}`)}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink disabled:opacity-50 font-semibold"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={pending || !file}
            data-testid="photo-upload-submit"
            className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink disabled:opacity-50 font-semibold"
          >
            {pending ? t('uploading') : t('submit')}
          </button>
        </div>
      </div>
    </div>
  );
}
