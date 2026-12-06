import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { handleOrderRequest, statuses } from './api.js';
import { checkOwner, checkTurnstile } from './access.js';
import { deliverDue, providerSend } from './notifications.js';
import { previewDatabase } from './preview-db.mjs';
import { artistChoice, beddingSizes, customProducts } from '../content/storefront.mjs';

const origin = 'https://shop.example.test';
const owner = 'owner@example.test';
const path = '/api/custom/requests';
const inspiration = { id: 'gallery-058', src: '/assets/portfolio/t-shirts/ripple.webp', alt: 'Ripple in blue and red.' };
const jpeg = Uint8Array.from([255, 216, 255, 224, 0, 8, 1, 2, 255, 217]);
const publicForm = (requestKey, edits = {}, uploads = []) => {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    name: 'Test Customer', email: 'customer@example.test', phone: '555-010-1234', contact: 'Email',
    design: 'ripple', inspiration: 'gallery-058', product: 'shirt', size: 'M', quantity: '2', colors: 'Blue and green',
    special: 'One for each person.', desiredDate: '2027-05-01', fulfillment: 'Local pickup', payment: 'Venmo', requestKey,
    ...edits,
  })) form.set(key, value);
  for (const upload of uploads) form.append('references', upload);
  return form;
};

async function harness(t) {
  const directory = await mkdtemp(join(tmpdir(), 'tye-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const local = previewDatabase(directory);
  const env = {
    ORDERS_DB: local.database, SITE_ORIGIN: origin, EMAIL_FROM: 'shop@example.test', EMAIL_OWNER_TO: owner,
    ORDER_CATALOG: { products: customProducts, designs: [artistChoice, { id: 'ripple', name: 'Ripple' }], photos: [inspiration] },
    VERIFIED_PAYMENT_DETAILS: JSON.stringify({ Venmo: { verified: true, instructions: 'Private test instruction.' },
      Zelle: { verified: false, instructions: 'Unverified test instruction.' } }),
    ASSETS: { fetch: () => new Response('Owner shell') },
  };
  const jobs = [];
  const config = { demo: true, owner: () => true, send: local.captureEmail };
  const request = async (path, { method = 'GET', body, requestOrigin = origin, services = config } = {}) => {
    const headers = { Origin: requestOrigin };
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    return handleOrderRequest(new Request(origin + path, { method, body, headers }), env,
      { waitUntil: job => jobs.push(job) }, services);
  };
  return { directory, env, config, request, jobs, local };
}

test('request, private attachment, email pair, quote, payment ledger and production updates', async t => {
  const { directory, request, jobs, env } = await harness(t);
  const key = crypto.randomUUID();
  const form = publicForm(key, {}, [new File([jpeg], 'reference.jpg', { type: 'image/jpeg' })]);
  const submitted = await request(path, { method: 'POST', body: form });
  assert.equal(submitted.status, 201);
  const { requestNumber } = await submitted.json();
  assert.match(requestNumber, /^TDH-[0-9A-F]{16}$/);
  const repeat = await request(path, { method: 'POST', body: publicForm(key) });
  assert.equal(repeat.status, 200);
  assert.equal((await repeat.json()).requestNumber, requestNumber);
  await Promise.all(jobs);

  const mail = new DatabaseSync(join(directory, 'orders.sqlite'), { readOnly: true });
  t.after(() => mail.close());
  const messages = mail.prepare('SELECT details FROM preview_mail ORDER BY message_id').all().map(row => JSON.parse(row.details));
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[0].to, ['customer@example.test']);
  assert.equal(messages[0].reply_to, owner);
  assert.match(messages[0].subject, new RegExp(requestNumber));
  assert.deepEqual(messages[1].to, [owner]);
  assert.equal(messages[1].reply_to, 'customer@example.test');
  assert.ok(messages[1].text.includes(origin + inspiration.src));

  const orders = await (await request('/api/owner/orders')).json();
  assert.equal(orders.orders.length, 1);
  const route = '/api/owner/orders/' + requestNumber;
  const { order, paymentDetails } = await (await request(route)).json();
  assert.equal(order.management.status, 'New Request');
  assert.deepEqual(order.details.photo, inspiration);
  assert.equal(order.emails.filter(job => job.sent_at).length, 2);
  assert.deepEqual(paymentDetails, { Venmo: 'Private test instruction.' });
  const photoUrl = route + '/photos/' + order.attachments[0].id;
  const photo = await request(photoUrl);
  assert.equal(photo.headers.get('Content-Type'), 'image/jpeg');
  assert.deepEqual(new Uint8Array(await photo.arrayBuffer()), jpeg);
  assert.equal((await request(photoUrl, { services: {} })).status, 403);

  const quote = { version: 1, status: 'Quote Provided', artwork: 7500, tax: 500, shipping: 1000,
    agreedPayment: 'Venmo', notes: 'Green edge', carrier: '', tracking: '' };
  assert.equal((await request(route, { method: 'POST', body: quote })).status, 200);
  assert.equal((await request(route, { method: 'POST', body: quote })).status, 409);
  const first = { amount: 3000, method: 'Venmo', paymentKey: crypto.randomUUID() };
  await request(route + '/payments', { method: 'POST', body: first });
  await request(route + '/payments', { method: 'POST', body: first });
  const get = async () => (await (await request(route)).json()).order;
  assert.equal((await get()).balance.state, 'Awaiting confirmation');
  assert.equal((await get()).payments.length, 1);
  await request(route + '/payments/' + first.paymentKey + '/confirm', { method: 'POST', body: {} });
  assert.equal((await get()).balance.state, 'Partially paid');
  const second = { amount: 6000, method: 'Venmo', paymentKey: crypto.randomUUID() };
  await request(route + '/payments', { method: 'POST', body: second });
  await request(route + '/payments/' + second.paymentKey + '/confirm', { method: 'POST', body: {} });
  const paid = await get();
  assert.equal(paid.balance.state, 'Paid');
  assert.equal(paid.management.status, 'Quote Provided');
  assert.equal(paid.balance.paid, 9000);
  assert.deepEqual(statuses, ['New Request', 'Contacted', 'Quote Provided', 'Order Confirmed', 'In Production', 'Ready', 'Shipped', 'Completed', 'Cancelled']);
  assert.equal((await request(route, { method: 'POST', body: { ...quote, version: paid.version, status: 'Shipped', carrier: 'USPS', tracking: 'TEST-123' } })).status, 200);
  assert.equal((await get()).management.tracking, 'TEST-123');
  assert.equal((await get()).balance.state, 'Paid');
  assert.equal((await env.ORDERS_DB.prepare('SELECT COUNT(*) AS n FROM order_photos').first()).n, 1);
});

test('rejects cross-origin, bots, mismatched designs, unsupported photos, and failed storage', async t => {
  const { request, env } = await harness(t);
  const key = crypto.randomUUID();
  const submit = (form, overrides) => request(path, { method: 'POST', body: form, ...overrides });
  assert.equal((await submit(publicForm(key), { requestOrigin: 'https://other.example.test' })).status, 403);
  assert.equal((await submit(publicForm(key, { companyWebsite: 'https://spam.example.test' }))).status, 400);
  assert.equal((await submit(publicForm(key, { inspiration: 'wrong-photo' }))).status, 400);
  assert.equal((await submit(publicForm(key, {}, [new File(['<svg/>'], 'fake.png', { type: 'image/png' })]))).status, 400);
  const configuration = await request('/api/custom/config', { services: {} });
  assert.equal((await configuration.json()).enabled, false);
  assert.equal((await request('/owner/index.html', { services: {} })).status, 403);
  assert.equal((await request('/api/owner/orders', { services: {} })).status, 403);
  const realBatch = env.ORDERS_DB.batch;
  env.ORDERS_DB.batch = async () => { throw new Error('test storage failure'); };
  const failed = await submit(publicForm(key));
  assert.equal(failed.status, 503);
  assert.equal((await failed.json()).requestNumber, undefined);
  env.ORDERS_DB.batch = realBatch;
  assert.equal((await env.ORDERS_DB.prepare('SELECT COUNT(*) AS n FROM orders').first()).n, 0);
});

test('failed notification stays queued and retries without duplicating a successful confirmation', async t => {
  const { request, config, jobs, local, env } = await harness(t);
  const failing = { ...config, send: async (message, key) => {
    if (key.endsWith('/owner')) throw new Error('test provider outage');
    return local.captureEmail(message, key);
  } };
  const response = await request(path, { method: 'POST', body: publicForm(crypto.randomUUID()), services: failing });
  assert.equal(response.status, 201);
  const { requestNumber } = await response.json();
  await Promise.all(jobs);
  const get = async () => (await (await request('/api/owner/orders/' + requestNumber)).json()).order.emails;
  const before = await get();
  assert.ok(before.find(item => item.kind === 'customer').sent_at);
  assert.equal(before.find(item => item.kind === 'owner').sent_at, null);
  await env.ORDERS_DB.prepare("UPDATE order_email SET due_at = 0 WHERE kind = 'owner'").run();
  await Promise.all([deliverDue(env, { send: local.captureEmail }), deliverDue(env, { send: local.captureEmail })]);
  const after = await get();
  assert.ok(after.every(item => item.sent_at));
  assert.equal(after.find(item => item.kind === 'customer').attempt, 1);
  assert.equal(after.find(item => item.kind === 'owner').attempt, 2);
});

test('supports only standard bedding sizes and carries collection, design and measurements into the owner email', async t => {
  const { request, env, directory, jobs } = await harness(t);
  const query = (edits, key = crypto.randomUUID()) => request(path, { method: 'POST', body: publicForm(key, edits) });
  assert.deepEqual(beddingSizes, ['California King', 'King', 'Queen', 'Full', 'Twin', 'Twin XL']);
  for (const beddingSize of ['', '64 x 80 inches', 'Custom']) {
    assert.equal((await query({ product: 'bedding', collection: 'complete-set', beddingSize })).status, 400);
  }
  assert.equal((await query({ product: 'bedding', collection: 'individual', beddingSize: 'Queen' })).status, 400);
  const bedding = await query({ product: 'bedding', collection: 'complete-set', beddingSize: 'Queen', design: 'artist-choice' });
  assert.equal(bedding.status, 201);
  const bedId = (await bedding.json()).requestNumber;
  const bed = (await (await request('/api/owner/orders/' + bedId)).json()).order.details;
  assert.equal(bed.size, 'Queen');
  assert.equal(bed.collectionName, 'Complete bedding set');
  assert.equal(bed.designName, 'Leave the design to Andrew');
  assert.deepEqual(bed.photo, inspiration);
  assert.equal(bed.waist, null);

  assert.equal((await query({ product: 'overalls', collection: 'family', waist: '40.1' })).status, 400);
  env.EMAIL_CUSTOMER_CONFIRMATION = 'false';
  const overalls = await query({ product: 'overalls', collection: 'family', size: 'M / L', waist: '38.5', inseam: '31.25' });
  assert.equal(overalls.status, 201);
  const overallId = (await overalls.json()).requestNumber;
  await Promise.all(jobs);
  const over = (await (await request('/api/owner/orders/' + overallId)).json()).order;
  assert.equal(over.details.collectionName, 'Matching family overalls');
  assert.equal(over.details.waist, 38.5);
  assert.equal(over.details.inseam, 31.25);
  assert.deepEqual(over.emails.map(email => email.kind), ['owner']);
  const mail = new DatabaseSync(join(directory, 'orders.sqlite'), { readOnly: true });
  t.after(() => mail.close());
  const original = JSON.parse(mail.prepare('SELECT details FROM preview_mail WHERE message_id = ?')
    .get(`custom-request/${overallId}/owner`).details);
  assert.match(original.text, /Collection: Matching family overalls\nSize: M \/ L\nWaist: 38.5 in\nInseam: 31.25 in/);
  assert.equal(original.reply_to, 'customer@example.test');
});

test('validates Cloudflare Access claims and signature plus Turnstile action and hostname', async () => {
  const issuer = 'https://test.cloudflareaccess.com';
  const audience = 'test-audience';
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: Uint8Array.from([1, 0, 1]), hash: 'SHA-256' };
  const keys = await crypto.subtle.generateKey(algorithm, true, ['sign', 'verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', keys.publicKey), kid: 'test' };
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const jwt = async edits => {
    const input = `${encode({ alg: 'RS256', kid: 'test' })}.${encode({ iss: issuer, aud: [audience], exp: now + 300, email: owner, ...edits })}`;
    const signature = await crypto.subtle.sign(algorithm, keys.privateKey, new TextEncoder().encode(input));
    return input + '.' + Buffer.from(signature).toString('base64url');
  };
  const check = (token) => checkOwner(new Request(origin + '/owner/', { headers: { 'Cf-Access-Jwt-Assertion': token } }),
    { ACCESS_ISSUER: issuer, ACCESS_AUDIENCE: audience, ACCESS_OWNER_EMAIL: owner },
    async url => {
      assert.equal(String(url), issuer + '/cdn-cgi/access/certs');
      return Response.json({ keys: [jwk] });
    });
  const valid = await jwt();
  assert.equal(await check(valid), true);
  assert.equal(await check(await jwt({ aud: ['wrong'] })), false);
  assert.equal(await check(await jwt({ email: 'other@example.test' })), false);
  assert.equal(await check(await jwt({ exp: now - 1 })), false);
  assert.equal(await check(valid.slice(0, valid.lastIndexOf('.') + 1) + 'AA'), false);
  const turnstile = result => checkTurnstile('token', { TURNSTILE_SECRET_KEY: 'test' }, origin,
    async () => Response.json({ success: true, hostname: 'shop.example.test', action: 'custom_order', ...result }));
  assert.equal(await turnstile(), true);
  assert.equal(await turnstile({ hostname: 'other.example.test' }), false);
  assert.equal(await turnstile({ action: 'other' }), false);
});

test('sends through the configured Resend API with a reply address and stable idempotency key', async () => {
  const message = { from: 'shop@example.test', to: [owner], reply_to: 'customer@example.test', subject: 'Test', text: 'Test.' };
  const result = await providerSend(message, 'custom-request/test/owner', { RESEND_API_KEY: 'test-not-a-credential' }, async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(options.headers['Idempotency-Key'], 'custom-request/test/owner');
    assert.equal(JSON.parse(options.body).reply_to, 'customer@example.test');
    return Response.json({ id: 'test-provider-id' });
  });
  assert.equal(result, 'test-provider-id');
});
