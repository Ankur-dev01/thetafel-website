/**
 * THE rule for "can this restaurant take online payments?" (LAUNCH-4 U1). Used by every place that
 * offers or accepts an online payment: takeaway, QR "pay now", booking deposits, and the dashboard
 * alert. Pure — no database access — so it is unit-tested and safe to import anywhere.
 *
 * A restaurant can take online payments only when its Mollie connection works:
 *   access token present AND organisation id present AND mollie_status = 'verified'.
 */

export type MollieConnectionFields = {
  mollie_status: string | null
  mollie_access_token: string | null
  mollie_organization_id: string | null
}

/** Columns the rule needs. Server-side only — never select these into a public/client payload. */
export const ONLINE_PAYMENT_GUARD_COLUMNS = 'mollie_status, mollie_access_token, mollie_organization_id'

export function canTakeOnlinePayments(row: MollieConnectionFields | null | undefined): boolean {
  if (!row) return false
  return row.mollie_status === 'verified' && !!row.mollie_access_token && !!row.mollie_organization_id
}

/** The restaurant's switches that offer a guest an online payment. */
export type OnlinePaymentSwitches = {
  service_takeaway_enabled?: boolean | null
  service_qr_enabled?: boolean | null
  qr_pay_now_enabled?: boolean | null
  noshow_prepaid_enabled?: boolean | null
}

/** Takeaway (always paid online), QR "pay now", or booking deposits switched on. */
export function onlinePaymentSwitchedOn(row: OnlinePaymentSwitches): boolean {
  return (
    !!row.service_takeaway_enabled ||
    (!!row.service_qr_enabled && !!row.qr_pay_now_enabled) ||
    !!row.noshow_prepaid_enabled
  )
}

/** Online payment is offered but cannot work: the dashboard shows the "Mollie broken" alert. */
export function onlinePaymentMisconfigured(row: OnlinePaymentSwitches & MollieConnectionFields): boolean {
  return onlinePaymentSwitchedOn(row) && !canTakeOnlinePayments(row)
}
