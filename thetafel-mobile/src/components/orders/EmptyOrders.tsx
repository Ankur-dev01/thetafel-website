import { Card, EmptyState } from '@/components/composite';

type Props = {
  title?: string;
  description?: string;
};

export function EmptyOrders({ title, description }: Props) {
  return (
    <Card>
      <EmptyState
        title={title ?? 'No orders right now'}
        description={
          description ??
          'Orders will appear here the moment guests place them. Pull to refresh, or wait for the next poll.'
        }
      />
    </Card>
  );
}
