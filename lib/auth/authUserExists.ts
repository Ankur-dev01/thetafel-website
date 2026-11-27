/**
 * Does a LOGIN account (auth.users) already exist for this email? (LAUNCH-3 U2)
 *
 * Exact, case-insensitive lookup through the service-role-only RPC public.auth_user_exists
 * (migration 038). Replaces the old first-page auth.admin.listUsers() scan, which only saw the
 * first 50 users. This is about login accounts, not restaurants.contact_email.
 *
 * Takes the client as a parameter (no server-only import) so the logic is unit-testable.
 */

export type AuthUserExistsRpc = {
  rpc: (
    fn: 'auth_user_exists',
    args: { p_email: string },
  ) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>
}

export type AuthUserExistsResult =
  | { ok: true; exists: boolean }
  | { ok: false; code: string }

export function normaliseSignupEmail(email: string): string {
  return email.trim().toLowerCase()
}

export async function authUserExists(client: AuthUserExistsRpc, email: string): Promise<AuthUserExistsResult> {
  const { data, error } = await client.rpc('auth_user_exists', { p_email: normaliseSignupEmail(email) })
  if (error) return { ok: false, code: error.code ?? 'rpc_error' }
  if (typeof data !== 'boolean') return { ok: false, code: 'unexpected_response' }
  return { ok: true, exists: data }
}
