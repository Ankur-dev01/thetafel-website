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
    <div>
      <h2
        className="text-[14px] text-muted mb-2 font-semibold"
      >
        {t(groupKey)}
      </h2>
      <div className="flex flex-col gap-2.5">
        {bookings.map((booking) => (
          <BookingRow key={booking.id} booking={booking} />
        ))}
      </div>
    </div>
  );
}
