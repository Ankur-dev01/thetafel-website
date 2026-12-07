'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import CategoryDeleteConfirm from './CategoryDeleteConfirm';
import Button from '@/components/dashboard/kit/Button';
import { Field, CheckRow, Section, inputClasses, errorClasses, hintClasses } from '@/components/dashboard/kit/Field';
import Modal from '@/components/dashboard/ui/Modal';
import {
  normalizeCategoryPatch,
  validateCategoryPatch,
  MAX_NAME_LENGTH,
  type CategoryPatch,
  type ValidationError,
} from '@/lib/dashboard/menu/categoryValidation';
import type { MenuCategoryResult } from '@/lib/dashboard/actions/menuCategoryActions';

type CategoryEditDialogProps = {
  open: boolean;
  mode: 'create' | 'edit';
  /** Edit mode only — the row being edited, plus its item count for the delete guard. */
  initial?: (CategoryPatch & { id: string; itemCount: number }) | null;
  onClose: () => void;
  onSubmit: (patch: CategoryPatch) => Promise<MenuCategoryResult>;
  onDelete?: (id: string) => Promise<MenuCategoryResult>;
  pending: boolean;
};

const EMPTY_PATCH: CategoryPatch = {
  name_nl: '',
  name_en: null,
  window_start: null,
  window_end: null,
  visible_takeaway: true,
  visible_qr: true,
};

/** `time` columns arrive as 'HH:MM:SS'; the <input type="time"> and the API both speak 'HH:MM'. */
function toInputTime(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : '';
}

export default function CategoryEditDialog({
  open,
  mode,
  initial,
  onClose,
  onSubmit,
  onDelete,
  pending,
}: CategoryEditDialogProps) {
  const t = useTranslations('dashboard.menu.category');

  const [nameNl, setNameNl] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [windowOpen, setWindowOpen] = useState(false);
  const [windowStart, setWindowStart] = useState('');
  const [windowEnd, setWindowEnd] = useState('');
  const [visibleQr, setVisibleQr] = useState(true);
  const [visibleTakeaway, setVisibleTakeaway] = useState(true);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Reset every field whenever the dialog (re)opens, so a cancelled edit never
  // leaks into the next one.
  useEffect(() => {
    if (!open) return;
    const base = mode === 'edit' && initial ? initial : EMPTY_PATCH;
    setNameNl(base.name_nl);
    setNameEn(base.name_en ?? '');
    const start = toInputTime(base.window_start);
    const end = toInputTime(base.window_end);
    setWindowStart(start);
    setWindowEnd(end);
    setWindowOpen(Boolean(start || end));
    setVisibleQr(base.visible_qr);
    setVisibleTakeaway(base.visible_takeaway);
    setErrors([]);
    setFormError(null);
    setDeleteOpen(false);
  }, [open, mode, initial]);

  if (!open) return null;

  function currentPatch(): CategoryPatch {
    return normalizeCategoryPatch({
      name_nl: nameNl,
      name_en: nameEn,
      // A collapsed window section means "no window", whatever is still typed in the inputs.
      window_start: windowOpen ? windowStart : null,
      window_end: windowOpen ? windowEnd : null,
      visible_takeaway: visibleTakeaway,
      visible_qr: visibleQr,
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
    const clientErrors = validateCategoryPatch(patch);
    if (clientErrors.length > 0) {
      setErrors(clientErrors);
      setFormError(null);
      return;
    }

    setErrors([]);
    setFormError(null);
    const result = await onSubmit(patch);
    if (result.ok) {
      onClose();
    } else if (result.errors && result.errors.length > 0) {
      setErrors(result.errors);
    } else {
      setFormError(result.code);
    }
  }

  async function handleDeleteConfirm() {
    if (!initial || !onDelete) return;
    const result = await onDelete(initial.id);
    if (result.ok) {
      setDeleteOpen(false);
      onClose();
    } else {
      setDeleteOpen(false);
      setFormError(result.code);
    }
  }

  const title = mode === 'create' ? t('create.title') : t('edit.title');

  return (
    <>
      <Modal
        title={title}
        onClose={onClose}
        busy={pending}
        size="sm"
        as="form"
        onSubmit={handleSubmit}
        testId="category-edit-dialog"
        footer={
          <>
            {mode === 'edit' && initial && onDelete && (
              <Button variant="danger" icon="trash" onClick={() => setDeleteOpen(true)} disabled={pending} data-testid="category-delete-open">
                {t('button.delete')}
              </Button>
            )}
            <div className="ml-auto flex gap-2">
              <Button variant="outline" onClick={onClose} disabled={pending}>
                {t('button.cancel')}
              </Button>
              <Button type="submit" variant="accent" disabled={pending} data-testid="category-submit">
                {pending ? '…' : mode === 'create' ? t('button.create') : t('button.save')}
              </Button>
            </div>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          <Field label={t('field.nameNl.label')} htmlFor="category-name-nl" error={errorFor('name_nl')}>
            <input
              id="category-name-nl"
              type="text"
              value={nameNl}
              onChange={(e) => setNameNl(e.target.value.slice(0, MAX_NAME_LENGTH + 1))}
              placeholder={t('field.nameNl.placeholder')}
              disabled={pending}
              autoFocus
              className={inputClasses(Boolean(errorFor('name_nl')))}
            />
          </Field>

          <Field label={t('field.nameEn.label')} htmlFor="category-name-en" hint={t('field.nameEn.hint')} error={errorFor('name_en')}>
            <input
              id="category-name-en"
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value.slice(0, MAX_NAME_LENGTH + 1))}
              placeholder={t('field.nameEn.placeholder')}
              disabled={pending}
              className={inputClasses(Boolean(errorFor('name_en')))}
            />
          </Field>

          <div className="flex flex-col gap-3">
            <CheckRow
              checked={windowOpen}
              onChange={setWindowOpen}
              disabled={pending}
              testId="category-window-toggle"
              title={t('field.window.toggle')}
              hint={t('field.window.hint')}
            />
            {windowOpen && (
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('field.window.start')} htmlFor="category-window-start">
                  <input
                    id="category-window-start"
                    type="time"
                    value={windowStart}
                    onChange={(e) => setWindowStart(e.target.value)}
                    disabled={pending}
                    className={inputClasses(Boolean(errorFor('window')), 'tf-num')}
                  />
                </Field>
                <Field label={t('field.window.end')} htmlFor="category-window-end">
                  <input
                    id="category-window-end"
                    type="time"
                    value={windowEnd}
                    onChange={(e) => setWindowEnd(e.target.value)}
                    disabled={pending}
                    className={inputClasses(Boolean(errorFor('window')), 'tf-num')}
                  />
                </Field>
              </div>
            )}
            {errorFor('window') && <p className={errorClasses}>{errorFor('window')}</p>}
          </div>

          <Section title={t('field.visibility.title')}>
            <div className="flex flex-col gap-2">
              <CheckRow
                checked={visibleQr}
                onChange={setVisibleQr}
                disabled={pending}
                testId="category-visible-qr"
                title={t('field.visibility.qr')}
              />
              <CheckRow
                checked={visibleTakeaway}
                onChange={setVisibleTakeaway}
                disabled={pending}
                testId="category-visible-takeaway"
                title={t('field.visibility.takeaway')}
              />
            </div>
            <p className={hintClasses + ' -mt-2'}>{t('field.visibility.hint')}</p>
          </Section>

          {formError && (
            <p className="rounded-row bg-danger-bg px-4 py-3 text-[14px] font-medium text-danger" data-testid="category-form-error">
              {t(`error.${formError}`)}
            </p>
          )}
        </div>
      </Modal>

      {mode === 'edit' && initial && onDelete && (
        <CategoryDeleteConfirm
          open={deleteOpen}
          category={{ id: initial.id, name_nl: initial.name_nl }}
          itemCount={initial.itemCount}
          onCancel={() => setDeleteOpen(false)}
          onConfirm={handleDeleteConfirm}
          pending={pending}
        />
      )}
    </>
  );
}
