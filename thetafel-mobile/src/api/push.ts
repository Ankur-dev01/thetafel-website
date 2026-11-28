// Contract §5.1 — register / unregister an Expo push token for the
// current staff member. Both calls take JSON, return JSON, and are
// callable by every active staff role. Callers log errors and continue;
// push setup must never block login or logout.

import { apiRequest } from './client';

export type PushPlatform = 'ios' | 'android';
export type PushTokenAck = { ok: true };

export function registerPushToken(
  expo_token: string,
  platform: PushPlatform,
): Promise<PushTokenAck> {
  return apiRequest<PushTokenAck>('/api/dashboard/push-token', {
    method: 'POST',
    body: { expo_token, platform },
  });
}

export function unregisterPushToken(expo_token: string): Promise<PushTokenAck> {
  // The DELETE needs a JSON body (contract §5.1); apiRequest accepts a
  // body on any method, so we call it directly rather than through the
  // typed `api.delete` helper which drops bodies by design.
  return apiRequest<PushTokenAck>('/api/dashboard/push-token', {
    method: 'DELETE',
    body: { expo_token },
  });
}
