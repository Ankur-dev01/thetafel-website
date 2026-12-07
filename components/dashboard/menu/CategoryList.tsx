'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/dashboard/kit/Icon';
import { useTranslations } from 'next-intl';
import CategoryItem from './CategoryItem';
import type { MenuCategory } from '@/lib/dashboard/queries/menu';

type CategoryListProps = {
  categories: MenuCategory[];
  activeCategoryId: string | null;
  onSelect: (categoryId: string) => void;
  onEdit: (category: MenuCategory) => void;
  onAdd: () => void;
  onReorder: (orderedIds: string[]) => Promise<boolean>;
  pending: boolean;
};

/**
 * Vanilla HTML5 drag-and-drop — no drag library. The list is capped at 50
 * categories server-side, and the interaction is a single-axis list reorder,
 * so react-dnd would be a lot of bundle for very little.
 *
 * Accessibility gap, deliberately deferred: reordering is pointer-only.
 * Keyboard users can still create/edit/delete/select, but not reorder. A
 * future polish pass should add arrow-up/down on a focused row (moving the
 * row and firing the same onReorder).
 */
export default function CategoryList({
  categories,
  activeCategoryId,
  onSelect,
  onEdit,
  onAdd,
  onReorder,
  pending,
}: CategoryListProps) {
  const t = useTranslations('dashboard.menu');

  // Local mirror so the drop lands visually before the server round-trip.
  const [order, setOrder] = useState<MenuCategory[]>(categories);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [reorderError, setReorderError] = useState(false);

  // The drop handler reads the drag source from a ref, not from `draggedId`:
  // state updates are batched, so a dragstart and drop landing in the same
  // batch would leave the handler reading a stale null. `draggedId` still
  // exists, but only to drive the drag styling.
  const draggedIdRef = useRef<string | null>(null);

  // Server payload wins whenever it changes (refresh after any mutation).
  useEffect(() => {
    setOrder(categories);
  }, [categories]);

  function handleDragStart(id: string) {
    draggedIdRef.current = id;
    setDraggedId(id);
  }

  function handleDragEnd() {
    draggedIdRef.current = null;
    setDraggedId(null);
    setDragOverId(null);
  }

  function handleDragOver(e: React.DragEvent, overId: string) {
    e.preventDefault();
    const dragged = draggedIdRef.current;
    if (dragged && overId !== dragged) setDragOverId(overId);
  }

  async function handleDrop(targetId: string) {
    const sourceId = draggedIdRef.current;
    draggedIdRef.current = null;
    setDraggedId(null);
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) return;

    const previous = order;
    const next = [...order];
    const from = next.findIndex((c) => c.id === sourceId);
    const to = next.findIndex((c) => c.id === targetId);
    if (from === -1 || to === -1) return;
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);

    setOrder(next);
    setReorderError(false);

    const ok = await onReorder(next.map((c) => c.id));
    if (!ok) {
      setOrder(previous);
      setReorderError(true);
    }
  }

  return (
    <aside className="flex flex-col gap-1 rounded-[32px] bg-paper p-4">
      <h2 className="tf-display mx-2.5 mb-3 mt-1.5 text-[32px] text-ink">{t('category.list.title')}</h2>

      <div className="flex flex-col gap-1">
        {order.map((category) => (
          <CategoryItem
            key={category.id}
            category={category}
            active={category.id === activeCategoryId}
            onClick={() => onSelect(category.id)}
            onEdit={() => onEdit(category)}
            dragging={draggedId === category.id}
            dragOver={dragOverId === category.id}
            onDragStart={() => handleDragStart(category.id)}
            onDragOver={(e) => handleDragOver(e, category.id)}
            onDragEnd={handleDragEnd}
            onDrop={() => handleDrop(category.id)}
          />
        ))}
      </div>

      {reorderError && (
        <p className="px-2.5 pt-1 text-[12px] text-danger" data-testid="category-reorder-error">
          {t('category.reorder.error.revert')}
        </p>
      )}

      <button
        type="button"
        onClick={onAdd}
        disabled={pending}
        data-testid="menu-category-add"
        className="tafel-tap mt-2.5 inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-sheet text-[15px] font-semibold text-ink transition-colors hover:bg-peach disabled:opacity-50"
      >
        <Icon name="plus" size={18} />
        {t('category.add.label').replace(/^\+\s*/, '')}
      </button>
    </aside>
  );
}
