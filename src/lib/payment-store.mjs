import { MongoClient } from 'mongodb';
import { razorpay, PaymentError } from './razorpay.mjs';
import { recordOrder, reconcilePayment } from './payment-ledger.mjs';

const SOURCE = 'shiksha-na-ruke';
const state = globalThis;
export async function connection() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new PaymentError('Donation recording is temporarily unavailable. Please contact the team.', 503);
  state.abgssPaymentMongo ??= new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 }).connect().catch(error => {
    state.abgssPaymentMongo = undefined;
    throw error;
  });
  const client = await state.abgssPaymentMongo;
  return { client, db: client.db(process.env.MONGODB_DB || 'abgss') };
}
function mode() {
  const key = process.env.RAZORPAY_KEY_ID?.trim();
  if (key?.startsWith('rzp_live_')) return 'live';
  if (key?.startsWith('rzp_test_')) return 'test';
  throw new PaymentError('Online donations are temporarily unavailable.', 503);
}
async function durable(work) {
  try { return await work(await connection()); }
  catch (error) {
    if (error instanceof PaymentError) throw error;
    // Never expose Atlas connection strings, database errors, or donor details.
    throw new PaymentError('Unable to record the donation. If money was debited, please contact the team with your payment ID.', 503);
  }
}
export async function saveDonationOrder(order, donor) {
  return durable(({ db }) => recordOrder(db, SOURCE, order, mode(), undefined, null, donor));
}
export async function saveVerifiedDonation(orderId, paymentId) {
  return durable(async ({ db, client }) => {
    const settings = (await db.collection('siteSettings').findOne({ key: 'main' }))?.value;
    // The main admin setup seeds these issuer details in the shared database.
    if (!settings?.name) throw new PaymentError('Donation receipt settings are unavailable. Please contact the team.', 503);
    return reconcilePayment({ db, client, sourceId: SOURCE, orderId, paymentId,
      provider: razorpay, mode: mode(), issuer: settings });
  });
}
