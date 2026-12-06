'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import BookingRulesSection from './BookingRulesSection';
import NoShowSection from './NoShowSection';
import GuestExperienceSection from './GuestExperienceSection';
import { useBookingRulesActions } from '@/lib/dashboard/actions/bookingRulesActions';
import { validateBookingRulesPayload } from '@/lib/dashboard/settings/bookingRulesValidation';
import type { BookingRulesPayload } from '@/lib/dashboard/settings/bookingRulesValidation';
import type { BookingRulesInitialData } from '@/lib/dashboard/queries/bookingRules';

type BookingRulesEditorProps = {
  initialData: BookingRulesInitialData;
  restaurantName: string;
};

const ERROR_CODE_KEYS: Record<string, string> = {
  whatsapp_needs_premium: 'errors.whatsappNeedsPremium',
  prepaid_needs_mollie: 'errors.prepaidNeedsMollie',
  prepaid_threshold_required: 'errors.prepaidThresholdRequired',
  template_missing_restaurant: 'errors.templateMissingRestaurant',
  template_unknown_placeholder: 'errors.templateUnknownPlaceholder',
  validation_error: 'errors.saveFailed',
  db_error: 'errors.saveFailed',
  network_error: 'errors.saveFailed',
  unknown_error: 'errors.saveFailed',
};


export default function BookingRulesEditor({ initialData, restaurantName }: BookingRulesEditorProps) {
  const t = useTranslations('dashboard.settings.booking');
  const { pending, saveBookingRules } = useBookingRulesActions();

  const [baseline, setBaseline] = useState<BookingRulesPayload>(initialData.rules);
  const [rules, setRules] = useState<BookingRulesPayload>(initialData.rules);
  const [savedToast, setSavedToast] = useState(false);
  const [saveError, setSaveError] = useState<{ code: string; token?: string } | null>(null);

  function patch(next: Partial<BookingRulesPayload>) {
    setRules((prev) => ({ ...prev, ...next }));
    setSavedToast(false);
    setSaveError(null);
  }

  const dirty = JSON.stringify(rules) !== JSON.stringify(baseline);
  const clientError = validateBookingRulesPayload(rules, {
    isPremiumTier: initialData.isPremiumTier,
    mollieVerified: initialData.mollieVerified,
  });
  const canSave = dirty && !clientError && !pending;

  function handleCancel() {
    setRules(baseline);
    setSavedToast(false);
    setSaveError(null);
  }

  async function handleSave() {
    if (!canSave) return;
    setSaveError(null);
    // Reconfirmation is "Coming soon" — never actually send true, regardless
    // of whatever value the initial load or draft carried.
    const result = await saveBookingRules({ ...rules, noshow_reconfirmation_enabled: false });
    if (result.ok) {
      setBaseline(rules);
      setSavedToast(true);
    } else {
      setSaveError({ code: result.code, token: result.token });
    }
  }

  const displayedError = saveError ?? (dirty && clientError ? { code: clientError.code, token: clientError.token } : null);

  return (
    <div className="pb-24">
      {savedToast && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-ink px-5 py-3 text-sheet shadow-[0_10px_30px_rgba(16,16,16,0.25)]"
          data-testid="booking-saved-toast"
        >
          <span className="text-[13px] text-sheet font-normal">
            {t('savedToast')}
          </span>
        </div>
      )}

      <BookingRulesSection
        minLeadTimeMinutes={rules.min_lead_time_minutes}
        maxPartySizeOnline={rules.max_party_size_online}
        bookingWindowDays={rules.booking_window_days}
        maxGuestsPerSlot={rules.max_guests_per_slot}
        waitlistEnabled={rules.waitlist_enabled}
        guestZoneChoiceEnabled={rules.guest_zone_choice_enabled}
        onChangeMinLeadTime={(v) => patch({ min_lead_time_minutes: v })}
        onChangeMaxPartySize={(v) => patch({ max_party_size_online: v })}
        onChangeBookingWindow={(v) => patch({ booking_window_days: v })}
        onChangeMaxGuestsPerSlot={(v) => patch({ max_guests_per_slot: v })}
        onChangeWaitlist={(v) => patch({ waitlist_enabled: v })}
        onChangeZoneChoice={(v) => patch({ guest_zone_choice_enabled: v })}
        disabled={pending}
      />

      <NoShowSection
        emailEnabled={rules.noshow_reminders_email_enabled}
        whatsappEnabled={rules.noshow_reminders_whatsapp_enabled}
        prepaidEnabled={rules.noshow_prepaid_enabled}
        prepaidAmountCents={rules.noshow_prepaid_amount_cents}
        prepaidThreshold={rules.noshow_prepaid_threshold}
        isPremiumTier={initialData.isPremiumTier}
        mollieVerified={initialData.mollieVerified}
        hasAdvancedPrepaidWindow={initialData.hasAdvancedPrepaidWindow}
        onChangeEmail={(v) => patch({ noshow_reminders_email_enabled: v })}
        onChangeWhatsapp={(v) => patch({ noshow_reminders_whatsapp_enabled: v })}
        onChangePrepaidEnabled={(v) =>
          patch(
            v
              ? { noshow_prepaid_enabled: true, noshow_prepaid_amount_cents: rules.noshow_prepaid_amount_cents ?? 100, noshow_prepaid_threshold: rules.noshow_prepaid_threshold ?? 1 }
              : { noshow_prepaid_enabled: false, noshow_prepaid_amount_cents: null, noshow_prepaid_threshold: null },
          )
        }
        onChangePrepaidAmountCents={(v) => patch({ noshow_prepaid_amount_cents: v })}
        onChangePrepaidThreshold={(v) => patch({ noshow_prepaid_threshold: v })}
        disabled={pending}
      />

      <GuestExperienceSection
        templateNl={rules.confirmation_template_nl}
        templateEn={rules.confirmation_template_en}
        questionAllergies={rules.booking_question_allergies}
        questionOccasion={rules.booking_question_occasion}
        questionRequests={rules.booking_question_requests}
        onChangeTemplateNl={(v) => patch({ confirmation_template_nl: v })}
        onChangeTemplateEn={(v) => patch({ confirmation_template_en: v })}
        onChangeQuestionAllergies={(v) => patch({ booking_question_allergies: v })}
        onChangeQuestionOccasion={(v) => patch({ booking_question_occasion: v })}
        onChangeQuestionRequests={(v) => patch({ booking_question_requests: v })}
        disabled={pending}
        restaurantName={restaurantName}
      />

      {displayedError && (
        <p className="text-[13px] text-danger" data-testid="booking-form-error">
          {displayedError.code === 'template_unknown_placeholder'
            ? t('errors.templateUnknownPlaceholder', { placeholder: displayedError.token ?? '?' })
            : t(ERROR_CODE_KEYS[displayedError.code] ?? 'errors.saveFailed')}
        </p>
      )}

      <div className="fixed inset-x-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 flex justify-end gap-2 rounded-full bg-paper p-2 shadow-[0_10px_30px_rgba(16,16,16,0.18)] ring-1 ring-ink/10 md:inset-x-auto md:bottom-6 md:right-6">
        <button
          type="button"
          onClick={handleCancel}
          disabled={pending || !dirty}
          data-testid="booking-cancel"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-paper ring-1 ring-inset ring-ink/15 text-ink disabled:opacity-50 font-semibold"
        >
          {t('actions.cancel')}
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave}
          data-testid="booking-save"
          className="tafel-tap inline-flex h-12 items-center justify-center gap-2 px-5 rounded-full text-[15px] bg-tf-orange text-ink disabled:opacity-50 font-semibold"
        >
          {pending ? t('actions.saving') : t('actions.save')}
        </button>
      </div>
    </div>
  );
}
