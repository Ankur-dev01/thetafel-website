// Restaurant pause / resume (contract §5 Identity).
//
// Both calls take an empty body and gate on `restaurant.pause` /
// `restaurant.resume` (surfaced as `me.can.pause_restaurant`). The caller
// should refresh `/me` after either so the Today banners pick up the new
// state.

import { api } from './client';

export function pauseRestaurant(): Promise<void> {
  return api.post<void>('/api/dashboard/restaurant/pause');
}

export function resumeRestaurant(): Promise<void> {
  return api.post<void>('/api/dashboard/restaurant/resume');
}
