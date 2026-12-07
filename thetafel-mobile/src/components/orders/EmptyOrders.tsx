import { Card, EmptyState } from '@/components/composite';
import { useT } from '@/i18n';

type Props = {
  title?: string;
  description?: string;
};

export function EmptyOrders({ title, description }: Props) {
  const { t } = useT();
  return (
    <Card>
      <EmptyState iconName="orders" title={title ?? t('empty.noOrders')} description={description ?? t('orders.emptyDescription')} />
    </Card>
  );
}
