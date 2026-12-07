// components/consumer/booking/StepR4.tsx
//
// Step 4 — guest details. First form in the flow.
//
// Validation mirrors guestInputSchema from lib/consumer/schemas.ts (server
// source of truth) via the client-safe replica in lib/booking/guestValidation.ts.
// Errors render only after a field is blurred. Continue enables when all three
// required fields (name, email, phone) are valid.
//
// Conditional optional fields (allergies, occasion, requests) are gated on
// config.question* flags. The free-form note field is always shown.

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { BookingConfig, GuestDraft } from '@/lib/booking/types';
import { useBookingFlow } from '@/lib/booking/state';
import { validateGuestFields } from '@/lib/booking/guestValidation';
import { SparkIcon } from './GuestIcons';
import s from './guest.module.css';

interface Props {
  config: BookingConfig;
}

type RequiredField = 'name' | 'email' | 'phone';
type AnyField = RequiredField | 'note' | 'allergies' | 'occasion' | 'requests';


export function StepR4({ config }: Props) {
  const t = useTranslations('booking.r4');
  const { draft, updateGuest, updateDraft, setCanContinue } = useBookingFlow();
  const { guest, marketingConsent } = draft;

  const [touched, setTouched] = useState<Set<AnyField>>(new Set());

  const { valid, errors: fieldErrors } = useMemo(
    () => validateGuestFields(guest.name, guest.email, guest.phone),
    [guest.name, guest.email, guest.phone],
  );

  useEffect(() => {
    setCanContinue(valid);
  }, [valid, setCanContinue]);

  function markTouched(field: AnyField) {
    setTouched((prev) => {
      if (prev.has(field)) return prev;
      const next = new Set(prev);
      next.add(field);
      return next;
    });
  }

  function showError(field: RequiredField): boolean {
    return touched.has(field) && Boolean(fieldErrors[field]);
  }

  return (
    <div className={s.section} style={{ gap: 22 }}>
      <h2 className={s.sectionTitle}>
        <span className={s.stepBadge} aria-hidden="true">
          <SparkIcon size={17} />
        </span>
        {t('heading')}
      </h2>

      <div className={s.fields}>
        <TextField
          label={t('name_label')}
          required
          name="name"
          value={guest.name}
          onChange={(v) => updateGuest({ name: v })}
          onBlur={() => markTouched('name')}
          error={showError('name') ? t('errors.name_invalid') : undefined}
          autoComplete="name"
        />

        <div className={s.fieldRow}>
          <TextField
            label={t('email_label')}
            required
            name="email"
            type="email"
            value={guest.email}
            onChange={(v) => updateGuest({ email: v })}
            onBlur={() => markTouched('email')}
            error={showError('email') ? t('errors.email_invalid') : undefined}
            autoComplete="email"
            inputMode="email"
          />

          <TextField
            label={t('phone_label')}
            required
            name="phone"
            type="tel"
            value={guest.phone}
            onChange={(v) => updateGuest({ phone: v })}
            onBlur={() => markTouched('phone')}
            error={showError('phone') ? t('errors.phone_invalid') : undefined}
            autoComplete="tel"
            inputMode="tel"
          />
        </div>

        {config.questionAllergies && (
          <TextAreaField
            label={t('allergies_label')}
            name="allergies"
            value={guest.allergies}
            onChange={(v) => updateGuest({ allergies: v })}
            placeholder={t('optional_placeholder')}
            maxLength={200}
          />
        )}

        {config.questionOccasion && (
          <TextAreaField
            label={t('occasion_label')}
            name="occasion"
            value={guest.occasion}
            onChange={(v) => updateGuest({ occasion: v })}
            placeholder={t('optional_placeholder')}
            maxLength={200}
          />
        )}

        {config.questionRequests && (
          <TextAreaField
            label={t('requests_label')}
            name="requests"
            value={guest.requests}
            onChange={(v) => updateGuest({ requests: v })}
            placeholder={t('optional_placeholder')}
            maxLength={200}
          />
        )}

        <TextAreaField
          label={t('note_label')}
          name="note"
          value={guest.note}
          onChange={(v) => updateGuest({ note: v })}
          placeholder={t('optional_placeholder')}
          maxLength={500}
        />

        {/* Marketing consent */}
        <label className={s.check}>
          <input
            type="checkbox"
            checked={marketingConsent}
            onChange={(e) => updateDraft({ marketingConsent: e.target.checked })}
            className={s.checkInput}
          />
          <span className={s.checkText}>
            <span className={s.checkLabel}>{t('marketing_label')}</span>
            <span className={s.checkHint}>{t('marketing_hint')}</span>
          </span>
        </label>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Input components                                                          */
/* -------------------------------------------------------------------------- */

interface TextFieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  required?: boolean;
  type?: 'text' | 'email' | 'tel';
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}

function TextField({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  required,
  type = 'text',
  autoComplete,
  inputMode,
}: TextFieldProps) {
  const id = `field-${name}`;
  const hasError = Boolean(error);

  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.label}>
        {label}
        {required ? <span aria-hidden="true" className={s.labelReq}> *</span> : null}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => onBlur?.()}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-required={required || undefined}
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        className={`${s.input} ${hasError ? s.inputError : ''}`}
      />
      {hasError ? (
        <p id={`${id}-error`} role="alert" className={s.fieldError}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface TextAreaFieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
}

function TextAreaField({ label, name, value, onChange, placeholder, maxLength }: TextAreaFieldProps) {
  const id = `field-${name}`;

  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.label}>
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={3}
        className={s.textarea}
      />
    </div>
  );
}
