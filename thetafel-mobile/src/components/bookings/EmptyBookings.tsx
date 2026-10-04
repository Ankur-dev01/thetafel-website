import { Card, EmptyState } from '@/components/composite';

type Props = {
  onWalkIn: () => void;
};

export function EmptyBookings({ onWalkIn }: Props) {
  return (
    <Card>
      <EmptyState
        title="No bookings for this day"
        description="When guests reserve, they'll appear here. You can also add a walk-in."
        actionLabel="Add walk-in"
        onAction={onWalkIn}
      />
    </Card>
  );
}
