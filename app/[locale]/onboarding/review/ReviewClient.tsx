'use client'

import { useState } from 'react'
import StepFrame from '@/components/onboarding/shell/StepFrame'

export type ChecklistRow = {
  key: string
  label: string
  summary: string
}

type OptionalNudge = { kind: 'prepaid_deposit'; href: string }

type Props = {
  locale: 'nl' | 'en'
  restaurantId: string
  rows: ChecklistRow[]
  optionalNudge?: OptionalNudge | null
}

const COPY = {
  nl: {
    serviceTag: 'Review',
    heading: 'Controleer en stuur in voor review',
    sub: 'Hieronder zie je een samenvatting van wat je hebt opgezet. Klopt alles? Stuur in en ons team gaat aan de slag.',
    checklistTitle: 'Wat je hebt opgezet',
    submit: 'Insturen voor review',
    submitting: 'Bezig met insturen…',
    errorGeneric: 'Insturen is niet gelukt. Probeer het opnieuw.',
    optionalTitle: 'Voordat je live gaat — optioneel',
    depositOptionalLabel: 'Aanbetaling',
    depositOptionalSummary: 'Vraag gasten een aanbetaling bij de boeking om no-shows te voorkomen; bij komst wordt die verrekend met de rekening. Je hebt Mollie gekoppeld maar aanbetalingen nog niet ingeschakeld.',
    depositOptionalCta: 'Instellen',
  },
  en: {
    serviceTag: 'Review',
    heading: 'Review and submit for go-live',
    sub: 'Here is a summary of what you have set up. If it all looks right, submit and our team will take it from here.',
    checklistTitle: 'What you have set up',
    submit: 'Submit for review',
    submitting: 'Submitting…',
    errorGeneric: 'Submission failed. Please try again.',
    optionalTitle: 'Before you go live — optional',
    depositOptionalLabel: 'Prepaid deposit',
    depositOptionalSummary: 'Charge guests a deposit at booking to discourage no-shows; on arrival it\'s deducted from the bill. You connected Mollie but haven\'t enabled deposits yet.',
    depositOptionalCta: 'Set it up',
  },
} as const

export default function ReviewClient({ locale, restaurantId, rows, optionalNudge }: Props) {
  const t = COPY[locale]

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submittedHref =
    locale === 'en' ? '/en/onboarding/submitted' : '/onboarding/submitted'

  const onSubmit = async () => {
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/v1/restaurants/${restaurantId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        error?: string
        detail?: string
        already_submitted?: boolean
      }
      if (!res.ok || !data.ok) {
        setError(data.detail ?? data.error ?? t.errorGeneric)
        setSubmitting(false)
        return
      }
      // Navigate to the dedicated submitted page. The shell also catches any
      // future /onboarding/* visit and routes there while status = pending_review.
      // A full page load on purpose: router.refresh() made the shell redirect at the
      // same moment as router.replace(), and the page stayed blank after submitting.
      window.location.replace(submittedHref)
    } catch (e) {
      console.error('[review] submit failed:', e)
      setError(t.errorGeneric)
      setSubmitting(false)
    }
  }

  return (
    <StepFrame
      locale={locale}
      showProgress
      currentStepDisplayNumber={14}
      totalSteps={14}
      serviceTag={t.serviceTag}
      heading={t.heading}
      subHeading={t.sub}
      error={error}
      onDismissError={() => setError(null)}
      backHref={
        locale === 'en' ? '/en/onboarding/contract' : '/onboarding/contract'
      }
      onContinue={onSubmit}
      continueLabel={t.submit}
      submittingLabel={t.submitting}
      canContinue={!submitting}
      isSubmitting={submitting}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {optionalNudge?.kind === 'prepaid_deposit' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              padding: '18px 20px',
              backgroundColor: 'rgba(212, 130, 10, 0.06)',
              border: '1px solid rgba(212, 130, 10, 0.22)',
              borderRadius: 14,
            }}
          >
            <h2
              style={{
                margin: 0,
                fontFamily: 'var(--font-jost), Jost, sans-serif',
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: '#9c8b6a',
              }}
            >
              {t.optionalTitle}
            </h2>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span
                  style={{
                    fontFamily: 'var(--font-jost), Jost, sans-serif',
                    fontSize: 14,
                    fontWeight: 500,
                    color: '#1e1508',
                  }}
                >
                  {t.depositOptionalLabel}
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-jost), Jost, sans-serif',
                    fontSize: 13,
                    color: '#6b5b3f',
                    lineHeight: 1.5,
                  }}
                >
                  {t.depositOptionalSummary}
                </span>
              </div>
              <a
                href={optionalNudge.href}
                style={{
                  flexShrink: 0,
                  fontFamily: 'var(--font-jost), Jost, sans-serif',
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1e1508',
                  padding: '8px 14px',
                  border: '1px solid #1e1508',
                  borderRadius: 999,
                  textDecoration: 'none',
                  alignSelf: 'flex-start',
                }}
              >
                {t.depositOptionalCta}
              </a>
            </div>
          </div>
        )}

        <h2
          style={{
            margin: '0 0 4px',
            fontFamily: 'var(--font-jost), Jost, sans-serif',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: '#9c8b6a',
          }}
        >
          {t.checklistTitle}
        </h2>
        <ul
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {rows.map((row) => (
            <ChecklistRowView key={row.key} row={row} />
          ))}
        </ul>
      </div>
    </StepFrame>
  )
}

function ChecklistRowView({ row }: { row: ChecklistRow }) {
  return (
    <li
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 14,
        padding: '14px 16px',
        backgroundColor: '#ffffff',
        border: '1px solid #f0e8d8',
        borderRadius: 12,
      }}
    >
      <CheckIcon />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span
          style={{
            fontFamily: 'var(--font-jost), Jost, sans-serif',
            fontSize: 14,
            fontWeight: 500,
            color: '#1e1508',
          }}
        >
          {row.label}
        </span>
        <span
          style={{
            fontFamily: 'var(--font-jost), Jost, sans-serif',
            fontSize: 13,
            color: '#6b5b3f',
            lineHeight: 1.45,
          }}
        >
          {row.summary}
        </span>
      </div>
    </li>
  )
}

function CheckIcon() {
  return (
    <span
      aria-hidden
      style={{
        flexShrink: 0,
        width: 22,
        height: 22,
        borderRadius: '50%',
        backgroundColor: '#d4820a',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 1,
      }}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M2.5 6.2L4.8 8.5L9.5 3.5"
          stroke="#fdfaf5"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}
