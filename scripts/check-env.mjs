import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('@next/env').loadEnvConfig(process.cwd());
const packageName = require('../package.json').name;
const needsEnquiry = packageName === 'neki-ki-deewar';
const required = ['MONGODB_URI', 'MONGODB_DB', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'APP_ORIGIN', 'NEXT_PUBLIC_SITE_URL', ...(needsEnquiry ? ['BREVO_SMTP_LOGIN', 'BREVO_SMTP_KEY', 'BREVO_SENDER_EMAIL'] : [])];
let failed = false;
for (const key of required) {
  const present = Boolean(process.env[key]?.trim());
  console.log(`${key}: ${present ? 'present' : 'MISSING'}`);
  if (!present) failed = true;
}
for (const key of ['APP_ORIGIN', 'NEXT_PUBLIC_SITE_URL']) {
  try {
    const value = process.env[key]?.trim(), url = new URL(value);
    if (url.protocol !== 'https:' || url.origin !== value || url.username || url.password) throw new Error();
  } catch { console.error(`${key}: set an exact public HTTPS origin, without path or trailing slash.`); failed = true; }
}
if (process.env.APP_ORIGIN !== process.env.NEXT_PUBLIC_SITE_URL) { console.error('APP_ORIGIN and NEXT_PUBLIC_SITE_URL must match this deployment.'); failed = true; }
if (needsEnquiry && !process.env.CONTACT_RECIPIENT_EMAIL?.trim()) console.log('CONTACT_RECIPIENT_EMAIL: absent; configure the admin enquiry recipient or a fallback inbox.');
console.log('Presence/format check only. No database, payment or SMTP requests were made.');
process.exitCode = failed ? 1 : 0;
