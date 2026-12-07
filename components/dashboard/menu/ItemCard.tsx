'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import Icon from '@/components/dashboard/kit/Icon';
import { formatCents } from '@/lib/dashboard/format/money';
import { splitTags } from '@/lib/dashboard/menu/dietaryTags';
import DietaryChip from './DietaryChip';
import AllergenChip from './AllergenChip';
import MenuPhoto from './MenuPhoto';
import type { MenuItem } from '@/lib/dashboard/queries/menu';

type ItemCardProps = {
  item: MenuItem;
  onEdit: () => void;
  onToggle86: () => void;
  pending: boolean;
  /** Reorder only works inside one category (not in search results). */
  draggable?: boolean;
  dragging: boolean;
  dragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onDrop: () => void;
};

export default function ItemCard({
  item,
  onEdit,
  onToggle86,
  pending,
  draggable = true,
  dragging,
  dragOver,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
}: ItemCardProps) {
  const t = useTranslations('dashboard.menu');
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const params = new URLSearchParams(searchParams.toString());
  params.set('item', item.id);
  const href = `${pathname}?${params.toString()}`;

  const { allergens, diet } = splitTags(item.dietaryTags);

  return (
    <article
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      data-testid={`menu-item-row-${item.id}`}
      data-available={item.available ? 'true' : 'false'}
      className={
        'group relative flex flex-col gap-3 rounded-block bg-paper p-2.5 transition-[box-shadow,opacity] ' +
        (dragging ? 'opacity-40 ' : '') +
        (dragOver ? 'ring-2 ring-tf-orange ' : '') +
        (draggable ? 'cursor-grab active:cursor-grabbing' : '')
      }
    >
      <Link href={href} className="tafel-tap flex flex-col gap-3" data-testid={`menu-item-${item.id}`}>
        <div className="relative">
          {/* Thumb first: a 60-item grid pulls 400px renditions instead of
              1200px ones. Falls back to the full image for rows uploaded
              before D4.4, which have no thumb. */}
          <MenuPhoto
            src={item.photoThumbUrl ?? item.photoUrl}
            alt={item.name}
            lazy
            iconSize={34}
            className={'h-[150px] w-full rounded-[20px] bg-sheet ' + (item.available ? '' : 'opacity-55 grayscale')}
          />
          {!item.available && (
            <span className="tf-num absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-1.5 text-[12px] text-sheet backdrop-blur-sm">
              <Icon name="eyeOff" size={13} />
              {t('item.unavailableChip')}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2 px-2">
          <div className="flex items-start justify-between gap-2.5">
            <h3 className="text-[18px] font-semibold leading-tight text-ink">{item.name}</h3>
            <span className="tf-num flex-none whitespace-nowrap pt-0.5 text-[16px] font-semibold text-ink">{formatCents(item.priceCents)}</span>
          </div>
          {item.description && <p className="line-clamp-2 text-[14px] leading-snug text-muted">{item.description}</p>}
        </div>
      </Link>

      <div className="flex flex-wrap items-center gap-1.5 px-2 pb-1.5">
        {diet.map((tag) => (
          <DietaryChip key={tag} tag={tag} />
        ))}
        {allergens.map((code) => (
          <AllergenChip key={code} code={code} />
        ))}
        <span className="flex-1" />
        <button
          type="button"
          onClick={onToggle86}
          disabled={pending}
          data-testid={`menu-item-toggle86-${item.id}`}
          aria-pressed={!item.available}
          title={item.available ? t('item.toggle86.markOff') : t('item.toggle86.markOn')}
          aria-label={item.available ? t('item.toggle86.markOff') : t('item.toggle86.markOn')}
          className={iconButtonClasses(item.available ? 'sheet' : 'ink', 36, 'h-[38px] w-[38px]')}
        >
          <Icon name={item.available ? 'eye' : 'eyeOff'} size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onEdit}
          disabled={pending}
          title={t('item.edit.title')}
          aria-label={t('item.edit.title')}
          data-testid={`menu-item-edit-${item.id}`}
          className={iconButtonClasses('sheet', 36, 'h-[38px] w-[38px] hover:bg-ink hover:text-sheet')}
        >
          <Icon name="pencil" size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
