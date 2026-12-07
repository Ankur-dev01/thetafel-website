import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { resolveDashboardContext } from '@/lib/dashboard/resolveDashboardContext'
import SectionHeader from '@/components/dashboard/ui/SectionHeader'
import BusinessForm from './BusinessForm'
import { lookupSuppression } from '@/lib/email/suppressionStore'
import SlugCard from './SlugCard'
import { SLUG_CHANGE_COOLDOWN_DAYS } from '@/lib/restaurants/slug'
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server'
import { ownerSlugCooldownEnds } from '@/lib/restaurants/assignSlug'
import Icon from '@/components/dashboard/kit/Icon'

export const dynamic = 'force-dynamic'

type Params = { locale: string }

export default async function BusinessSettingsPage({ params }: { params: Promise<Params> }) {
  const { locale: rawLocale } = await params
  const locale: 'nl' | 'en' = rawLocale === 'en' ? 'en' : 'nl'

  const context = await resolveDashboardContext(locale)

  // Owner-only surface — every field here is legal or commercial
  // identity; managers don't get write access. resolveDashboardContext
  // itself doesn't gate by role (hours/floor/etc. are open to managers
  // too), so this page enforces it directly, matching the redirect
  // style resolveDashboardContext already uses for its own gates.
  if (context.staff.role !== 'owner') {
    redirect(locale === 'en' ? '/en/dashboard/settings' : '/dashboard/settings')
  }

  const r = context.restaurant
  const t = await getTranslations({ locale, namespace: 'dashboard.settings.business' })
  const cooldownEnds = await ownerSlugCooldownEnds(await createSupabaseServerClientAdmin(), r.id)
  // LAUNCH-5: warn when restaurant emails to the contact address are being skipped (hard bounce or
  // spam complaint). A failed lookup simply shows no warning.
  const suppression = r.contact_email ? await lookupSuppression(r.contact_email) : null
  const contactSuppressed = !!suppression && suppression.ok && suppression.suppressed

  const legalAddress =
    [
      [r.legal_address_street, r.legal_address_house_number, r.legal_address_house_letter, r.legal_address_house_number_addition]
        .filter(Boolean)
        .join(' '),
      [r.legal_address_postcode, r.legal_address_city].filter(Boolean).join(' '),
    ]
      .filter(Boolean)
      .join(', ') || '—'

  return (
    <div className="max-w-[640px]">
      <Link
        href="/dashboard/settings"
        className="tafel-tap group inline-flex items-center gap-3 text-[15px] font-medium text-ink"
      >
        <span aria-hidden="true" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-paper transition-colors group-hover:bg-ink group-hover:text-sheet">
          <Icon name="chevL" size={18} />
        </span>
        {t('back')}
      </Link>

      <SectionHeader title={t('title')} subtitle={t('subtitle')} />

      <SlugCard
        currentSlug={r.slug}
        cooldownEndsAt={cooldownEnds ? cooldownEnds.toISOString() : null}
        locale={locale}
        labels={{
          title: t('slug.title'),
          intro: t('slug.intro'),
          prefix: t('slug.prefix'),
          label: t('slug.label'),
          preview: t('slug.preview'),
          available: t('slug.available'),
          taken: t('slug.taken'),
          checking: t('slug.checking'),
          save: t('slug.save'),
          saving: t('slug.saving'),
          saved: t('slug.saved'),
          unchanged: t('slug.unchanged'),
          cooldown: t('slug.cooldown', { days: SLUG_CHANGE_COOLDOWN_DAYS, date: '{date}' }),
          confirm: t.raw('slug.confirm') as string,
          error: t('slug.error'),
          problems: {
            too_short: t('slug.problems.too_short'),
            too_long: t('slug.problems.too_long'),
            invalid_chars: t('slug.problems.invalid_chars'),
            reserved: t('slug.problems.reserved'),
            draft_prefix: t('slug.problems.draft_prefix'),
          },
        }}
      />

      <BusinessForm
        suppressedEmailWarning={contactSuppressed ? t('emailSuppressed') : null}
        initial={{
          display_name: r.display_name ?? '',
          trade_name: r.trade_name ?? '',
          btw_number: r.btw_number ?? '',
          contact_phone: r.contact_phone ?? '',
          contact_email: r.contact_email ?? '',
          website: r.website ?? '',
          cuisine_type: r.cuisine_type ?? '',
        }}
        readOnly={{
          kvk_number: r.kvk_number ?? '—',
          legal_name: r.legal_name ?? '—',
          legal_form: r.legal_form ?? '—',
          sbi_code: r.sbi_code ?? '—',
          legal_address: legalAddress,
        }}
        labels={{
          identitySection: t('identitySection'),
          taxSection: t('taxSection'),
          contactSection: t('contactSection'),
          kvkLabel: t('kvkLabel'),
          legalNameLabel: t('legalNameLabel'),
          legalFormLabel: t('legalFormLabel'),
          sbiCodeLabel: t('sbiCodeLabel'),
          legalAddressLabel: t('legalAddressLabel'),
          readOnlyNote: t('readOnlyNote'),
          supportEmail: t('supportEmail'),
          displayNameLabel: t('displayNameLabel'),
          tradeNameLabel: t('tradeNameLabel'),
          btwLabel: t('btwLabel'),
          btwPlaceholder: t('btwPlaceholder'),
          btwInvalid: t('btwInvalid'),
          btwRequired: t('btwRequired'),
          btwLinked: t('btwLinked'),
          phoneLabel: t('phoneLabel'),
          phoneInvalid: t('phoneInvalid'),
          emailLabel: t('emailLabel'),
          emailInvalid: t('emailInvalid'),
          websiteLabel: t('websiteLabel'),
          websiteInvalid: t('websiteInvalid'),
          cuisineLabel: t('cuisineLabel'),
          save: t('save'),
          saving: t('saving'),
          saved: t('saved'),
          saveError: t('saveError'),
          cancel: t('cancel'),
        }}
      />
    </div>
  )
}
