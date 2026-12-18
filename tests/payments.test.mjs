import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createDonationOrder, verifyDonation, signOrder, readOrder, validateAmount } from '../src/lib/razorpay.mjs';
import { readPaymentRequest, paymentFailure } from '../src/lib/payment-request.mjs';

const originalFetch = globalThis.fetch;
const originalKey = process.env.RAZORPAY_KEY_ID;
const originalSecret = process.env.RAZORPAY_KEY_SECRET;
const originalOrigin = process.env.APP_ORIGIN;
const secret = 'automated-tests-only-not-a-real-key';
const order = { id: 'order_Test123', amount: 50000, currency: 'INR', status: 'paid', amount_paid: 50000, notes: { campaign: 'shiksha-na-ruke' } };
const payment = { id: 'pay_Test123', order_id: order.id, amount: order.amount, currency: 'INR', status: 'captured' };

test('partial refunds must not be acknowledged as a full donation', async () => {
  provider({ amount_refunded: 100, refund_status: 'partial' });
  await assert.rejects(verifyDonation(callback()), /refund/);
});

test('null provider responses and invalid verification bodies fail safely', async () => {
  globalThis.fetch = async () => Response.json(null);
  await assert.rejects(createDonationOrder(50000), /prepare donation/);
  await assert.rejects(verifyDonation(callback()), /do not match/);
  await assert.rejects(verifyDonation(null), /Invalid payment/);
});

beforeEach(() => {
  process.env.RAZORPAY_KEY_ID = 'rzp_test_automated';
  process.env.RAZORPAY_KEY_SECRET = secret;
  delete process.env.APP_ORIGIN;
  // Fail closed: tests must never call the real gateway.
  globalThis.fetch = async () => { throw new Error('Unexpected network call'); };
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.RAZORPAY_KEY_ID;
  else process.env.RAZORPAY_KEY_ID = originalKey;
  if (originalSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
  else process.env.RAZORPAY_KEY_SECRET = originalSecret;
  if (originalOrigin === undefined) delete process.env.APP_ORIGIN;
  else process.env.APP_ORIGIN = originalOrigin;
});

function callback(overrides = {}) {
  return {
    orderToken: signOrder(order), razorpay_order_id: order.id, razorpay_payment_id: payment.id,
    razorpay_signature: createHmac('sha256', secret).update(`${order.id}|${payment.id}`).digest('hex'),
    ...overrides,
  };
}
function provider(paymentOverrides = {}, orderOverrides = {}) {
  globalThis.fetch = async url => Response.json(url.includes('/payments/') ? { ...payment, ...paymentOverrides } : { ...order, ...orderOverrides });
}

test('amount limits reject invalid and fractional minor units', () => {
  for (const amount of [0, -1, 99, 100.5, 10000001, '50000', null, NaN, Infinity]) assert.throws(() => validateAmount(amount));
  assert.equal(validateAmount(100, 1), 100);
  assert.equal(validateAmount(200, 2), 200);
  assert.throws(() => validateAmount(199, 2));
  assert.throws(() => validateAmount(9999, 100), /₹100/);
  assert.equal(validateAmount(5000), 5000);
  assert.equal(validateAmount(10000000), 10000000);
});

test('order creation sends INR minor units and returns no secret', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.razorpay.com/v1/orders');
    assert.equal(options.method, 'POST');
    const body = JSON.parse(options.body);
    assert.equal(body.amount, 50000);
    assert.equal(body.currency, 'INR');
    assert.equal(body.partial_payment, false);
    assert.equal(body.notes.campaign, 'shiksha-na-ruke');
    assert.ok(body.receipt.length <= 40);
    return Response.json(order);
  };
  const result = await createDonationOrder(50000);
  assert.equal(result.orderId, order.id);
  assert.equal(readOrder(result.orderToken).amount, 50000);
  assert.ok(!JSON.stringify(result).includes(secret));
});

test('signed order rejects tampering and expiry', () => {
  const token = signOrder(order, 1000);
  assert.throws(() => readOrder(token, 1000 + 86400001));
  const [payload, signature] = token.split('.');
  const modified = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url')), amount: 100 })).toString('base64url');
  assert.throws(() => readOrder(`${modified}.${signature}`, 2000));
});

test('forged signature and substituted order are rejected before provider lookup', async () => {
  await assert.rejects(verifyDonation(callback({ razorpay_signature: '0'.repeat(64) })), /signature/);
  await assert.rejects(verifyDonation(callback({ razorpay_order_id: 'order_Other' })), /reference/);
  await assert.rejects(verifyDonation(callback({ razorpay_payment_id: '../payments' })), /reference/);
});

test('captured payment and paid order confirm donation, repeat verification is safe', async () => {
  provider();
  const input = callback();
  assert.equal((await verifyDonation(input)).status, 'paid');
  assert.equal((await verifyDonation(input)).status, 'paid');
});

test('authorized payment stays pending rather than reporting success', async () => {
  provider({ status: 'authorized' }, { status: 'attempted', amount_paid: 0 });
  assert.equal((await verifyDonation(callback())).status, 'pending');
});

test('amount, currency, campaign and payment-order mismatches are rejected', async () => {
  for (const mismatch of [{ amount: 100 }, { currency: 'USD' }, { order_id: 'order_Other' }]) {
    provider(mismatch);
    await assert.rejects(verifyDonation(callback()), /do not match/);
  }
  provider({}, { notes: { campaign: 'another-site' } });
  await assert.rejects(verifyDonation(callback()), /do not match/);
});

test('failed and refunded payments cannot be reported as successful', async () => {
  for (const status of ['failed', 'refunded']) {
    provider({ status });
    await assert.rejects(verifyDonation(callback()), /not completed/);
  }
});

test('provider errors never expose raw credentials or response details', async () => {
  globalThis.fetch = async () => Response.json({ error: { description: secret } }, { status: 401 });
  await assert.rejects(createDonationOrder(50000), error => error.status === 502 && !error.message.includes(secret));
  const response = paymentFailure(new Error(secret));
  assert.ok(!(await response.text()).includes(secret));
});

test('missing credentials fail clearly without contacting provider', async () => {
  delete process.env.RAZORPAY_KEY_SECRET;
  await assert.rejects(createDonationOrder(50000), error => error.status === 503);
});

function request(body, headers = {}) {
  return new Request('https://example.com/api/donations/orders', {
    method: 'POST', headers: { origin: 'https://example.com', 'content-type': 'application/json', ...headers }, body,
  });
}

test('request guard rejects cross-origin, invalid JSON and oversized bodies', async () => {
  await assert.rejects(readPaymentRequest(request('{}', { origin: 'https://other.example' }), 'guard'), error => error.status === 403);
  await assert.rejects(readPaymentRequest(request('{'), 'guard'), /Invalid JSON/);
  await assert.rejects(readPaymentRequest(request('null'), 'guard'), /Invalid request/);
  await assert.rejects(readPaymentRequest(request(JSON.stringify({ text: 'x'.repeat(9000) })), 'guard'), error => error.status === 413);
  assert.deepEqual(await readPaymentRequest(request('{"amount":50000}'), 'guard'), { amount: 50000 });
});

test('order requests are rate limited within the same instance', async () => {
  for (let i = 0; i < 10; i++) await readPaymentRequest(request('{}', { 'x-forwarded-for': 'test-rate-limit' }), 'order');
  await assert.rejects(readPaymentRequest(request('{}', { 'x-forwarded-for': 'test-rate-limit' }), 'order'), error => error.status === 429);
});

test('origin validation supports internal Next URLs and pins deployed origin', async () => {
  const proxied = new Request('http://localhost:3100/api/donations/orders', {
    method: 'POST', headers: { host: 'donate.example', origin: 'https://donate.example', 'content-type': 'application/json' }, body: '{}',
  });
  assert.deepEqual(await readPaymentRequest(proxied, 'proxy'), {});
  process.env.APP_ORIGIN = 'https://donate.example';
  await assert.rejects(readPaymentRequest(request('{}'), 'proxy'), error => error.status === 403);
});

test('production domain configuration does not block matching localhost in development', async () => {
  const originalMode = process.env.NODE_ENV;
  try {
    process.env.APP_ORIGIN = 'https://landing.example';
    process.env.NODE_ENV = 'development';
    const localRequest = () => new Request('http://localhost:3100/api/donations/orders', {
      method: 'POST', headers: { host: 'localhost:3100', origin: 'http://localhost:3100', 'content-type': 'application/json' }, body: '{}',
    });
    assert.deepEqual(await readPaymentRequest(localRequest(), 'local-development'), {});
    process.env.NODE_ENV = 'production';
    await assert.rejects(readPaymentRequest(localRequest(), 'local-production'), error => error.status === 403);
  } finally { if (originalMode === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = originalMode; }
});

test('fifty rupee checkout creates an order for exactly 5000 paise', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.razorpay.com/v1/orders');
    const body = JSON.parse(options.body);
    assert.equal(body.amount, 5000);
    return Response.json({ ...order, amount: 5000 });
  };
  const result = await createDonationOrder(5000);
  assert.equal(result.amount, 5000);
  assert.equal(readOrder(result.orderToken).amount, 5000);
  assert.throws(() => validateAmount(99));
});

test('production checkout pins the campaign domain if APP_ORIGIN is absent', async t => {
  const publicUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const mode = process.env.NODE_ENV;
  t.after(() => {
    if (publicUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = publicUrl;
    if (mode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = mode;
  });
  process.env.NODE_ENV = 'production';
  delete process.env.NEXT_PUBLIC_SITE_URL;
  for (const action of ['order', 'verify']) {
    assert.deepEqual(await readPaymentRequest(request('{}', { origin: 'https://neki-ki-deewar.abgss.org' }), action), {});
    await assert.rejects(readPaymentRequest(request('{}'), action), e => e.status === 403);
  }
  process.env.NEXT_PUBLIC_SITE_URL = 'https://staging.example/';
  assert.deepEqual(await readPaymentRequest(request('{}', { origin: 'https://staging.example' }), 'verify'), {});
});
