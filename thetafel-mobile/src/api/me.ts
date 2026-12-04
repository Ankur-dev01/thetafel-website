// `GET /api/dashboard/me` — the single source of truth for role and plan.
// Contract §4. Everything the app may show is server-computed; the client
// never derives permissions from the role name.

import { apiRequest, TafelApiError } from './client';

export type MeTier = 'starter' | 'plus' | 'premium';
export type MePauseReason =
  | 'manual'
  | 'billing_suspended'
  | 'subscription_cancelled'
  | null;
export type MeBillingStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'suspended'
  | 'cancelled'
  | 'none';
export type MeRole = 'owner' | 'manager' | 'service' | 'kitchen';
export type MeLocale = 'nl' | 'en';

export type MeUser = {
  id: string;
  email: string;
  full_name: string | null;
  language: MeLocale;
};

export type MeRestaurant = {
  id: string;
  slug: string;
  name: string;
  tier: MeTier;
  paused: boolean;
  pause_reason: MePauseReason;
  billing_status: MeBillingStatus;
  public_origin: string;
  support_email: string | null;
  support_phone: string | null;
  /** IANA timezone. Not sent by the server yet (the platform is
   *  Amsterdam-only); read it through `restaurantTimeZone(me)`, which falls
   *  back to Europe/Amsterdam. */
  timezone?: string | null;
};

export type MeCanKey =
  | 'bookings_read'
  | 'bookings_manage'
  | 'bookings_edit'
  | 'deposit_refund'
  | 'orders_read'
  | 'orders_manage'
  // APP-12. Older servers omit these; treat a missing key as allowed
  // (the server still enforces) — see useCanAcceptOrders / useCanCancelOrders.
  | 'orders_accept'
  | 'orders_cancel'
  | 'order_refund'
  | 'tabs_manage'
  | 'menu_read'
  | 'menu_edit'
  | 'guests_read'
  | 'guests_edit'
  | 'guests_vip'
  | 'guests_export'
  | 'insights_read'
  | 'insights_revenue'
  | 'settings_edit'
  | 'staff_manage'
  | 'payments_manage'
  | 'billing_manage'
  | 'pause_restaurant';

export type MeCan = Record<MeCanKey, boolean>;

export type MeTab =
  | 'today'
  | 'bookings'
  | 'orders'
  | 'tables'
  | 'menu'
  | 'settings';

export type MeSettingsRow =
  | 'account'
  | 'hours'
  | 'floor'
  | 'booking'
  | 'ordering'
  | 'qr'
  | 'share'
  | 'notifications'
  | 'team'
  | 'privacy'
  | 'branding'
  | 'guests'
  | 'analytics'
  | 'business'
  | 'payments'
  | 'billing';

export type MeResponse = {
  user: MeUser;
  restaurant: MeRestaurant;
  role: MeRole;
  kitchen_mode: boolean;
  tabs: readonly MeTab[];
  settings_rows: readonly MeSettingsRow[];
  can: MeCan;
  locked_by_tier: readonly MeCanKey[];
};

export async function getMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/dashboard/me');
}

/** Error-code classifiers (contract §3). The server uses two JSON shapes
 *  (older vs newer routes), both carrying either `code` or `error`; our
 *  `TafelApiError` normalises both into `kind` already, but a few callers
 *  still need the raw string to distinguish `not_staff` from `forbidden`. */

/** Deactivated member / no active staff row. `403 not_staff` on older
 *  routes, `404 restaurant_not_found` on newer ones. Both mean "sign out
 *  and show the deactivated message". */
export function isDeactivatedError(err: TafelApiError): boolean {
  return err.code === 'not_staff' || err.code === 'restaurant_not_found';
}

/** `403 forbidden`: role may not do this. The app should have hidden the
 *  action already using `me.can.*`; if the server returns it anyway, show
 *  the "no access" message and do not retry. */
export function isForbiddenError(err: TafelApiError): boolean {
  return err.kind === 'FORBIDDEN' && err.code === 'forbidden';
}
