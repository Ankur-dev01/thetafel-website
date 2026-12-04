import { useTranslation } from 'react-i18next';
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

export function OrderStatusChip({ status, locale }: Props) {
  const { i18n } = useTranslation();
  // APP-12: default to the app language (was hard 'en' -> "CONFIRMED" in Dutch mode).
  const lang: 'nl' | 'en' = locale ?? (i18n.language?.startsWith('en') ? 'en' : 'nl');
  return <StatusChip status={MAP[status]} label={ORDER_STATUS_LABELS[status][lang]} />;
}
