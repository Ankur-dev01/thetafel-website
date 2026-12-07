'use client';

import Icon from '@/components/dashboard/kit/Icon';
import Button from '@/components/dashboard/kit/Button';
import Modal from '@/components/dashboard/ui/Modal';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { withRealImageType } from '@/lib/dashboard/menu/sniffImageType';
import { useMenuItemActions } from '@/lib/dashboard/actions/menuItemActions';

// Mirrors the server's rules for fast feedback only — the route re-validates
// everything, including sniffing the real bytes, so nothing here is trusted.
const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
// What the file picker offers; the real type is checked from the bytes.
const ACCEPT_ATTR = '.jpg,.jpeg,.png,.webp,' + ACCEPTED.join(',');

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
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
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

  if (!open) return null;

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    if (!picked) {
      setLocalError(null);
      setFile(null);
      return;
    }
    acceptFile(picked);
  }

  async function acceptFile(picked: File) {
    setLocalError(null);
    if (picked.size > MAX_SIZE_BYTES) {
      setFile(null);
      setLocalError('too_large');
      return;
    }
    // Trust the bytes, not the file name: a ".png" saved from a website is
    // often really a WebP or JPEG, which is fine — we re-label it.
    const real = await withRealImageType(picked);
    if (!real) {
      setFile(null);
      setLocalError('bad_mime');
      return;
    }
    setFile(real);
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

  // A saved photo whose file is gone (or won't load) shows the empty picker
  // instead of a broken image.
  const savedPhoto = currentPhotoUrl && currentPhotoUrl !== failedSrc ? currentPhotoUrl : null;
  const shownPreview = previewUrl ?? savedPhoto;
  const title = currentPhotoUrl ? t('replace') : t('upload.title');

  return (
    <Modal
      title={title}
      onClose={onCancel}
      busy={pending}
      size="sm"
      layer="top"
      testId="photo-upload-dialog"
      footer={
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={onCancel} disabled={pending}>
            {t('cancel')}
          </Button>
          <Button
            variant="accent"
            icon="upload"
            onClick={handleUpload}
            disabled={pending || !file}
            data-testid="photo-upload-submit"
          >
            {pending ? t('uploading') : t('submit')}
          </Button>
        </div>
      }
    >
      <input
        ref={inputRef}
        id="photo-upload-input"
        type="file"
        accept={ACCEPT_ATTR}
        onChange={handlePick}
        disabled={pending}
        data-testid="photo-upload-file-input"
        className="sr-only"
      />

      {/* The whole preview is the file picker: click or drop a photo on it. */}
      <label
        htmlFor="photo-upload-input"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) acceptFile(dropped);
        }}
        className={[
          'tafel-tap group relative flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-block transition-colors',
          shownPreview ? 'bg-ink' : 'border-[1.5px] border-dashed bg-paper',
          dragOver ? 'border-tf-orange bg-tf-orange-soft' : 'border-ink/20 hover:border-ink/50',
          pending ? 'pointer-events-none opacity-60' : '',
        ].join(' ')}
      >
        {shownPreview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={shownPreview}
              alt=""
              data-testid="photo-upload-preview"
              className="h-full w-full object-cover"
              onError={() => {
                if (shownPreview === currentPhotoUrl) setFailedSrc(currentPhotoUrl);
              }}
            />
            <span className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink/80 px-4 py-2 text-[14px] font-semibold text-sheet backdrop-blur-sm">
              <Icon name="camera" size={16} />
              {file ? file.name.slice(0, 32) : t('choose')}
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-sheet text-ink">
              <Icon name="upload" size={24} />
            </span>
            <span className="mt-3 text-[16px] font-semibold text-ink">{t('choose')}</span>
            <span className="mt-1 text-[13px] text-muted">{t('dropHint')}</span>
          </>
        )}
      </label>

      <p className="mt-3 text-[13px] leading-snug text-muted">{t('hint')}</p>

      {localError && (
        <p className="mt-3 rounded-row bg-danger-bg px-4 py-3 text-[14px] font-medium text-danger" role="alert" data-testid="photo-upload-error">
          {t(`error.${localError}`)}
        </p>
      )}
    </Modal>
  );
}
