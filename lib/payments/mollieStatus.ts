// lib/payments/mollieStatus.ts
//
// Pure mapping from a Mollie payment status to the payment_intents status we
// store. Anything still in flight (open, pending, authorized) maps to null:
// leave the intent as 'pending' and keep polling / waiting for the webhook.

export type FinalIntentStatus = 'paid' | 'failed' | 'cancelled';

export function mapMollieStatusToIntentStatus(mollieStatus: string): FinalIntentStatus | null {
  switch (mollieStatus) {
    case 'paid':
      return 'paid';
    case 'failed':
    case 'expired':
      return 'failed';
    case 'canceled':
      return 'cancelled';
    default:
      return null;
  }
}
