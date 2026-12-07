'use client';

import Icon from '@/components/dashboard/kit/Icon';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import StatusChip from '@/components/dashboard/ui/StatusChip';
import { formatCents } from '@/lib/dashboard/format/money';
import { formatDateTimeShort } from '@/lib/dashboard/date/amsterdamDay';
import { splitTags } from '@/lib/dashboard/menu/dietaryTags';
import DietaryChip from './DietaryChip';
import AllergenChip from './AllergenChip';
import CategoryWindowChip from './CategoryWindowChip';
import PhotoUploadDialog from './PhotoUploadDialog';
import PhotoDeleteConfirm from './PhotoDeleteConfirm';
import { useMenuItemActions } from '@/lib/dashboard/actions/menuItemActions';
import type { MenuItemDetail as MenuItemDetailType } from '@/lib/dashboard/queries/menu';

type ItemDetailProps = {
  item: MenuItemDetailType;
  locale: 'nl' | 'en';
  onEdit: () => void;
  onToggle86: () => void;
  pending: boolean;
};

export default function ItemDetail({ item, locale, onEdit, onToggle86, pending }: ItemDetailProps) {
  const t = useTranslations('dashboard.menu');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { deletePhoto, pending: photoPending } = useMenuItemActions();
  const [photoUploadOpen, setPhotoUploadOpen] = useState(false);
  const [photoDeleteOpen, setPhotoDeleteOpen] = useState(false);

  const { allergens, diet } = splitTags(item.dietaryTags);
  const hasWindow = Boolean(item.categoryWindowStart && item.categoryWindowEnd);

  function goToCategory() {
    if (!item.categoryId) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('category', item.categoryId);
    params.delete('item');
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="w-full max-w-[220px] aspect-square rounded-block bg-paper flex items-center justify-center overflow-hidden">
          {item.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.photoUrl} alt={t('item.placeholderAlt')} className="w-full h-full object-cover" />
          ) : (
            <Icon name="orders" size={40} className="text-muted/70" aria-hidden="true" />
          )}
        </div>

        <div className="flex items-start justify-between gap-2">
          <span
            className="text-[30px] md:text-[34px] text-ink tf-display"
          >
            {item.name}
          </span>
          <span
            className="tf-num flex-shrink-0 pt-1 text-[20px] text-ink"
          >
            {formatCents(item.priceCents)}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {diet.map((tag) => (
            <DietaryChip key={tag} tag={tag} />
          ))}
          {allergens.map((code) => (
            <AllergenChip key={code} code={code} />
          ))}
        </div>
      </div>

      {item.description && (
        <div>
          <h3
            className="text-[14px] text-muted mb-1 font-semibold"
          >
            {t('detail.description')}
          </h3>
          <p className="text-[14px] text-ink whitespace-pre-line font-normal">
            {item.description}
          </p>
        </div>
      )}

      {item.categoryName && (
        <button
          type="button"
          onClick={goToCategory}
          className="tafel-tap self-start text-[13px] text-tf-orange-text underline underline-offset-2 font-medium"
        >
          {t('detail.inCategory', { name: item.categoryName })}
        </button>
      )}

      {!item.available && (
        <div className="rounded-row bg-ochre/50 px-4 py-3">
          <StatusChip tone="neutral" label={t('detail.unavailable.title')} />
          <p className="mt-1.5 text-[12px] text-muted">{t('detail.unavailable.body')}</p>
        </div>
      )}

      {hasWindow && (
        <div>
          <h3
            className="text-[14px] text-muted mb-1 font-semibold"
          >
            {t('detail.window.title')}
          </h3>
          <div className="flex items-center gap-2 mb-1.5">
            <CategoryWindowChip windowStart={item.categoryWindowStart} windowEnd={item.categoryWindowEnd} />
          </div>
          {item.categoryWindowStart && item.categoryWindowEnd && (
            <p className="text-[13px] text-muted">
              {t('detail.window.body', { start: item.categoryWindowStart.slice(0, 5), end: item.categoryWindowEnd.slice(0, 5) })}
            </p>
          )}
        </div>
      )}

      {item.variants.length > 0 && (
        <div>
          <h3
            className="text-[14px] text-muted mb-2 font-semibold"
          >
            {t('detail.modifiers')}
          </h3>
          <div className="flex flex-col gap-1.5">
            {item.variants.map((variant) => (
              <div key={variant.id} className="flex items-center justify-between rounded-row bg-paper px-4 py-3 text-[15px] text-ink">
                <span className="font-medium">{variant.name}</span>
                <span className="tf-num">
                  {variant.priceDeltaCents >= 0 ? '+' : ''}
                  {formatCents(variant.priceDeltaCents)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="tf-num text-[12px] text-muted">
        {formatDateTimeShort(item.createdAt, locale)} · {formatDateTimeShort(item.updatedAt, locale)}
      </p>

      <div className="flex flex-wrap gap-2 border-t border-hairline pt-4">
        <button
          type="button"
          onClick={onEdit}
          disabled={pending}
          data-testid="menu-item-detail-edit"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink disabled:opacity-50 font-semibold"
        >
          {t('detail.action.edit.label')}
        </button>
        <button
          type="button"
          onClick={onToggle86}
          disabled={pending}
          data-testid="menu-item-detail-toggle86"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink disabled:opacity-50 font-semibold"
        >
          {item.available ? t('item.toggle86.markOff') : t('item.toggle86.markOn')}
        </button>
        <button
          type="button"
          onClick={() => setPhotoUploadOpen(true)}
          disabled={pending || photoPending}
          data-testid="menu-item-photo-replace"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink disabled:opacity-50 font-semibold"
        >
          {item.photoUrl ? t('item.photo.replace') : t('item.photo.upload.title')}
        </button>
        {item.photoUrl && (
          <button
            type="button"
            onClick={() => setPhotoDeleteOpen(true)}
            disabled={pending || photoPending}
            data-testid="menu-item-photo-delete"
            className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-transparent text-danger ring-[1.5px] ring-inset ring-danger hover:bg-danger-bg disabled:opacity-50 font-semibold"
          >
            {t('item.photo.delete.action')}
          </button>
        )}
      </div>

      <PhotoUploadDialog
        open={photoUploadOpen}
        itemId={item.id}
        currentPhotoUrl={item.photoUrl}
        onCancel={() => setPhotoUploadOpen(false)}
        onUploaded={() => setPhotoUploadOpen(false)}
      />
      <PhotoDeleteConfirm
        open={photoDeleteOpen}
        itemName={item.name}
        pending={photoPending}
        onCancel={() => setPhotoDeleteOpen(false)}
        onConfirm={async () => {
          const result = await deletePhoto(item.id);
          if (result.ok) setPhotoDeleteOpen(false);
        }}
      />
    </div>
  );
}
