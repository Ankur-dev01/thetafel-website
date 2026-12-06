'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import HoursDayRow from '@/components/dashboard/settings/HoursDayRow';
import { useHoursActions } from '@/lib/dashboard/actions/hoursActions';
import { PER_SERVICE_SCOPES } from '@/lib/dashboard/settings/hoursValidation';
import type { ServiceScope, DayOfWeek, AvailabilityRow, HoursSavePayload } from '@/lib/dashboard/settings/hoursValidation';
import type { DayConfig, HoursEditorInitialData } from '@/lib/dashboard/queries/availability';

type WeekByScope = Record<ServiceScope, Record<DayOfWeek, DayConfig>>;

type Baseline = {
  hoursPerServiceOverride: boolean;
  days: WeekByScope;
};

const DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 7];

function cloneDays(days: WeekByScope): WeekByScope {
  return JSON.parse(JSON.stringify(days));
}

export default function HoursEditor({ initialData }: { initialData: HoursEditorInitialData }) {
  const t = useTranslations('dashboard.settings.hours');
  const { pending, saveHours } = useHoursActions();

  const [baseline, setBaseline] = useState<Baseline>({
    hoursPerServiceOverride: initialData.hoursPerServiceOverride,
    days: cloneDays(initialData.days),
  });
  const [override, setOverride] = useState(initialData.hoursPerServiceOverride);
  const [days, setDays] = useState<WeekByScope>(() => cloneDays(initialData.days));
  const [formError, setFormError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const activeScopes: ServiceScope[] = override ? PER_SERVICE_SCOPES : ['all'];

  const dirty =
    override !== baseline.hoursPerServiceOverride || JSON.stringify(days) !== JSON.stringify(baseline.days);

  const rowErrors: Record<string, string> = {};
  const scopeErrors: Partial<Record<ServiceScope, string>> = {};

  for (const scope of activeScopes) {
    let enabledCount = 0;
    for (const day of DAYS) {
      const cfg = days[scope][day];
      if (!cfg.enabled) continue;
      enabledCount++;
      const key = `${scope}:${day}`;
      if (cfg.openTime === '' || cfg.closeTime === '') {
        rowErrors[key] = 'invalidTime';
      } else if (cfg.openTime === cfg.closeTime) {
        rowErrors[key] = 'closeEqualsOpen';
      }
    }
    if (override && enabledCount === 0) {
      scopeErrors[scope] = 'scopeEmpty';
    }
  }

  const hasErrors = Object.keys(rowErrors).length > 0 || Object.keys(scopeErrors).length > 0;
  const canSave = dirty && !hasErrors && !pending;

  function updateDay(scope: ServiceScope, day: DayOfWeek, next: DayConfig) {
    setDays((prev) => ({ ...prev, [scope]: { ...prev[scope], [day]: next } }));
    setSavedToast(false);
  }

  function handleOverrideToggle(next: boolean) {
    if (!next && override) {
      if (!window.confirm(t('confirmSwitchOff'))) return;
    }
    setOverride(next);
    setSavedToast(false);
  }

  function handleCancel() {
    setOverride(baseline.hoursPerServiceOverride);
    setDays(cloneDays(baseline.days));
    setFormError(null);
    setSavedToast(false);
  }

  function buildPayload(): HoursSavePayload {
    const rows: AvailabilityRow[] = [];
    for (const scope of activeScopes) {
      for (const day of DAYS) {
        const cfg = days[scope][day];
        if (!cfg.enabled) continue;
        rows.push({
          day_of_week: day,
          service_scope: scope,
          open_time: cfg.openTime,
          close_time: cfg.closeTime,
          closes_next_day: cfg.closeTime < cfg.openTime,
          tag_brunch: cfg.tagBrunch,
          tag_lunch: cfg.tagLunch,
          tag_dinner: cfg.tagDinner,
        });
      }
    }
    return { hoursPerServiceOverride: override, rows };
  }

  async function handleSave() {
    if (!canSave) return;
    setFormError(null);
    const result = await saveHours(buildPayload());
    if (result.ok) {
      setBaseline({ hoursPerServiceOverride: override, days: cloneDays(days) });
      setSavedToast(true);
    } else {
      setFormError('saveFailed');
    }
  }


  function renderCard(scope: ServiceScope) {
    return (
      <div key={scope} className="bg-paper rounded-block p-5 md:p-6 mb-4" data-testid={`hours-card-${scope}`}>
        <h3 className="text-[16px] text-ink mb-1 font-semibold">
          {t(`cards.${scope}`)}
        </h3>
        <div>
          {DAYS.map((day) => (
            <HoursDayRow
              key={day}
              label={t(`days.${day}`)}
              config={days[scope][day]}
              onChange={(next) => updateDay(scope, day, next)}
              disabled={pending}
              error={rowErrors[`${scope}:${day}`] ? t(`errors.${rowErrors[`${scope}:${day}`]}`) : null}
              testIdPrefix={`hours-row-${scope}-${day}`}
              closedLabel={t('row.closed')}
              openLabel={t('row.openTime')}
              closeLabel={t('row.closeTime')}
              closesNextDayLabel={t('row.closesNextDay')}
              tagBrunchLabel={t('row.tagBrunch')}
              tagLunchLabel={t('row.tagLunch')}
              tagDinnerLabel={t('row.tagDinner')}
            />
          ))}
        </div>
        {scopeErrors[scope] && (
          <p className="mt-2 text-[12px] text-danger" data-testid={`hours-scope-error-${scope}`}>
            {t(`errors.${scopeErrors[scope]}`)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="pb-24">
      {savedToast && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-ink px-5 py-3 text-sheet shadow-[0_10px_30px_rgba(16,16,16,0.25)]"
          data-testid="hours-saved-toast"
        >
          <span className="text-[13px] text-sheet font-normal">
            {t('savedToast')}
          </span>
        </div>
      )}

      <div className="bg-paper rounded-block p-5 md:p-6 mb-4">
        <label className="flex items-center gap-2 tafel-tap">
          <input
            type="checkbox"
            checked={override}
            onChange={(e) => handleOverrideToggle(e.target.checked)}
            disabled={pending}
            data-testid="hours-override-toggle"
            className="w-4 h-4 accent-tf-orange"
          />
          <span className="text-[14px] text-ink font-semibold">
            {t('perServiceOverride.label')}
          </span>
        </label>
        <p className="mt-1.5 text-[13px] text-muted leading-relaxed font-normal">
          {t('perServiceOverride.help')}
        </p>
      </div>

      {activeScopes.map((scope) => renderCard(scope))}

      {formError && (
        <p className="text-[13px] text-danger" data-testid="hours-form-error">
          {t(`errors.${formError}`)}
        </p>
      )}

      <div className="fixed inset-x-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 flex justify-end gap-2 rounded-full bg-paper p-2 shadow-[0_10px_30px_rgba(16,16,16,0.18)] ring-1 ring-ink/10 md:inset-x-auto md:bottom-6 md:right-6">
        <button
          type="button"
          onClick={handleCancel}
          disabled={pending || !dirty}
          data-testid="hours-cancel"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink disabled:opacity-50 font-semibold"
        >
          {t('actions.cancel')}
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave}
          data-testid="hours-save"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink disabled:opacity-50 font-semibold"
        >
          {pending ? t('actions.saving') : t('actions.save')}
        </button>
      </div>
    </div>
  );
}
