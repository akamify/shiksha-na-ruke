import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

import { DEFAULT_MIN_DONATION_RUPEES } from './donation-limits.mjs';

export const MIN_PAISE = DEFAULT_MIN_DONATION_RUPEES * 100;
export const MAX_PAISE = 10_000_000; // ₹1,00,000 per contribution.
const CAMPAIGN = 'shiksha-na-ruke';

export class PaymentError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function credentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret) throw new PaymentError('Online donations are temporarily unavailable. Please contact the team.', 503);
  return { keyId, secret };
}

export function validateAmount(amount, minimumRupees = DEFAULT_MIN_DONATION_RUPEES) {
  if (!Number.isSafeInteger(amount) || amount < minimumRupees * 100 || amount > MAX_PAISE) {
    throw new PaymentError(`Please choose an amount between ₹${minimumRupees.toLocaleString("en-IN")} and ₹1,00,000, with at most two decimal places.`);
  }
  return amount;
}

function hmac(value) {
  return createHmac('sha256', credentials().secret).update(value).digest('hex');
}

function equalHex(expected, actual) {
  return typeof actual === 'string' && /^[a-f0-9]{64}$/i.test(actual) &&
    timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(actual, 'hex'));
}

// A signed, expiring reference binds verification to an order issued by this
// server, without depending on process memory or trusting a client order ID.
export function signOrder(order, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({
    id: order.id, amount: order.amount, currency: 'INR', expires: now + 24 * 60 * 60 * 1000,
  })).toString('base64url');
  return `${payload}.${hmac(`shiksha-donation-order:${payload}`)}`;
}

export function readOrder(token, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 2048) throw new PaymentError('Invalid donation reference.');
  const [payload, signature, extra] = token.split('.');
  if (!payload || extra !== undefined || !equalHex(hmac(`shiksha-donation-order:${payload}`), signature)) {
    throw new PaymentError('Invalid donation reference.');
  }
  let order;
  try { order = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); }
  catch { throw new PaymentError('Invalid donation reference.'); }
  if (!order || !/^order_[A-Za-z0-9]+$/.test(order.id) || order.currency !== 'INR' || !Number.isFinite(order.expires) || order.expires < now || !Number.isSafeInteger(order.amount) || order.amount < 100 || order.amount > MAX_PAISE) {
    throw new PaymentError('Donation reference expired or invalid. Please contact the team with your payment ID.');
  }
  return order;
}

export async function razorpay(path, body) {
  const { keyId, secret } = credentials();
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString('base64')}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store', signal: AbortSignal.timeout(15000),
    });
  } catch { throw new PaymentError('Unable to reach the payment provider. Please try again shortly.', 502); }
  if (!response.ok) {
    // Never expose upstream authentication details or raw errors to the client.
    throw new PaymentError('The payment provider could not complete this request. Please contact the team if money was debited.', 502);
  }
  try { return await response.json(); }
  catch { throw new PaymentError('Invalid response from the payment provider.', 502); }
}

export async function createDonationOrder(amount, minimumRupees = DEFAULT_MIN_DONATION_RUPEES) {
  validateAmount(amount, minimumRupees);
  const order = await razorpay('orders', {
    amount, currency: 'INR', receipt: `snr_${randomUUID().replaceAll('-', '')}`,
    partial_payment: false, notes: { campaign: CAMPAIGN },
  });
  if (!order || !/^order_[A-Za-z0-9]+$/.test(order.id) || order.amount !== amount || order.currency !== 'INR') {
    throw new PaymentError('Unable to prepare donation checkout.', 502);
  }
  return { keyId: credentials().keyId, orderId: order.id, amount, currency: 'INR', orderToken: signOrder(order) };
}

export async function verifyDonation(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new PaymentError('Invalid payment reference.');
  const order = readOrder(input.orderToken);
  const paymentId = input.razorpay_payment_id;
  if (input.razorpay_order_id !== order.id || typeof paymentId !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(paymentId)) {
    throw new PaymentError('Invalid payment reference.');
  }
  if (!equalHex(hmac(`${order.id}|${paymentId}`), input.razorpay_signature)) {
    throw new PaymentError('Payment signature verification failed.');
  }
  const [payment, remoteOrder] = await Promise.all([
    razorpay(`payments/${paymentId}`), razorpay(`orders/${order.id}`),
  ]);
  if (!payment || !remoteOrder || payment.id !== paymentId || payment.order_id !== order.id || payment.amount !== order.amount || payment.currency !== 'INR' ||
      remoteOrder.id !== order.id || remoteOrder.amount !== order.amount || remoteOrder.currency !== 'INR' || remoteOrder.notes?.campaign !== CAMPAIGN) {
    throw new PaymentError('Payment details do not match this donation.');
  }
  if (payment.amount_refunded > 0 || payment.refund_status === 'partial' || payment.refund_status === 'full') {
    throw new PaymentError('This payment has a refund. Please contact the team with your payment ID.', 409);
  }
  if (payment.status === 'captured' && remoteOrder.status === 'paid' && remoteOrder.amount_paid === order.amount) {
    return { status: 'paid', paymentId, amount: order.amount, currency: 'INR' };
  }
  if (payment.status === 'authorized' || payment.status === 'captured') {
    return { status: 'pending', paymentId, amount: order.amount, currency: 'INR' };
  }
  throw new PaymentError('Payment has not completed. Please check its status with the team before trying again.', 409);
}
