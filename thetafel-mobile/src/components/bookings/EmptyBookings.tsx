import { Card, EmptyState } from '@/components/composite';
import { useT } from '@/i18n';

type Props = {
  onWalkIn: () => void;
};

export function EmptyBookings({ onWalkIn }: Props) {
  const { t } = useT();
  return (
    <Card>
      <EmptyState
        title={t("empty.noBookingsForDay")}
        description="When guests reserve, they'll appear here. You can also add a walk-in."
        actionLabel="Add walk-in"
        onAction={onWalkIn}
      />
    </Card>
  );
}
