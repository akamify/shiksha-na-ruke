import { saveDonationOrder } from '../../../../lib/payment-store.mjs';
import { createDonationOrder } from '../../../../lib/razorpay.mjs';
import { readPaymentRequest, paymentResponse, paymentFailure } from '../../../../lib/payment-request.mjs';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const { amount } = await readPaymentRequest(request, 'order');
    const order = await createDonationOrder(amount);
    await saveDonationOrder(order);
    return paymentResponse(order);
  } catch (error) { return paymentFailure(error); }
}
