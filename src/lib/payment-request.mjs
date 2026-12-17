import { PaymentError } from './razorpay.mjs';

const windows = new Map();

export async function readPaymentRequest(request, action) {
  // Browser requests must come from this site; no cross-origin payment API.
  const originHeader = request.headers.get('origin');
  let origin;
  try { origin = new URL(originHeader); }
  catch { throw new PaymentError('Request origin is not allowed.', 403); }
  // Next.js can expose an internal localhost URL even for a public request.
  // Host is the browser's destination; never trust a forwarded host here.
  const host = request.headers.get('host') || new URL(request.url).host;
  const localDevelopment = process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname) && origin.host === host;
  const configured = process.env.APP_ORIGIN?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const expected = configured || (process.env.NODE_ENV === 'production' ? 'https://neki-ki-deewar.abgss.org' : undefined);
  const allowed = localDevelopment || (expected
    ? origin.origin === expected.replace(/\/$/, '')
    : origin.host === host);
  if (!allowed || !['http:', 'https:'].includes(origin.protocol) || originHeader !== origin.origin) {
    throw new PaymentError('Request origin is not allowed.', 403);
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new PaymentError('Expected JSON request.', 415);

  // Best-effort per-instance protection. Use an edge/shared limiter at deployment.
  const now = Date.now();
  for (const [key, value] of windows) if (value.expires < now) windows.delete(key);
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const key = `${action}:${ip}`;
  const window = windows.get(key) || { count: 0, expires: now + 60_000 };
  if (++window.count > (action === 'order' ? 10 : 30)) throw new PaymentError('Too many requests. Please wait a minute.', 429);
  windows.set(key, window);

  const reader = request.body?.getReader();
  if (!reader) throw new PaymentError('Missing request body.');
  const chunks = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) { await reader.cancel(); throw new PaymentError('Request is too large.', 413); }
    chunks.push(value);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new PaymentError('Invalid JSON request.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new PaymentError('Invalid request body.');
  return data;
}

export function paymentResponse(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function paymentFailure(error) {
  return paymentResponse({ error: error instanceof PaymentError ? error.message : 'Unable to process the payment request. Please contact the team.' }, error instanceof PaymentError ? error.status : 500);
}
