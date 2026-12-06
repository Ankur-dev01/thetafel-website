import { useTranslations } from 'next-intl';
import BookingRow from './BookingRow';
import type { DayBooking } from '@/lib/dashboard/bookings/types';
import type { ServiceGroupKey } from '@/lib/dashboard/bookings/types';

type ServiceGroupProps = {
  groupKey: ServiceGroupKey;
  bookings: DayBooking[];
};

export default function ServiceGroup({ groupKey, bookings }: ServiceGroupProps) {
  const t = useTranslations('dashboard.bookings.group');

  if (bookings.length === 0) return null;

  return (
    <section className="rounded-block bg-sheet">
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <h2 className="tf-display text-[30px] md:text-[36px]">{t(groupKey)}</h2>
        <span className="tf-num mb-1 inline-flex h-8 items-center rounded-full bg-ink px-3 text-[13px] text-sheet">
          {bookings.length}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {bookings.map((booking) => (
          <BookingRow key={booking.id} booking={booking} />
        ))}
      </div>
    </section>
  );
}
