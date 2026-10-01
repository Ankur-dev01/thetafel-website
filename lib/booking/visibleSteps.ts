// lib/booking/visibleSteps.ts
//
// Pure helper: which raw step IDs (1..6) are visible to the current user
// given the draft and config?
//
// R1 = date+party (always)
// R2 = slot picker (always)
// R3 = zone picker (when guestZoneChoiceEnabled AND >1 zones at picked slot)
// R4 = guest details (always)
// R5 = (retired) the deposit is now paid from the review step, see StepR6
// R6 = review (always) — also hosts the deposit amount + pay buttons when
//      a deposit is required
//
// Order is monotonically increasing.

import type { BookingConfig, BookingDraft } from './types';

export function computeVisibleSteps(draft: BookingDraft, config: BookingConfig): number[] {
  const steps: number[] = [1, 2];

  if (config.guestZoneChoiceEnabled && draft.selectedSlotZoneIds.length > 1) {
    steps.push(3);
  }

  steps.push(4);

  steps.push(6);
  return steps;
}
