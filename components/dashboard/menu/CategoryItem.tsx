'use client';

import { useTranslations } from 'next-intl';
import Icon from '@/components/dashboard/kit/Icon';
import CategoryWindowChip from './CategoryWindowChip';
import type { MenuCategory } from '@/lib/dashboard/queries/menu';

type CategoryItemProps = {
  category: MenuCategory;
  active: boolean;
  onClick: () => void;
  onEdit: () => void;
  dragging: boolean;
  dragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onDrop: () => void;
};

export default function CategoryItem({
  category,
  active,
  onClick,
  onEdit,
  dragging,
  dragOver,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
}: CategoryItemProps) {
  const t = useTranslations('dashboard.menu.category');

  // Row is a plain div rather than a button: it hosts a nested edit button,
  // and a button inside a button is invalid HTML. The selectable area is its
  // own button so keyboard users still get real activation semantics.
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
      data-testid={`menu-category-row-${category.id}`}
      className={
        'font-semibold group flex items-center gap-1 pr-1.5 rounded-lg transition-colors border-l-[3px] ' +
        (active ? 'bg-paper border-tf-orange' : 'bg-transparent border-transparent hover:bg-paper/70') +
        (dragging ? ' opacity-40' : '') +
        (dragOver ? ' ring-2 ring-tf-orange' : '')
      }
    >
      <span className="pl-3 py-2.5 cursor-move text-muted/70 flex-shrink-0" aria-hidden="true">
        <Icon name="drag" size={14} />
      </span>

      <button
        type="button"
        onClick={onClick}
        data-testid={`menu-category-${category.id}`}
        className="tafel-tap flex-1 min-w-0 flex items-center gap-2 py-2.5 text-left"
      >
        <span
          className={'flex-1 min-w-0 truncate text-[14px] ' + (active ? 'text-ink' : 'text-muted')}
        >
          {category.name}
          <span className="ml-1.5 text-muted font-normal">({category.itemCount})</span>
        </span>
        <CategoryWindowChip windowStart={category.windowStart} windowEnd={category.windowEnd} />
      </button>

      <button
        type="button"
        onClick={onEdit}
        title={t('edit.title')}
        aria-label={t('edit.title')}
        data-testid={`menu-category-edit-${category.id}`}
        className="tafel-tap p-1.5 rounded text-muted hover:text-ink hover:bg-sheet transition-colors flex-shrink-0"
      >
        <Icon name="pencil" size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
