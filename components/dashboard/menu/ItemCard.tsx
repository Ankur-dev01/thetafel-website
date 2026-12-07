'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import StatusChip from '@/components/dashboard/ui/StatusChip';
import Icon from '@/components/dashboard/kit/Icon';
import { formatCents } from '@/lib/dashboard/format/money';
import { splitTags } from '@/lib/dashboard/menu/dietaryTags';
import DietaryChip from './DietaryChip';
import AllergenChip from './AllergenChip';
import type { MenuItem } from '@/lib/dashboard/queries/menu';

type ItemCardProps = {
  item: MenuItem;
  onEdit: () => void;
  onToggle86: () => void;
  pending: boolean;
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
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      data-testid={`menu-item-row-${item.id}`}
      className={
        'bg-paper rounded-block p-3 pr-4 flex gap-3 transition-colors ' +
        (item.available ? '' : 'opacity-60 ') +
        (dragging ? 'opacity-40 ' : '') +
        (dragOver ? 'ring-2 ring-tf-orange' : '')
      }
    >
      <span className="flex-shrink-0 cursor-move self-center text-muted/70" aria-hidden="true">
        <Icon name="drag" size={18} />
      </span>

      <Link href={href} className="tafel-tap flex gap-3 min-w-0 flex-1" data-testid={`menu-item-${item.id}`}>
        <div className="h-[76px] w-[76px] rounded-[18px] bg-sheet flex-shrink-0 flex items-center justify-center overflow-hidden">
          {/* Thumb first: a 60-item grid pulls 400px renditions instead of
              1200px ones. Falls back to the full image for rows uploaded
              before D4.4, which have no thumb. */}
          {item.photoThumbUrl ?? item.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.photoThumbUrl ?? item.photoUrl!}
              alt={t('item.placeholderAlt')}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          ) : (
            <Icon name="orders" size={24} className="text-muted/70" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <span className="text-[16px] font-semibold leading-snug text-ink">{item.name}</span>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="tf-num mr-1 text-[15px] text-ink">{formatCents(item.priceCents)}</span>
            {diet.map((tag) => (
              <DietaryChip key={tag} tag={tag} />
            ))}
            {allergens.map((code) => (
              <AllergenChip key={code} code={code} />
            ))}
          </div>

          {item.description && (
            <p className="truncate text-[13px] text-muted">
              {item.description}
            </p>
          )}
        </div>
      </Link>

      <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
        <button
          type="button"
          onClick={onEdit}
          disabled={pending}
          title={t('item.edit.title')}
          aria-label={t('item.edit.title')}
          data-testid={`menu-item-edit-${item.id}`}
          className="tafel-tap inline-flex h-9 w-9 items-center justify-center rounded-full bg-sheet text-ink transition-colors hover:bg-ink hover:text-sheet disabled:opacity-50"
        >
          <Icon name="pencil" size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onToggle86}
          disabled={pending}
          data-testid={`menu-item-toggle86-${item.id}`}
          aria-pressed={!item.available}
          className="tafel-tap disabled:opacity-50"
        >
          {item.available ? (
            <StatusChip tone="neutral" label={t('item.toggle86.markOff')} />
          ) : (
            <StatusChip tone="neutral" icon={<Icon name="eyeOff" size={12} />} label={t('item.unavailableChip')} />
          )}
        </button>
      </div>
    </div>
  );
}
