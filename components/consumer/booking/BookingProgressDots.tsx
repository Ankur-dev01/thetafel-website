// components/consumer/booking/BookingProgressDots.tsx
//
// Segmented progress bar: one rounded segment per VISIBLE step. Past and
// current segments fill with brand orange. (File name kept for history; it
// used to be a row of dots.)

import s from './guest.module.css';

interface Props {
  current: number; // 1-indexed
  total: number;
}

export function BookingProgressDots({ current, total }: Props) {
  return (
    <div
      className={s.progressBar}
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
    >
      {Array.from({ length: total }, (_, i) => {
        const idx = i + 1;
        return (
          <span
            key={idx}
            aria-hidden="true"
            className={`${s.progressSeg} ${idx <= current ? s.progressSegDone : ''}`}
          />
        );
      })}
    </div>
  );
}
