'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQrSettingsActions } from '@/lib/dashboard/actions/qrSettingsActions';
import {
  ACCENT_COLOR_RE,
  MENU_LANGUAGE_OPTIONS,
  validateQrSettingsPayload,
} from '@/lib/dashboard/settings/qrSettingsValidation';
import type { QrSettingsPayload } from '@/lib/dashboard/settings/qrSettingsValidation';
import type { QrSettingsInitialData } from '@/lib/dashboard/queries/qrSettings';

type QrSettingsEditorProps = {
  initialData: QrSettingsInitialData;
};

const ERROR_CODE_KEYS: Record<string, string> = {
  accent_color_invalid: 'errors.accentColorInvalid',
  menu_language_invalid: 'errors.menuLanguageInvalid',
  qr_needs_payment_method: 'errors.needsPaymentMethod',
  qr_not_enabled: 'errors.qrNotEnabled',
  validation_error: 'errors.saveFailed',
  db_error: 'errors.saveFailed',
  network_error: 'errors.saveFailed',
  unknown_error: 'errors.saveFailed',
};

const labelClass = 'block text-[14px] text-muted mb-1';

const selectClass =
  'w-full rounded-field border-[1.5px] border-hairline px-4 py-2.5 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink disabled:opacity-50';

export default function QrSettingsEditor({ initialData }: QrSettingsEditorProps) {
  const t = useTranslations('dashboard.settings.qr');
  const { pending, saveQrSettings } = useQrSettingsActions();

  const [baseline, setBaseline] = useState<QrSettingsPayload>(initialData.config);
  const [config, setConfig] = useState<QrSettingsPayload>(initialData.config);
  const [savedToast, setSavedToast] = useState(false);
  const [saveErrorCode, setSaveErrorCode] = useState<string | null>(null);

  if (!initialData.serviceQrEnabled) {
    return (
      <div className="bg-paper rounded-block p-5 md:p-6" data-testid="qr-disabled-card">
        <h3 className="text-[16px] text-ink mb-1.5 font-semibold">
          {t('disabledCard.title')}
        </h3>
        <p className="text-[14px] text-muted leading-relaxed font-normal">
          {t('disabledCard.body')}
        </p>
      </div>
    );
  }

  function patch(next: Partial<QrSettingsPayload>) {
    setConfig((prev) => ({ ...prev, ...next }));
    setSavedToast(false);
    setSaveErrorCode(null);
  }

  const dirty = JSON.stringify(config) !== JSON.stringify(baseline);
  const clientError = validateQrSettingsPayload(config, { serviceQrEnabled: true });
  const canSave = dirty && !clientError && !pending;
  const displayedErrorCode = saveErrorCode ?? (dirty ? clientError?.code ?? null : null);

  const accentIsValidHex = ACCENT_COLOR_RE.test(config.qr_widget_accent_color);

  function handleCancel() {
    setConfig(baseline);
    setSavedToast(false);
    setSaveErrorCode(null);
  }

  async function handleSave() {
    if (!canSave) return;
    setSaveErrorCode(null);
    const result = await saveQrSettings(config);
    if (result.ok) {
      setBaseline(config);
      setSavedToast(true);
    } else {
      setSaveErrorCode(result.code);
    }
  }

  return (
    <div className="pb-24">
      {savedToast && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-ink px-5 py-3 text-sheet shadow-[0_10px_30px_rgba(16,16,16,0.25)]"
          data-testid="qr-saved-toast"
        >
          <span className="text-[13px] text-sheet font-normal">
            {t('savedToast')}
          </span>
        </div>
      )}

      <div className="bg-paper rounded-block p-5 md:p-6 mb-4" data-testid="qr-config-section">
        <h3 className="text-[16px] text-ink mb-3 font-semibold">
          {t('config.sectionTitle')}
        </h3>

        <label className="flex items-center gap-2 tafel-tap mb-1">
          <input
            type="checkbox"
            checked={config.qr_auto_accept}
            onChange={(e) => patch({ qr_auto_accept: e.target.checked })}
            disabled={pending}
            data-testid="qr-auto-accept"
            className="w-4 h-4 accent-tf-orange"
          />
          <span className="text-[14px] text-ink font-normal">
            {t('config.autoAccept.label')}
          </span>
        </label>
        <p className="mt-[-2px] mb-3 ml-6 text-[12px] text-muted">{t('config.autoAccept.help')}</p>

        <label className="flex items-center gap-2 tafel-tap mb-1">
          <input
            type="checkbox"
            checked={config.qr_item_notes_enabled}
            onChange={(e) => patch({ qr_item_notes_enabled: e.target.checked })}
            disabled={pending}
            data-testid="qr-item-notes"
            className="w-4 h-4 accent-tf-orange"
          />
          <span className="text-[14px] text-ink font-normal">
            {t('config.itemNotes.label')}
          </span>
        </label>
        <p className="mt-[-2px] mb-4 ml-6 text-[12px] text-muted">{t('config.itemNotes.help')}</p>

        <div className="mb-4">
          <label htmlFor="qr-menu-language" className={`${labelClass} font-semibold`}>
            {t('config.menuLanguage.label')}
          </label>
          <select
            id="qr-menu-language"
            value={config.qr_menu_language}
            onChange={(e) => patch({ qr_menu_language: e.target.value })}
            disabled={pending}
            data-testid="qr-menu-language"
            className={`${selectClass} font-normal`}
          >
            {MENU_LANGUAGE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {t(`config.menuLanguage.options.${value}`)}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[12px] text-muted">{t('config.menuLanguage.help')}</p>
        </div>

        <div className="mb-4">
          <label htmlFor="qr-accent-color" className={`${labelClass} font-semibold`}>
            {t('config.accentColor.label')}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={accentIsValidHex ? config.qr_widget_accent_color : '#d4820a'}
              onChange={(e) => patch({ qr_widget_accent_color: e.target.value })}
              disabled={pending}
              data-testid="qr-accent-color-picker"
              className="w-10 h-10 rounded-lg border border-hairline p-0.5 disabled:opacity-50"
            />
            <input
              id="qr-accent-color"
              type="text"
              value={config.qr_widget_accent_color}
              onChange={(e) => patch({ qr_widget_accent_color: e.target.value })}
              disabled={pending}
              data-testid="qr-accent-color-hex"
              placeholder="#d4820a"
              className="w-32 rounded-field border-[1.5px] border-hairline px-4 py-3 text-[15px] text-ink bg-paper outline-none transition-colors focus:border-ink disabled:opacity-50 font-normal"
            />
          </div>
          <p className="mt-1 text-[12px] text-muted">{t('config.accentColor.help')}</p>
        </div>

        <label className="flex items-center gap-2 tafel-tap mb-1">
          <input
            type="checkbox"
            checked={config.qr_pay_now_enabled}
            onChange={(e) => patch({ qr_pay_now_enabled: e.target.checked })}
            disabled={pending}
            data-testid="qr-pay-now"
            className="w-4 h-4 accent-tf-orange"
          />
          <span className="text-[14px] text-ink font-normal">
            {t('config.payNow.label')}
          </span>
        </label>
        <p className="mt-[-2px] mb-3 ml-6 text-[12px] text-muted">{t('config.payNow.help')}</p>

        <label className="flex items-center gap-2 tafel-tap mb-1">
          <input
            type="checkbox"
            checked={config.qr_pay_at_table_enabled}
            onChange={(e) => patch({ qr_pay_at_table_enabled: e.target.checked })}
            disabled={pending}
            data-testid="qr-pay-at-table"
            className="w-4 h-4 accent-tf-orange"
          />
          <span className="text-[14px] text-ink font-normal">
            {t('config.payAtTable.label')}
          </span>
        </label>
        <p className="mt-[-2px] ml-6 text-[12px] text-muted">{t('config.payAtTable.help')}</p>
      </div>

      <div className="bg-paper rounded-block p-5 md:p-6 mb-4" data-testid="qr-codes-placeholder">
        <h3 className="text-[16px] text-ink mb-1.5 font-semibold">
          {t('codes.sectionTitle')}
        </h3>
        <p className="text-[13px] text-muted font-normal">
          {t('codes.comingSoonBody')}
        </p>
      </div>

      {displayedErrorCode && (
        <p className="text-[13px] text-danger" data-testid="qr-form-error">
          {t(ERROR_CODE_KEYS[displayedErrorCode] ?? 'errors.saveFailed')}
        </p>
      )}

      <div className="fixed inset-x-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 flex justify-end gap-2 rounded-full bg-paper p-2 shadow-[0_10px_30px_rgba(16,16,16,0.18)] ring-1 ring-ink/10 md:inset-x-auto md:bottom-6 md:right-6">
        <button
          type="button"
          onClick={handleCancel}
          disabled={pending || !dirty}
          data-testid="qr-cancel"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink disabled:opacity-50 font-semibold"
        >
          {t('actions.cancel')}
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave}
          data-testid="qr-save"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink disabled:opacity-50 font-semibold"
        >
          {pending ? t('actions.saving') : t('actions.save')}
        </button>
      </div>
    </div>
  );
}
