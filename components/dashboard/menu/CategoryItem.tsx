'use client';

import { useTranslations } from 'next-intl';
import Icon from '@/components/dashboard/kit/Icon';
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
        'group relative flex h-[52px] items-center gap-1 rounded-full pr-2 transition-colors ' +
        (active ? 'bg-ink text-sheet' : 'bg-transparent text-ink hover:bg-sheet') +
        (dragging ? ' opacity-40' : '') +
        (dragOver ? ' ring-2 ring-tf-orange' : '')
      }
    >
      <span
        className={'flex-none cursor-move py-3 pl-2.5 opacity-0 transition-opacity group-hover:opacity-100 ' + (active ? 'text-sheet/50' : 'text-muted/70')}
        aria-hidden="true"
      >
        <Icon name="drag" size={14} />
      </span>

      <button
        type="button"
        onClick={onClick}
        data-testid={`menu-category-${category.id}`}
        aria-current={active ? 'true' : undefined}
        className="tafel-tap flex h-full min-w-0 flex-1 items-center gap-2 text-left"
      >
        <span className={'min-w-0 flex-1 truncate text-[15px] ' + (active ? 'font-semibold' : 'font-medium')}>{category.name}</span>
        {category.windowStart && category.windowEnd && (
          <span className={'tf-num hidden text-[11px] xl:inline ' + (active ? 'text-sheet/60' : 'text-muted')}>
            {category.windowStart.slice(0, 5)}–{category.windowEnd.slice(0, 5)}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onEdit}
        title={t('edit.title')}
        aria-label={t('edit.title')}
        data-testid={`menu-category-edit-${category.id}`}
        className={
          'tafel-tap inline-flex h-8 w-8 flex-none items-center justify-center rounded-full opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100 ' +
          (active ? 'text-sheet hover:bg-charcoal' : 'text-muted hover:bg-paper hover:text-ink')
        }
      >
        <Icon name="pencil" size={14} aria-hidden="true" />
      </button>
      <span
        className={
          'tf-num inline-flex h-9 min-w-9 flex-none items-center justify-center rounded-full px-2 text-[13px] ' +
          (active ? 'bg-tf-orange text-ink' : 'bg-sheet text-ink group-hover:bg-paper')
        }
        aria-label={`${category.itemCount}`}
      >
        {category.itemCount}
      </span>
    </div>
  );
}
