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
        description={t('empty_more.bookingsDayDesc')}
        actionLabel={t('empty_more.addWalkIn')}
        onAction={onWalkIn}
      />
    </Card>
  );
}
