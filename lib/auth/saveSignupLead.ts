/**
 * Save the website sign-up form as a lead in public.signups (thetafel-prod, migration 044).
 *
 * The lead list is a convenience for the team; the account itself is created separately. So this
 * never throws: a database problem is reported to the caller, which logs it and carries on. Before
 * this, the leads lived in a second Supabase project, and every sign-up failed once that was paused.
 *
 * Takes the client as a parameter (no server-only import) so the logic is unit-testable.
 */

export type SignupLead = {
  naam: string
  email: string
  telefoon: string
  restaurant: string
  stad: string
  bron: string
  locale: 'nl' | 'en'
}

export type SignupLeadClient = {
  from: (table: 'signups') => {
    insert: (row: SignupLead) => PromiseLike<{ error: { code?: string; message?: string } | null }>
  }
}

export type SaveSignupLeadResult = { ok: true } | { ok: false; code: string }

export async function saveSignupLead(client: SignupLeadClient, lead: SignupLead): Promise<SaveSignupLeadResult> {
  try {
    const { error } = await client.from('signups').insert({ ...lead, email: lead.email.trim().toLowerCase() })
    if (error) return { ok: false, code: error.code || 'insert_error' }
    return { ok: true }
  } catch {
    return { ok: false, code: 'insert_threw' }
  }
}
