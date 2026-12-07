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
        'font-medium group flex items-center gap-1 pr-1.5 rounded-full transition-colors ' +
        (active ? 'bg-ink text-sheet' : 'bg-transparent hover:bg-paper') +
        (dragging ? ' opacity-40' : '') +
        (dragOver ? ' ring-2 ring-tf-orange' : '')
      }
    >
      <span className={'pl-3 py-3 cursor-move flex-shrink-0 ' + (active ? 'text-sheet/50' : 'text-muted/70')} aria-hidden="true">
        <Icon name="drag" size={16} />
      </span>

      <button
        type="button"
        onClick={onClick}
        data-testid={`menu-category-${category.id}`}
        className="tafel-tap flex-1 min-w-0 flex items-center gap-2 py-2.5 text-left"
      >
        <span
          className={'flex-1 min-w-0 truncate text-[15px] ' + (active ? 'text-sheet' : 'text-ink')}
        >
          {category.name}
          <span className={'tf-num ml-1.5 text-[13px] ' + (active ? 'text-sheet/60' : 'text-muted')}>({category.itemCount})</span>
        </span>
        <CategoryWindowChip windowStart={category.windowStart} windowEnd={category.windowEnd} />
      </button>

      <button
        type="button"
        onClick={onEdit}
        title={t('edit.title')}
        aria-label={t('edit.title')}
        data-testid={`menu-category-edit-${category.id}`}
        className={'tafel-tap inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full transition-colors ' + (active ? 'text-sheet hover:bg-charcoal' : 'text-muted hover:bg-sheet hover:text-ink')}
      >
        <Icon name="pencil" size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
