// lib/fees/createOrderPayment.ts
//
// The shared payment-creation path for orders paid online through The Tafel (takeaway, QR pay-now,
// later self-delivery). Computes the platform fee from the SERVER-side order base, sends it to
// Mollie as an application fee and writes the ledger row. Deposits and pay-at-table never call this.

import 'server-only';
import {
  createConnectedPayment,
  type CreateConnectedPaymentInput,
  type CreateConnectedPaymentResult,
} from '@/lib/mollie/createConnectedPayment';
import { createSupabaseServerClientAdmin } from '@/lib/supabase/server';
import { calculatePlatformFee } from './calculate';
import { recordFeeAtCreation, recordFeeSkipped } from './ledger';

export type CreateOrderPaymentInput = Omit<CreateConnectedPaymentInput, 'applicationFee'> & {
  paymentIntentId: string;
  orderId: string;
  orderRef: string;
  /** Food and drink incl. VAT, from the server-side order. Excludes delivery fee and tip. */
  baseCents: number;
};

export async function createOrderPayment(
  input: CreateOrderPaymentInput,
): Promise<CreateConnectedPaymentResult> {
  const { paymentIntentId, orderId, orderRef, baseCents, ...paymentInput } = input;
  const calc = calculatePlatformFee(baseCents, input.amountCents);

  const result = await createConnectedPayment({
    ...paymentInput,
    ...(calc.ok
      ? {
          applicationFee: {
            cents: calc.totalFeeCents,
            description: `The Tafel 5% — ${orderRef}`,
          },
        }
      : {}),
  });
  if (!result.ok) return result;

  try {
    const admin = await createSupabaseServerClientAdmin();
    if (calc.ok) {
      await recordFeeAtCreation(admin, {
        restaurantId: input.restaurantId,
        paymentIntentId,
        orderId,
        molliePaymentId: result.molliePaymentId,
        calc,
        currency: input.currency,
        applicationFeeSent: result.applicationFeeSent,
      });
    } else {
      await recordFeeSkipped(admin, {
        restaurantId: input.restaurantId,
        paymentIntentId,
        orderId,
        molliePaymentId: result.molliePaymentId,
        calc,
        currency: input.currency,
      });
    }
  } catch (err) {
    // The payment exists at Mollie; a ledger hiccup must not fail the guest's checkout.
    console.error('[fees] ledger write failed', err instanceof Error ? err.message : err);
  }
  return result;
}
