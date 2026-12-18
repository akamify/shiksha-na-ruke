import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3122'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, MONGODB_URI: '', APP_ORIGIN: 'http://127.0.0.1:3122' } });
let output = '';
server.stdout.on('data', chunk => { output += chunk; });
server.stderr.on('data', chunk => { output += chunk; });
const base = 'http://127.0.0.1:3122';
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) throw new Error(output);
    try {
      const response = await fetch(base);
      if (response.ok) { ready = true; break; }
    } catch { /* Wait briefly for the production server to start. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.ok(ready, output || 'Server did not become ready');
  const html = await (await fetch(base)).text();
  assert.ok(html.includes('donation-card'), 'Donation form missing');
  for (const asset of ['/assets/abgss-logo.png', '/assets/school-outreach.jpg']) {
    assert.equal((await fetch(base + asset)).status, 200, `Asset failed: ${asset}`);
  }
  assert.equal((await fetch(base + '/missing-page')).status, 404);
  // Reject invalid requests locally; never create an actual Razorpay order.
  const post = (path, body, origin = base) => fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body),
  });
  assert.equal((await post('/api/donations/orders', { amount: 4999, donor: { name: 'Test Donor', email: 'donor@example.test' } })).status, 400);
  assert.equal((await post('/api/donations/orders', { amount: 50000 }, 'https://other.example')).status, 403);
  assert.equal((await post('/api/donations/verify', { orderToken: 'invalid' })).status, 400);
  console.log('Production HTTP checks passed: homepage, assets, 404, amount validation, origin rejection and forged-reference rejection. No provider requests were made.');
} finally {
  server.kill();
}
