'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Icon from '@/components/dashboard/kit/Icon';
import Button from '@/components/dashboard/kit/Button';
import { iconButtonClasses } from '@/components/dashboard/kit/IconButton';
import { inputClasses } from '@/components/dashboard/kit/Field';
import { useMenuVariantActions } from '@/lib/dashboard/actions/menuVariantActions';
import {
  parseDeltaInput,
  formatDelta,
  MAX_VARIANT_NAME_LENGTH,
  type ValidationError,
} from '@/lib/dashboard/menu/variantValidation';
import type { MenuItemVariant } from '@/lib/dashboard/queries/menu';

type VariantEditorProps = {
  itemId: string;
  variants: MenuItemVariant[];
  /** Parent re-renders from the server payload after each write. */
  onChanged: () => void;
};

export default function VariantEditor({ itemId, variants, onChanged }: VariantEditorProps) {
  const t = useTranslations('dashboard.menu.item.variants');
  const tError = useTranslations('dashboard.menu.variant.error');
  const actions = useMenuVariantActions();

  const [newName, setNewName] = useState('');
  const [newDelta, setNewDelta] = useState('');
  const [addErrors, setAddErrors] = useState<ValidationError[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDelta, setEditDelta] = useState('');
  const [editErrors, setEditErrors] = useState<ValidationError[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function errorLabel(errors: ValidationError[], field: string): string | null {
    const hit = errors.find((e) => e.field === field);
    return hit ? tError(hit.code) : null;
  }

  async function handleAdd() {
    const cents = parseDeltaInput(newDelta || '0');
    if (cents === null) {
      setAddErrors([{ field: 'price_delta_cents', code: 'price_delta_not_integer' }]);
      return;
    }
    const result = await actions.createVariant(itemId, { name_nl: newName, price_delta_cents: cents });
    if (result.ok) {
      setNewName('');
      setNewDelta('');
      setAddErrors([]);
      onChanged();
    } else {
      setAddErrors(result.errors ?? [{ field: 'name_nl', code: 'variant_name_required' }]);
    }
  }

  function startEdit(variant: MenuItemVariant) {
    setEditingId(variant.id);
    setEditName(variant.name);
    setEditDelta((variant.priceDeltaCents / 100).toFixed(2));
    setEditErrors([]);
  }

  async function handleSaveEdit(variantId: string) {
    const cents = parseDeltaInput(editDelta || '0');
    if (cents === null) {
      setEditErrors([{ field: 'price_delta_cents', code: 'price_delta_not_integer' }]);
      return;
    }
    const result = await actions.updateVariant(itemId, variantId, { name_nl: editName, price_delta_cents: cents });
    if (result.ok) {
      setEditingId(null);
      setEditErrors([]);
      onChanged();
    } else {
      setEditErrors(result.errors ?? [{ field: 'name_nl', code: 'variant_name_required' }]);
    }
  }

  async function handleDelete(variantId: string) {
    const result = await actions.deleteVariant(itemId, variantId);
    if (result.ok) {
      setConfirmDeleteId(null);
      onChanged();
    }
  }

  const field = (extra = '') => inputClasses(false, `h-11 ${extra}`);

  return (
    <div className="flex flex-col gap-2" data-testid="variant-editor">
      {variants.length === 0 && <p className="text-[13px] text-muted">{t('empty')}</p>}

      {variants.map((variant) => (
        <div
          key={variant.id}
          className="flex flex-wrap items-center gap-2 rounded-row bg-paper p-2 pl-4"
          data-testid={`variant-row-${variant.id}`}
        >
          {editingId === variant.id ? (
            <>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value.slice(0, MAX_VARIANT_NAME_LENGTH + 1))}
                disabled={actions.pending}
                aria-label={t('name.placeholder')}
                className={field('min-w-[140px] flex-1')}
              />
              <input
                value={editDelta}
                onChange={(e) => setEditDelta(e.target.value)}
                disabled={actions.pending}
                aria-label={t('delta.placeholder')}
                inputMode="decimal"
                className={field('tf-num w-28')}
              />
              <Button size="sm" variant="accent" onClick={() => handleSaveEdit(variant.id)} disabled={actions.pending} data-testid={`variant-save-${variant.id}`}>
                {t('save')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditingId(null)} disabled={actions.pending}>
                {t('cancel')}
              </Button>
            </>
          ) : (
            <>
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{variant.name}</span>
              <span className="tf-num whitespace-nowrap text-[14px] text-ink">{formatDelta(variant.priceDeltaCents)}</span>
              <button
                type="button"
                onClick={() => startEdit(variant)}
                disabled={actions.pending}
                data-testid={`variant-edit-${variant.id}`}
                aria-label={t('edit')}
                title={t('edit')}
                className={iconButtonClasses('sheet', 36)}
              >
                <Icon name="pencil" size={16} />
              </button>
              {confirmDeleteId === variant.id ? (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleDelete(variant.id)}
                  disabled={actions.pending}
                  data-testid={`variant-delete-confirm-${variant.id}`}
                  className="bg-danger! text-sheet!"
                >
                  {t('delete')}
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(variant.id)}
                  disabled={actions.pending}
                  data-testid={`variant-delete-${variant.id}`}
                  aria-label={t('delete')}
                  title={t('delete')}
                  className={iconButtonClasses('sheet', 36, 'text-danger hover:bg-danger-bg')}
                >
                  <Icon name="trash" size={16} />
                </button>
              )}
            </>
          )}
        </div>
      ))}

      {editErrors.length > 0 && (
        <p className="text-[13px] font-medium text-danger" data-testid="variant-edit-error">
          {errorLabel(editErrors, 'name_nl') ?? errorLabel(editErrors, 'price_delta_cents')}
        </p>
      )}

      <div className="mt-1 flex flex-wrap items-center gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value.slice(0, MAX_VARIANT_NAME_LENGTH + 1))}
          placeholder={t('name.placeholder')}
          disabled={actions.pending}
          data-testid="variant-new-name"
          className={field('min-w-[160px] flex-1')}
        />
        <input
          value={newDelta}
          onChange={(e) => setNewDelta(e.target.value)}
          placeholder={t('delta.placeholder')}
          disabled={actions.pending}
          inputMode="decimal"
          data-testid="variant-new-delta"
          className={field('tf-num w-40')}
        />
        <Button size="md" variant="primary" icon="plus" onClick={handleAdd} disabled={actions.pending} data-testid="variant-add" className="h-11">
          {t('add')}
        </Button>
      </div>

      {addErrors.length > 0 && (
        <p className="text-[13px] font-medium text-danger" data-testid="variant-add-error">
          {errorLabel(addErrors, 'name_nl') ?? errorLabel(addErrors, 'price_delta_cents')}
        </p>
      )}
    </div>
  );
}
