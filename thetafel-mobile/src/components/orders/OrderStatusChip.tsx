import { StatusChip, type Status } from '@/components/primitives';
import { ORDER_STATUS_LABELS, type OrderStatus } from '@/lib/orders/types';

const MAP: Record<OrderStatus, Status> = {
  pending: 'pending',
  confirmed: 'confirmed',
  preparing: 'in-progress',
  ready: 'ready',
  served: 'seated',
  completed: 'completed',
  cancelled: 'cancelled',
  refunded: 'cancelled',
};

type Props = {
  status: OrderStatus;
  locale?: 'nl' | 'en';
};

export function OrderStatusChip({ status, locale = 'en' }: Props) {
  return <StatusChip status={MAP[status]} label={ORDER_STATUS_LABELS[status][locale]} />;
}
