'use client';

import Icon from '@/components/dashboard/kit/Icon';
import Button from '@/components/dashboard/kit/Button';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import {
  Field,
  CheckRow,
  Section,
  inputClasses,
  textareaClasses,
  selectClasses,
  errorClasses,
  hintClasses,
} from '@/components/dashboard/kit/Field';
import Modal from '@/components/dashboard/ui/Modal';
import MenuPhoto from './MenuPhoto';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import VatPicker from './VatPicker';
import TagPicker from './TagPicker';
import VariantEditor from './VariantEditor';
import ItemDeleteConfirm from './ItemDeleteConfirm';
import PhotoUploadDialog from './PhotoUploadDialog';
import PhotoDeleteConfirm from './PhotoDeleteConfirm';
import { useMenuItemActions } from '@/lib/dashboard/actions/menuItemActions';
import {
  validateItemPatch,
  normalizeItemPatch,
  parsePriceInput,
  formatPriceInput,
  MAX_ITEM_NAME_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  type ItemPatch,
  type ValidationError,
} from '@/lib/dashboard/menu/itemValidation';
import { normalizeDietaryTags } from '@/lib/dashboard/menu/normalizeTags';
import { VAT_LOW_BP } from '@/lib/dashboard/menu/vatRates';
import type { MenuItemResult } from '@/lib/dashboard/actions/menuItemActions';
import type { MenuCategory, MenuItemDetail } from '@/lib/dashboard/queries/menu';

type ItemEditDialogProps = {
  open: boolean;
  mode: 'create' | 'edit';
  categories: MenuCategory[];
  /** Create mode: which category the grid is currently showing, pre-selected. */
  defaultCategoryId?: string | null;
  /** Edit mode: the full item, including variants. */
  item?: MenuItemDetail | null;
  onClose: () => void;
  onSubmit: (patch: ItemPatch) => Promise<MenuItemResult>;
  onDelete?: (id: string) => Promise<MenuItemResult>;
  onVariantsChanged: () => void;
  pending: boolean;
};

export default function ItemEditDialog({
  open,
  mode,
  categories,
  defaultCategoryId,
  item,
  onClose,
  onSubmit,
  onDelete,
  onVariantsChanged,
  pending,
}: ItemEditDialogProps) {
  const t = useTranslations('dashboard.menu.item');

  const [categoryId, setCategoryId] = useState('');
  const [nameNl, setNameNl] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [descriptionNl, setDescriptionNl] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [price, setPrice] = useState('');
  const [vatRateBp, setVatRateBp] = useState<number>(VAT_LOW_BP);
  const [tags, setTags] = useState<string[]>([]);
  const [visibleQr, setVisibleQr] = useState(true);
  const [visibleTakeaway, setVisibleTakeaway] = useState(true);
  const [available, setAvailable] = useState(true);
  const [variantsOpen, setVariantsOpen] = useState(false);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [photoUploadOpen, setPhotoUploadOpen] = useState(false);
  const [photoDeleteOpen, setPhotoDeleteOpen] = useState(false);
  const { deletePhoto, pending: photoPending } = useMenuItemActions();

  // Reset on every open so a cancelled edit never leaks into the next one.
  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && item) {
      setCategoryId(item.categoryId ?? '');
      setNameNl(item.nameNl);
      setNameEn(item.nameEn ?? '');
      setDescriptionNl(item.descriptionNl ?? '');
      setDescriptionEn(item.descriptionEn ?? '');
      setPrice(formatPriceInput(item.priceCents));
      setVatRateBp(item.vatRateBp);
      setTags(item.dietaryTags);
      setVisibleQr(item.visibleQr);
      setVisibleTakeaway(item.visibleTakeaway);
      setAvailable(item.available);
    } else {
      setCategoryId(defaultCategoryId ?? categories[0]?.id ?? '');
      setNameNl('');
      setNameEn('');
      setDescriptionNl('');
      setDescriptionEn('');
      setPrice('');
      setVatRateBp(VAT_LOW_BP);
      setTags([]);
      setVisibleQr(true);
      setVisibleTakeaway(true);
      setAvailable(true);
    }
    setVariantsOpen(false);
    setErrors([]);
    setFormError(null);
    setDeleteOpen(false);
  }, [open, mode, item, defaultCategoryId, categories]);

  if (!open) return null;

  function currentPatch(): ItemPatch | null {
    const cents = parsePriceInput(price);
    if (cents === null) return null;
    return normalizeItemPatch({
      category_id: categoryId,
      name_nl: nameNl,
      name_en: nameEn,
      description_nl: descriptionNl,
      description_en: descriptionEn,
      price_cents: cents,
      vat_rate_bp: vatRateBp,
      dietary_tags: normalizeDietaryTags(tags),
      visible_takeaway: visibleTakeaway,
      visible_qr: visibleQr,
      available,
    });
  }

  function errorFor(field: string): string | null {
    const hit = errors.find((e) => e.field === field);
    return hit ? t(`error.${hit.code}`) : null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;

    const patch = currentPatch();
    if (!patch) {
      setErrors([{ field: 'price_cents', code: 'price_not_integer' }]);
      return;
    }

    const clientErrors = validateItemPatch(patch);
    if (clientErrors.length > 0) {
      setErrors(clientErrors);
      setFormError(null);
      return;
    }

    setErrors([]);
    setFormError(null);
    const result = await onSubmit(patch);
    if (result.ok) onClose();
    else if (result.errors && result.errors.length > 0) setErrors(result.errors);
    else setFormError(result.code);
  }

  async function handleDeleteConfirm() {
    if (!item || !onDelete) return;
    const result = await onDelete(item.id);
    if (result.ok) {
      setDeleteOpen(false);
      onClose();
    } else {
      setDeleteOpen(false);
      setFormError(result.code);
    }
  }

  const title = mode === 'create' ? t('create.title') : t('edit.title');

  const footer = (
    <>
      {mode === 'edit' && item && onDelete && (
        <Button
          variant="danger"
          onClick={() => setDeleteOpen(true)}
          disabled={pending}
          data-testid="item-delete-open"
          icon="trash"
        >
          {t('button.delete')}
        </Button>
      )}
      <div className="ml-auto flex gap-2">
        <Button variant="outline" onClick={onClose} disabled={pending}>
          {t('button.cancel')}
        </Button>
        <Button type="submit" variant="accent" disabled={pending} data-testid="item-submit">
          {pending ? '…' : mode === 'create' ? t('button.create') : t('button.save')}
        </Button>
      </div>
    </>
  );

  return (
    <>
      <Modal
        title={title}
        kicker={mode === 'edit' && item ? item.name : undefined}
        onClose={onClose}
        busy={pending}
        tall
        as="form"
        onSubmit={handleSubmit}
        testId="item-edit-dialog"
        footer={footer}
      >
        <div className="flex flex-col gap-7">
          {/* Photo */}
          <div className="flex items-center gap-4 rounded-block bg-paper p-3 pr-4">
            <MenuPhoto
              src={mode === 'edit' ? item?.photoUrl ?? null : null}
              className="h-24 w-24 flex-none rounded-[20px] bg-sheet"
              iconSize={28}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-ink">{t('field.photo.title')}</p>
              {mode === 'edit' && item ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    icon="camera"
                    onClick={() => setPhotoUploadOpen(true)}
                    disabled={pending || photoPending}
                    data-testid="item-photo-replace"
                  >
                    {item.photoUrl ? t('photo.replace') : t('photo.upload.title')}
                  </Button>
                  {item.photoUrl && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setPhotoDeleteOpen(true)}
                      disabled={pending || photoPending}
                      data-testid="item-photo-delete"
                    >
                      {t('photo.delete.action')}
                    </Button>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[13px] leading-snug text-muted" data-testid="item-photo-replace-stub">
                  {t('photo.createMode.hint')}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <Field label={t('field.category')} htmlFor="item-category" error={errorFor('category_id')} className="md:col-span-2">
              <select
                id="item-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={pending}
                className={selectClasses(Boolean(errorFor('category_id')))}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('field.nameNl')} htmlFor="item-name-nl" error={errorFor('name_nl')}>
              <input
                id="item-name-nl"
                type="text"
                value={nameNl}
                onChange={(e) => setNameNl(e.target.value.slice(0, MAX_ITEM_NAME_LENGTH + 1))}
                disabled={pending}
                autoFocus={mode === 'create'}
                className={inputClasses(Boolean(errorFor('name_nl')))}
              />
            </Field>

            <Field label={t('field.nameEn.label')} htmlFor="item-name-en" hint={t('field.nameEn.hint')} error={errorFor('name_en')}>
              <input
                id="item-name-en"
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value.slice(0, MAX_ITEM_NAME_LENGTH + 1))}
                disabled={pending}
                className={inputClasses(Boolean(errorFor('name_en')))}
              />
            </Field>

            <Field label={t('field.price.label')} htmlFor="item-price" error={errorFor('price_cents') ?? errorFor('price_not_integer')}>
              <div className="relative">
                <span className="tf-num pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-muted">€</span>
                <input
                  id="item-price"
                  type="text"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder={t('field.price.placeholder')}
                  disabled={pending}
                  data-testid="item-price"
                  className={inputClasses(Boolean(errorFor('price_cents')), 'tf-num pl-9')}
                />
              </div>
            </Field>

            <div>
              <VatPicker value={vatRateBp} onChange={setVatRateBp} tags={tags} disabled={pending} />
              {errorFor('vat_rate_bp') && <p className={errorClasses}>{errorFor('vat_rate_bp')}</p>}
            </div>

            <Field
              label={t('field.descriptionNl')}
              htmlFor="item-description-nl"
              aside={`${descriptionNl.length}/${MAX_DESCRIPTION_LENGTH}`}
              error={errorFor('description_nl')}
              className="md:col-span-2"
            >
              <textarea
                id="item-description-nl"
                value={descriptionNl}
                onChange={(e) => setDescriptionNl(e.target.value.slice(0, MAX_DESCRIPTION_LENGTH + 1))}
                disabled={pending}
                rows={3}
                className={textareaClasses(Boolean(errorFor('description_nl')))}
              />
            </Field>

            <Field
              label={t('field.descriptionEn')}
              htmlFor="item-description-en"
              aside={`${descriptionEn.length}/${MAX_DESCRIPTION_LENGTH}`}
              error={errorFor('description_en')}
              className="md:col-span-2"
            >
              <textarea
                id="item-description-en"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value.slice(0, MAX_DESCRIPTION_LENGTH + 1))}
                disabled={pending}
                rows={2}
                className={textareaClasses(Boolean(errorFor('description_en')))}
              />
            </Field>
          </div>

          <div>
            <TagPicker value={tags} onChange={setTags} disabled={pending} />
            {errorFor('dietary_tags') && <p className={errorClasses}>{errorFor('dietary_tags')}</p>}
          </div>

          <Section title={t('field.visibility.title')}>
            <div className="grid gap-2 md:grid-cols-2">
              <CheckRow
                checked={visibleQr}
                onChange={setVisibleQr}
                disabled={pending}
                testId="item-visible-qr"
                title={t('field.visibility.qr')}
              />
              <CheckRow
                checked={visibleTakeaway}
                onChange={setVisibleTakeaway}
                disabled={pending}
                testId="item-visible-takeaway"
                title={t('field.visibility.takeaway')}
              />
            </div>
            <p className={hintClasses + ' -mt-2'}>{t('field.visibility.hint')}</p>
            <CheckRow
              checked={available}
              onChange={setAvailable}
              disabled={pending}
              testId="item-available"
              title={t('field.available.label')}
              hint={t('field.available.hint')}
            />
          </Section>

          <section className="flex flex-col gap-3">
            {mode === 'create' ? (
              <>
                <h3 className="tf-display text-[22px] text-ink">{t('variants.section')}</h3>
                <p className="text-[13px] text-muted">{t('variants.saveFirst')}</p>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setVariantsOpen((v) => !v)}
                  aria-expanded={variantsOpen}
                  data-testid="item-variants-toggle"
                  className="tafel-tap flex w-full items-center justify-between gap-3 text-left"
                >
                  <span className="tf-display text-[22px] text-ink">
                    {t('variants.section')}
                    <span className="tf-num ml-2 align-middle text-[14px] font-medium text-muted">{item?.variants.length ?? 0}</span>
                  </span>
                  <span className={iconButtonClasses('paper', 36)} aria-hidden="true">
                    <Icon name={variantsOpen ? 'chevUp' : 'chev'} size={18} />
                  </span>
                </button>
                {variantsOpen && item && (
                  <VariantEditor itemId={item.id} variants={item.variants} onChanged={onVariantsChanged} />
                )}
              </>
            )}
          </section>

          {formError && (
            <p className="rounded-row bg-danger-bg px-4 py-3 text-[14px] font-medium text-danger" data-testid="item-form-error">
              {t(`error.${formError}`)}
            </p>
          )}
        </div>
      </Modal>

      {mode === 'edit' && item && (
        <>
          <PhotoUploadDialog
            open={photoUploadOpen}
            itemId={item.id}
            currentPhotoUrl={item.photoUrl}
            onCancel={() => setPhotoUploadOpen(false)}
            onUploaded={() => {
              setPhotoUploadOpen(false);
              onVariantsChanged();
            }}
          />
          <PhotoDeleteConfirm
            open={photoDeleteOpen}
            itemName={item.name}
            pending={photoPending}
            onCancel={() => setPhotoDeleteOpen(false)}
            onConfirm={async () => {
              const result = await deletePhoto(item.id);
              if (result.ok) {
                setPhotoDeleteOpen(false);
                onVariantsChanged();
              }
            }}
          />
        </>
      )}

      {mode === 'edit' && item && onDelete && (
        <ItemDeleteConfirm
          open={deleteOpen}
          item={{ id: item.id, name: item.name }}
          onCancel={() => setDeleteOpen(false)}
          onConfirm={handleDeleteConfirm}
          pending={pending}
        />
      )}
    </>
  );
}
