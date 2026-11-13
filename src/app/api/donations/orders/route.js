import { createDonationOrder } from '../../../../lib/razorpay.mjs';
import { readPaymentRequest, paymentResponse, paymentFailure } from '../../../../lib/payment-request.mjs';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const { amount } = await readPaymentRequest(request, 'order');
    return paymentResponse(await createDonationOrder(amount));
  } catch (error) { return paymentFailure(error); }
}
