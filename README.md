# Shiksha Na Ruke — Next.js + Razorpay

Education campaign for Akhil Bhartiya Gramodyog Seva Sansthan (ABGSS), Bahraich. The original Hindi content, responsive design, photographs and historical-report qualifications are preserved.

## Development

Use Node.js 20.9+:

```powershell
npm install
npm run dev
```

Open http://localhost:3000. For production mode:

```powershell
npm test
npm run build
npm run check
npm run check:payments
npm start
```

## Structure

- `src/app/page.jsx`: page composition, with 15 section components.
- `src/app/layout.jsx`: Hindi document, metadata and fonts.
- `src/app/globals.css`: preserved responsive styles.
- `src/components/sections/`: Hero, Mission, OurWork, Approach, Support, GirlsEducation, Impact, Stories, Gallery, Donate, Transparency, About, Faq and Closing, plus TrustBar.
- `src/components/Header.jsx`: mobile navigation, scroll state and keyboard controls.
- `src/components/DonationForm.jsx`: React amount selection and Razorpay checkout.
- `src/app/api/donations/`: server order creation and payment verification.
- `src/lib/`: payment validation, HMAC verification and request guards.
- `public/assets/`: original images.
- `legacy/`: original static source and previous build, retained for reference.

Only interactive controls use client components. Presentation sections render on the server. `build.mjs` now delegates to Next.js instead of copying HTML into dist.

## Payments

Credentials are in ignored `.env`; the secret is server-only. Restart the server after changing credentials. Live keys enable real charges when a visitor completes checkout. Shared keys should be rotated before launch. Test mode requires a matching Razorpay test key pair.

One-time contributions support ₹50–₹1,00,000. The server creates INR orders and verifies signature, order association, amount, currency, campaign and captured status. Pending verification can be retried without another payment. Monthly subscriptions and automatic tax receipts are not implemented. Razorpay is authoritative for status; orders, verified payments and donation acknowledgements are also stored in the shared ABGSS MongoDB database. The main admin provides campaign-specific payment tabs and report downloads; see [shared payment setup](docs/shared-payments.md).

See [payment operations](docs/razorpay.md) for automatic capture, reconciliation and hosting settings. Automated tests mock the provider and make no real payment requests. A sandbox checkout still needs to be completed before live launch.

## Hosting

Use a host supporting Next.js Node API routes, with HTTPS and environment secrets. Set `APP_ORIGIN` and `NEXT_PUBLIC_SITE_URL` to the exact real website origin. The retained `.openai/hosting.json` describes the previous static deployment and must be adapted before using that workflow; its old dist output is now under legacy. This migration does not publish or change the previously hosted site.

Report downloads remain unpublished as in the original page. Historical reach figures retain their original year and overlap qualifications. No new tax-benefit or foreign-donation eligibility claims have been added.

Hosting mapping: this project uses `https://neki-ki-deewar.abgss.org`. The Neki project uses `https://bhukhon-ko-bhojan.abgss.org`. Configure the respective origin in each project; admin records keep their original project source labels.
