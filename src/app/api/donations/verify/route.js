import { verifyDonation } from '../../../../lib/razorpay.mjs';
import { readPaymentRequest, paymentResponse, paymentFailure } from '../../../../lib/payment-request.mjs';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const input = await readPaymentRequest(request, 'verify');
    return paymentResponse(await verifyDonation(input));
  } catch (error) { return paymentFailure(error); }
}
