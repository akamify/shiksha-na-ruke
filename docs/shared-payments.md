# Shared ABGSS payment records

This landing uses the same MongoDB database and the same Razorpay merchant/key pair as the main ABGSS application. Set `MONGODB_URI`, `MONGODB_DB`, `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on the hosting server. `APP_ORIGIN` must be this landing's own public origin. Use Atlas or another replica set; transaction support and index-creation privileges are required. Run the main admin setup first to seed receipt issuer settings.

Orders are recorded before checkout opens. Verified payments and captured-payment receipts are persisted in this landing's own Orders/Payments/Receipts collections in the shared database. Configuration or storage failure prevents a success response. Test and live records remain separate.

Configure the merchant's central webhook at `https://abgss.org/api/donations/webhook`, with its secret in the main app. Subscribe to `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid` and `refund.processed`. The main webhook routes each tracked order to its landing collections and recovers missed checkout callbacks. No separate landing admin is created.

Manage records at `https://abgss.org/admin/payments` using the landing tabs, search/status/date filters, receipt PDFs and provider refresh. `/admin/reports` exports monthly/yearly CSV and PDF records for each landing or all websites. Receipt numbering and issuer settings are shared; receipts are donation acknowledgements, not tax certificates. Older provider records are not automatically imported.

See `ngofoundation/docs/landing-payments.md` in the workspace for the full collection map, deployment and verification instructions. The shared `payment-sources.mjs` and `payment-ledger.mjs` copies are maintained from the main project using `node scripts/sync-payment-ledger.mjs --write`. Never commit `.env` or provider secrets.

New receipts queue an email job in the shared `receiptEmails` collection. The main deployment supplies Brevo, the editable template and the worker/central webhook. This landing does not need SMTP credentials. Deploy both updated landing code and the main app to enable this flow.

Confirmed hosting origin: `https://neki-ki-deewar.abgss.org` for this Shiksha project. Its admin payment source remains Shiksha Na Ruke. This project has no submitted enquiry form, so SMTP credentials are not required here.
