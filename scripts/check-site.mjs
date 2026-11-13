import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const html = readFileSync('.next/server/app/index.html', 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
assert.equal((html.match(/<h1\b/g) || []).length, 1);
assert.equal((html.match(/<section\b/g) || []).length, 15);
assert.ok(html.includes('lang="hi"'));
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length);
for (const id of ['main', 'top', 'mission', 'work', 'impact', 'gallery', 'donation-card', 'transparency', 'about', 'faq']) assert.ok(ids.includes(id), `Missing section: ${id}`);
for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), `Broken link: #${id}`);
for (const [, asset] of html.matchAll(/src="(\/assets\/[^"?]+)"/g)) assert.ok(existsSync(`public${asset}`), `Missing asset: ${asset}`);
assert.ok(html.includes('Donate securely with Razorpay'));
assert.ok(!html.includes('Payment integration pending'));
const secrets = new Set([process.env.RAZORPAY_KEY_SECRET, ...['.env', '.env.local', '.env.production', '.env.production.local'].filter(existsSync).map(path => readFileSync(path, 'utf8').match(/^RAZORPAY_KEY_SECRET=(.+)$/m)?.[1].trim())].filter(Boolean));
function scan(path) {
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const file = join(path, entry.name);
    if (entry.isDirectory()) scan(file);
    else {
      const data = readFileSync(file);
      for (const secret of secrets) assert.ok(!data.includes(Buffer.from(secret)), 'Server secret found in public output');
    }
  }
}
scan('.next/static');
scan('public');
for (const secret of secrets) assert.ok(!html.includes(secret), 'Server secret found in HTML');
console.log('Passed: 15 sections, Hindi metadata, unique IDs, anchor links, images, checkout and secret-output checks.');
