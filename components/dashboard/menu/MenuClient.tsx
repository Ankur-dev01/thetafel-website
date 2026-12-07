'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import Icon from '@/components/dashboard/kit/Icon';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import { useRouter, usePathname } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import EmptyState from '@/components/dashboard/ui/EmptyState';
import DetailPanel from '@/components/dashboard/ui/DetailPanel';
import DetailSheet from '@/components/dashboard/ui/DetailSheet';
import Illustration from '@/components/dashboard/kit/Illustration';
import MenuSearch from './MenuSearch';
import CategoryList from './CategoryList';
import CategoryEditDialog from './CategoryEditDialog';
import ItemGrid from './ItemGrid';
import ItemDetail from './ItemDetail';
import ItemEditDialog from './ItemEditDialog';
import { useMenuCategoryActions } from '@/lib/dashboard/actions/menuCategoryActions';
import { useMenuItemActions } from '@/lib/dashboard/actions/menuItemActions';
import type { CategoryPatch } from '@/lib/dashboard/menu/categoryValidation';
import type { MenuCategory, MenuItem, MenuItemDetail as MenuItemDetailType } from '@/lib/dashboard/queries/menu';

type DialogState =
  | { mode: 'closed' }
  | { mode: 'create' }
  | { mode: 'edit'; initial: CategoryPatch & { id: string; itemCount: number } };

type ItemDialogState =
  | { mode: 'closed' }
  | { mode: 'create' }
  | { mode: 'edit'; itemId: string };

type MenuClientProps = {
  categories: MenuCategory[];
  items: MenuItem[];
  unavailableCount: number;
  activeCategoryId: string | null;
  search: string;
  selectedItem: MenuItemDetailType | null;
  locale: 'nl' | 'en';
};

export default function MenuClient({ categories, items, unavailableCount, activeCategoryId, search, selectedItem, locale }: MenuClientProps) {
  const t = useTranslations('dashboard.menu');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const actions = useMenuCategoryActions();
  const itemActions = useMenuItemActions();
  const [dialog, setDialog] = useState<DialogState>({ mode: 'closed' });
  const [itemCreateOpen, setItemCreateOpen] = useState(false);

  // Editing an item is URL-driven (`?item=<id>&edit=1`) rather than local
  // state: the dialog needs the item's variants, which only the server-side
  // detail query loads. Deriving from the URL means the dialog can't open
  // before that data exists, and a refresh mid-edit lands back in the dialog.
  const editingItem = searchParams.get('edit') === '1' ? selectedItem : null;

  function openItemEdit(itemId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('item', itemId);
    params.set('edit', '1');
    router.replace(`${pathname}?${params.toString()}`);
  }

  function closeItemEdit() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('edit');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  async function handleToggle86(item: MenuItem | MenuItemDetailType) {
    await itemActions.toggle86(item.id, !item.available);
  }

  async function handleItemReorder(categoryId: string, orderedIds: string[]): Promise<boolean> {
    const result = await itemActions.reorderItems(categoryId, orderedIds);
    return result.ok;
  }

  function openEdit(category: MenuCategory) {
    setDialog({
      mode: 'edit',
      initial: {
        id: category.id,
        itemCount: category.itemCount,
        name_nl: category.nameNl,
        name_en: category.nameEn,
        window_start: category.windowStart,
        window_end: category.windowEnd,
        visible_takeaway: category.visibleTakeaway,
        visible_qr: category.visibleQr,
      },
    });
  }

  async function handleReorder(orderedIds: string[]): Promise<boolean> {
    const result = await actions.reorderCategories(orderedIds);
    return result.ok;
  }

  function selectCategory(categoryId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('category', categoryId);
    params.delete('item');
    router.replace(`${pathname}?${params.toString()}`);
  }

  function clearSearch() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('q');
    params.delete('item');
    router.replace(`${pathname}?${params.toString()}`);
  }

  function closeDetail() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('item');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  const isSearching = search.trim().length > 0;
  const addItemLabel = t('items.add.label').replace(/^\+\s*/, '');
  const totalItems = categories.reduce((sum, c) => sum + c.itemCount, 0);

  const matchedCategoryIds = useMemo(() => new Set(items.map((i) => i.categoryId).filter((id): id is string => Boolean(id))), [items]);

  const categoryDialog = (
    <CategoryEditDialog
      open={dialog.mode !== 'closed'}
      mode={dialog.mode === 'edit' ? 'edit' : 'create'}
      initial={dialog.mode === 'edit' ? dialog.initial : null}
      onClose={() => setDialog({ mode: 'closed' })}
      onSubmit={(patch) =>
        dialog.mode === 'edit' ? actions.updateCategory(dialog.initial.id, patch) : actions.createCategory(patch)
      }
      onDelete={dialog.mode === 'edit' ? actions.deleteCategory : undefined}
      pending={actions.pending}
    />
  );

  const itemDialog = (
    <ItemEditDialog
      open={itemCreateOpen || editingItem !== null}
      mode={editingItem ? 'edit' : 'create'}
      categories={categories}
      defaultCategoryId={activeCategoryId}
      item={editingItem}
      onClose={() => {
        if (editingItem) closeItemEdit();
        setItemCreateOpen(false);
      }}
      onSubmit={(patch) => (editingItem ? itemActions.updateItem(editingItem.id, patch) : itemActions.createItem(patch))}
      onDelete={editingItem ? itemActions.deleteItem : undefined}
      onVariantsChanged={() => router.refresh()}
      pending={itemActions.pending}
    />
  );

  if (categories.length === 0) {
    return (
      <div className="flex flex-col gap-4 pt-2">
        <MenuSearch initialValue={search} />
        <EmptyState
          illustration={<Illustration name="plate" width={170} />}
          heading={t('empty.categories.title')}
          body={t('empty.categories.body')}
          action={
            <button
              type="button"
              onClick={() => setDialog({ mode: 'create' })}
              disabled={actions.pending}
              data-testid="menu-category-add"
              className={buttonClasses({ variant: 'accent', className: 'disabled:opacity-50' })}
            >
              <Icon name="plus" size={18} />
              {t('category.add.label').replace(/^\+\s*/, '')}
            </button>
          }
        />
        {categoryDialog}
      </div>
    );
  }

  const itemsSection =
    items.length === 0 ? (
      isSearching ? (
        <EmptyState
          heading={t('search.empty', { q: search })}
          action={
            <button
              type="button"
              onClick={clearSearch}
              data-testid="menu-search-clear"
              className={buttonClasses({ variant: 'primary' })}
            >
              {t('search.clear')}
            </button>
          }
        />
      ) : (
        <EmptyState
          heading={t('category.empty')}
          action={
            <button
              type="button"
              onClick={() => setItemCreateOpen(true)}
              disabled={itemActions.pending}
              className={buttonClasses({ variant: 'accent', className: 'disabled:opacity-50' })}
            >
              <Icon name="plus" size={18} />
              {addItemLabel}
            </button>
          }
        />
      )
    ) : (
      <ItemGrid
        items={items}
        categoryId={isSearching ? null : activeCategoryId}
        onEdit={(item) => openItemEdit(item.id)}
        onToggle86={handleToggle86}
        onReorder={handleItemReorder}
        pending={itemActions.pending}
      />
    );

  const activeCategory = categories.find((c) => c.id === activeCategoryId) ?? null;
  const listTitle = isSearching ? t('search.resultsTitle', { q: search }) : activeCategory?.name ?? '';
  const listMeta = isSearching
    ? t('items.count', { count: items.length })
    : activeCategory
      ? `${t('items.count', { count: activeCategory.itemCount })} · ${
          activeCategory.windowStart && activeCategory.windowEnd
            ? t('items.window', { start: activeCategory.windowStart.slice(0, 5), end: activeCategory.windowEnd.slice(0, 5) })
            : t('items.allDay')
        }`
      : '';

  const listHeading = listTitle && (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 className="tf-display text-[36px] text-ink md:text-[44px]">{listTitle}</h2>
      {listMeta && <span className="tf-num text-[13px] text-muted">{listMeta}</span>}
    </div>
  );

  return (
    <div className="flex flex-col gap-5 pt-1">
      {/* Toolbar: search · counts · unavailable · add item */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[240px] flex-[1_1_320px]">
          <MenuSearch initialValue={search} />
        </div>
        <span className="tf-num inline-flex h-14 items-center whitespace-nowrap rounded-full bg-paper px-[18px] text-[13px] text-ink max-sm:h-11 max-sm:px-4">
          {t('subtitle', { items: totalItems, categories: categories.length })}
        </span>
        {unavailableCount > 0 && (
          <span className="tf-num inline-flex h-14 items-center whitespace-nowrap rounded-full bg-ochre px-[18px] text-[13px] text-ink max-sm:h-11 max-sm:px-4" data-testid="menu-unavailable-count">
            {t('stats.unavailable', { count: unavailableCount })}
          </span>
        )}
        <button
          type="button"
          onClick={() => setItemCreateOpen(true)}
          disabled={itemActions.pending}
          data-testid="menu-item-add"
          className={buttonClasses({ variant: 'accent', className: 'h-14 flex-none px-[22px] disabled:opacity-50 max-sm:h-11 max-sm:ml-auto' })}
        >
          <Icon name="plus" size={18} />
          {addItemLabel}
        </button>
      </div>

      {/* Phone: categories as a scrolling strip */}
      <div className="flex flex-col gap-4 md:hidden">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => selectCategory(category.id)}
              data-testid={`menu-category-strip-${category.id}`}
              className={
                'tafel-tap inline-flex h-11 flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-4 pr-1.5 text-[15px] font-medium transition-colors ' +
                (category.id === activeCategoryId
                  ? 'bg-ink text-sheet'
                  : isSearching && matchedCategoryIds.has(category.id)
                    ? 'bg-ochre text-ink'
                    : 'bg-paper text-ink')
              }
            >
              {category.name}
              <span
                className={
                  'tf-num inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 text-[12px] ' +
                  (category.id === activeCategoryId ? 'bg-tf-orange text-ink' : 'bg-sheet text-ink')
                }
              >
                {category.itemCount}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setDialog({ mode: 'create' })}
            disabled={actions.pending}
            className="tafel-tap inline-flex h-11 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-paper px-4 text-[15px] font-semibold text-ink"
          >
            <Icon name="plus" size={16} />
            {t('category.add.label').replace(/^\+\s*/, '')}
          </button>
        </div>
        {listHeading}
        {itemsSection}
      </div>

      {/* Desktop: categories card + item grid */}
      <div className="hidden items-start gap-5 md:flex">
        <div className="w-[280px] flex-none lg:w-[300px]">
          <CategoryList
            categories={categories}
            activeCategoryId={activeCategoryId}
            onSelect={selectCategory}
            onEdit={openEdit}
            onAdd={() => setDialog({ mode: 'create' })}
            onReorder={handleReorder}
            pending={actions.pending}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          {listHeading}
          {itemsSection}
        </div>
      </div>

      {selectedItem && (
        <>
          <div className="hidden md:block">
            <DetailPanel testId="menu-item-detail-desktop" title={selectedItem.name} onClose={closeDetail}>
              <ItemDetail
                item={selectedItem}
                locale={locale}
                onEdit={() => openItemEdit(selectedItem.id)}
                onToggle86={() => handleToggle86(selectedItem)}
                pending={itemActions.pending}
              />
            </DetailPanel>
          </div>
          <div className="md:hidden">
            <DetailSheet testId="menu-item-detail-phone" open onClose={closeDetail} title={selectedItem.name}>
              <ItemDetail
                item={selectedItem}
                locale={locale}
                onEdit={() => openItemEdit(selectedItem.id)}
                onToggle86={() => handleToggle86(selectedItem)}
                pending={itemActions.pending}
              />
            </DetailSheet>
          </div>
        </>
      )}

      {categoryDialog}
      {itemDialog}
    </div>
  );
}
