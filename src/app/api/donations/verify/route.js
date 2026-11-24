import { saveVerifiedDonation } from '../../../../lib/payment-store.mjs';
import { verifyDonation } from '../../../../lib/razorpay.mjs';
import { readPaymentRequest, paymentResponse, paymentFailure } from '../../../../lib/payment-request.mjs';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const input = await readPaymentRequest(request, 'verify');
    const result = await verifyDonation(input);
    await saveVerifiedDonation(input.razorpay_order_id, result.paymentId);
    return paymentResponse(result);
  } catch (error) { return paymentFailure(error); }
}
