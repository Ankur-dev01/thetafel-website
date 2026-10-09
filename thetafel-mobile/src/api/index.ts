export { api, apiRequest, isApiConfigured, TafelApiError } from './client';
export type { TafelApiErrorKind, TafelRequestInit } from './client';
export { getHealth, getToday } from './dashboard';
export type {
  HealthResponse,
  TodayResponse,
  TodayPayload,
  TodayBooking,
  TodayBookingStatus,
  TodayBookingSource,
  TodayOrder,
  TodayOrderStatus,
  DashboardAlert,
  DashboardAlertId,
  DashboardAlertTone,
} from './dashboard';
export { getMollieStatus } from './settings';
export { pauseRestaurant, resumeRestaurant } from './restaurant';
export { getTables } from './tables';
export type { TableRow, TablesResponse } from './tables';
export type { MollieStatusResponse } from './settings';
export { getMe, isDeactivatedError, isForbiddenError } from './me';
export type {
  MeBillingStatus,
  MeCan,
  MeCanKey,
  MeLocale,
  MePauseReason,
  MeResponse,
  MeRestaurant,
  MeRole,
  MeSettingsRow,
  MeTab,
  MeTier,
  MeUser,
} from './me';
