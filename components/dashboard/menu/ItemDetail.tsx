'use client';

import Icon from '@/components/dashboard/kit/Icon';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import Button from '@/components/dashboard/kit/Button';
import Pill from '@/components/dashboard/kit/Pill';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import MenuPhoto from './MenuPhoto';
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
    <div className="flex flex-col gap-6">
      <div className="relative">
        <MenuPhoto
          src={item.photoUrl}
          alt={item.name}
          className="aspect-[4/3] w-full rounded-block bg-paper"
          iconSize={44}
          testId="menu-item-detail-photo"
        />
        <button
          type="button"
          onClick={() => setPhotoUploadOpen(true)}
          disabled={pending || photoPending}
          data-testid="menu-item-photo-replace"
          className="tafel-tap absolute bottom-3 left-3 inline-flex h-10 items-center gap-2 rounded-full bg-ink/85 px-4 text-[14px] font-semibold text-sheet backdrop-blur-sm transition-colors hover:bg-ink disabled:opacity-50"
        >
          <Icon name="camera" size={16} />
          {item.photoUrl ? t('item.photo.replace') : t('item.photo.upload.title')}
        </button>
        {item.photoUrl && (
          <button
            type="button"
            onClick={() => setPhotoDeleteOpen(true)}
            disabled={pending || photoPending}
            data-testid="menu-item-photo-delete"
            aria-label={t('item.photo.delete.action')}
            title={t('item.photo.delete.action')}
            className={iconButtonClasses('paper', 40, 'absolute bottom-3 right-3 text-danger hover:bg-danger-bg')}
          >
            <Icon name="trash" size={18} />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="tf-num mr-1 text-[26px] leading-none text-ink">{formatCents(item.priceCents)}</span>
        {!item.available && <Pill tone="attention" icon="eyeOff">{t('item.unavailableChip')}</Pill>}
        {diet.map((tag) => (
          <DietaryChip key={tag} tag={tag} onSheet />
        ))}
        {allergens.map((code) => (
          <AllergenChip key={code} code={code} onSheet />
        ))}
      </div>

      {item.categoryName && (
        <button
          type="button"
          onClick={goToCategory}
          className="tafel-tap -mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-paper px-3.5 py-2 text-[13px] font-semibold text-ink ring-1 ring-inset ring-hairline hover:ring-ink/40"
        >
          <Icon name="menu" size={15} />
          {t('detail.inCategory', { name: item.categoryName })}
        </button>
      )}

      {item.description && (
        <div>
          <h3 className="mb-1.5 text-[13px] font-semibold text-muted">{t('detail.description')}</h3>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink">{item.description}</p>
        </div>
      )}

      {!item.available && (
        <div className="rounded-row bg-ochre px-4 py-3.5">
          <p className="text-[15px] font-semibold text-ink">{t('detail.unavailable.title')}</p>
          <p className="mt-0.5 text-[13px] leading-snug text-ink/75">{t('detail.unavailable.body')}</p>
        </div>
      )}

      {hasWindow && item.categoryWindowStart && item.categoryWindowEnd && (
        <div className="rounded-row bg-paper px-4 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[15px] font-semibold text-ink">{t('detail.window.title')}</p>
            <CategoryWindowChip windowStart={item.categoryWindowStart} windowEnd={item.categoryWindowEnd} />
          </div>
          <p className="mt-0.5 text-[13px] text-muted">
            {t('detail.window.body', { start: item.categoryWindowStart.slice(0, 5), end: item.categoryWindowEnd.slice(0, 5) })}
          </p>
        </div>
      )}

      {item.variants.length > 0 && (
        <div>
          <h3 className="mb-2 text-[13px] font-semibold text-muted">{t('detail.modifiers')}</h3>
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

      <p className="text-[12px] text-muted">
        {t('detail.meta', {
          created: formatDateTimeShort(item.createdAt, locale),
          updated: formatDateTimeShort(item.updatedAt, locale),
        })}
      </p>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon="pencil" onClick={onEdit} disabled={pending} data-testid="menu-item-detail-edit">
          {t('detail.action.edit.label')}
        </Button>
        <Button
          variant="outline"
          icon={item.available ? 'eyeOff' : 'eye'}
          onClick={onToggle86}
          disabled={pending}
          data-testid="menu-item-detail-toggle86"
        >
          {item.available ? t('item.toggle86.markOff') : t('item.toggle86.markOn')}
        </Button>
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
