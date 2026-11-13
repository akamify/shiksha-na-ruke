# Razorpay donation checkout

The donation form uses Razorpay Standard Checkout with server-side Orders API calls and signature verification. No extra SDK dependency is needed: server requests use Node's fetch and HMAC uses node:crypto.

## Credentials

Set these server environment variables in `.env` for development and in your hosting provider's secret settings for deployment:

```dotenv
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
APP_ORIGIN=https://your-domain.com
```

Never add a NEXT_PUBLIC_ prefix to the secret. `.env` is ignored by Git. Set APP_ORIGIN to the exact public origin (no trailing slash) on deployment; omit it for local development. Restart the Next.js server after changing credentials. The provided live credentials were configured locally; replace them with freshly generated credentials because they were shared in chat. API credentials must belong to the intended recipient's Razorpay account.

Use a matching test key pair for sandbox testing. Using live keys enables real charges when a visitor completes checkout. No live transaction was performed during development.

## Flow

1. `POST /api/donations/orders` accepts an integer amount in paise, from 100 to 10,000,000 (₹1–₹1,00,000), and creates an INR order with a campaign note.
2. The server returns the public key ID, order details and an HMAC-signed order reference valid for 24 hours. The secret never goes to the browser.
3. Checkout collects payment details directly through Razorpay. The page prevents duplicate clicks while checkout is active.
4. `POST /api/donations/verify` validates the server-issued order reference and Razorpay signature, then fetches the payment and order from Razorpay. Amount, currency, order association and campaign must match. Success requires a captured payment and a paid order.
5. Authorized or not-yet-settled order status displays as pending. Verification failures can be retried with **Check payment status** without starting another payment. The callback reference is retained in the same browser tab's session storage so a reload can recover it.

## Deployment and operations

- Use a Next.js Node server deployment with HTTPS. The previous static Sites/dist deployment cannot run these API routes; use a Node-capable host.
- Configure automatic payment capture in the Razorpay Dashboard, or maintain an appropriate manual-capture process. This application verifies capture; it does not capture authorized payments itself.
- Enable the required payment methods and complete Razorpay's account/domain activation requirements. Real checkout availability depends on the merchant account.
- Razorpay is the durable source of payment records. This app has no separate donation database, webhook consumer, automatic receipt email, or tax receipt generation. Reconcile missed/late callbacks and donor enquiries in the Razorpay Dashboard using the payment ID and campaign/order reference. The success message is an acknowledgement, not a tax receipt.
- The API has a small per-instance request limiter. A public deployment should also use an edge/shared rate limiter. Its proxy must overwrite untrusted x-forwarded-for values. Keep the public request origin intact through the reverse proxy.
- If the tab closes before checkout returns, or the reference expires, use the Razorpay Dashboard for reconciliation. Do not ask the donor to pay again before checking a debit.
- Future database/receipt automation should use signature-verified webhooks and unique provider event/payment IDs for idempotent processing. No webhook endpoint is currently advertised or required by this implementation.

## Verification

```powershell
npm test
npm run build
npm run check
npm run check:payments
node scripts/smoke-test.mjs
```

Automated tests use dummy keys and mocked provider responses only. They cover amount bounds, order/signature tampering, expiry, captured/pending/failed/refunded states, mismatched payment details, safe error messages, request size/origin validation and rate limits. Complete a sandbox checkout with test credentials before deploying live donations.

References: [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps), [Create an order](https://razorpay.com/docs/api/orders/create), [Fetch a payment](https://razorpay.com/docs/api/payments/fetch-with-id).
