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
import { artistChoice, beddingSizes, customProducts, overallsSizes } from '../content/storefront.mjs';

const origin = 'https://shop.example.test';
const owner = 'owner@example.test';
const path = '/api/custom/requests';
const inspiration = { id: 'gallery-058', src: '/assets/portfolio/t-shirts/ripple.webp', alt: 'Ripple in blue and red.' };
const heartInspiration = { id: 'gallery-add-100', src: '/assets/portfolio/matching-sets/gallery-add-100.webp',
  alt: 'Two multicolor shirts joined to form one heart.', pair: 'Warm rainbow matching shirts' };
const jpeg = Uint8Array.from([255, 216, 255, 224, 0, 8, 1, 2, 255, 217]);
const publicForm = (requestKey, edits = {}, uploads = []) => {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    name: 'Test Customer', email: 'customer@example.test', phone: '555-010-1234', contact: 'Email',
    design: 'ripple', inspiration: 'gallery-058', product: 'shirt', size: 'M', quantity: '2', colors: 'Blue and green',
    special: 'One for each person.', desiredDate: '2027-05-01', fulfillment: 'Local pickup', payment: 'Venmo', requestKey,
    ...edits,
  })) {
    if (Array.isArray(value)) value.forEach(entry => form.append(key, entry));
    else form.set(key, value);
  }
  for (const upload of uploads) form.append('references', upload);
  return form;
};

async function harness(t) {
  const directory = await mkdtemp(join(tmpdir(), 'tye-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const local = previewDatabase(directory);
  const env = {
    ORDERS_DB: local.database, SITE_ORIGIN: origin, EMAIL_FROM: 'shop@example.test', EMAIL_OWNER_TO: owner,
    ORDER_CATALOG: { products: customProducts,
      designs: [artistChoice, { id: 'ripple', name: 'Ripple' }, { id: 'hearts', name: 'Hearts' }],
      photos: [inspiration, heartInspiration] },
    VERIFIED_PAYMENT_DETAILS: JSON.stringify({ Venmo: { verified: true, instructions: 'Private test instruction.' },
      Zelle: { verified: false, instructions: 'Unverified test instruction.' } }),
    ASSETS: { fetch: request => new URL(request.url).pathname.startsWith('/assets/')
      ? new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg' } }) : new Response('Owner shell') },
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
  assert.match(messages[0].text, /No upfront payments or deposits[\s\S]+after you approve the photos/);
  assert.deepEqual(messages[1].to, [owner]);
  assert.equal(messages[1].reply_to, 'customer@example.test');
  assert.match(messages[1].text, /\/api\/design-reference\/[a-f\d-]{36}/);
  assert.match(messages[1].html, /<img src=/);

  const orders = await (await request('/api/owner/orders')).json();
  assert.equal(orders.orders.length, 1);
  const route = '/api/owner/orders/' + requestNumber;
  const { order, paymentDetails } = await (await request(route)).json();
  assert.equal(order.status, 'New Request');
  assert.deepEqual(order.details.photo, inspiration);
  assert.equal(order.emails.filter(job => job.sent_at).length, 2);
  assert.deepEqual(paymentDetails, {});
  const photoUrl = route + '/photos/' + order.attachments[0].id;
  const photo = await request(photoUrl);
  assert.equal(photo.headers.get('Content-Type'), 'image/jpeg');
  assert.deepEqual(new Uint8Array(await photo.arrayBuffer()), jpeg);
  assert.equal((await request(photoUrl, { services: {} })).status, 403);

  const quote = { version: 1, productionStatus: 'Details and Price Confirmed', artwork: 7500, tax: 500, shipping: 1000,
    agreedPayment: 'Venmo', notes: 'Green edge' };
  assert.equal((await request(route, { method: 'POST', body: quote })).status, 200);
  assert.equal((await request(route, { method: 'POST', body: quote })).status, 409);
  const get = async () => (await (await request(route)).json()).order;
  const update = async fields => request(route, { method: 'POST', body: { version: (await get()).version, ...fields } });
  const post = (suffix, body) => request(route + suffix, { method: 'POST', body });
  const first = { amount: 3000, method: 'Venmo', paymentKey: crypto.randomUUID() };
  assert.equal((await post('/payments', first)).status, 409);
  assert.equal((await update({ paymentRequested: true })).status, 409);
  assert.equal((await update({ shippingStatus: 'Ready to Ship' })).status, 409);
  assert.equal((await update({ shippingStatus: 'Shipped' })).status, 409);
  assert.equal((await update({ status: 'Shipped' })).status, 400);
  assert.equal((await update({ productionStatus: 'In Production' })).status, 200);
  assert.equal((await update({ productionStatus: 'Artwork Finished' })).status, 200);
  assert.equal((await update({ approvalStatus: 'Customer Approved' })).status, 409);

  const finished = new FormData();
  finished.set('uploadKey', crypto.randomUUID());
  finished.append('artwork', new File([jpeg], 'finished.jpg', { type: 'image/jpeg' }));
  assert.equal((await post('/artwork-photos', finished)).status, 200);
  assert.equal((await post('/artwork-photos', finished)).status, 200);
  assert.equal((await get()).artwork.length, 1);
  const artworkUrl = route + '/artwork-photos/' + (await get()).artwork[0].id;
  assert.equal((await request(artworkUrl, { services: {} })).status, 403);
  assert.deepEqual(new Uint8Array(await (await request(artworkUrl)).arrayBuffer()), jpeg);

  assert.equal((await update({ approvalStatus: 'Completed Artwork Photographs Sent' })).status, 200);
  assert.equal((await get()).status, 'Completed Artwork Photographs Sent');
  assert.equal((await update({ approvalStatus: 'Awaiting Customer Approval' })).status, 200);
  assert.equal((await get()).status, 'Awaiting Customer Approval');
  assert.equal((await post('/payments', first)).status, 409);
  assert.equal((await update({ approvalStatus: 'Customer Approved' })).status, 200);
  assert.equal((await get()).status, 'Customer Approved');
  assert.ok((await get()).management.approvedAt > 0);
  assert.deepEqual((await (await request(route)).json()).paymentDetails, { Venmo: 'Private test instruction.' });
  assert.equal((await update({ paymentRequested: true })).status, 200);
  assert.equal((await get()).status, 'Awaiting Payment');

  assert.equal((await post('/payments', first)).status, 200);
  assert.equal((await post('/payments', first)).status, 200);
  assert.equal((await get()).payments.length, 1);
  assert.equal((await get()).balance.state, 'Awaiting confirmation');
  assert.equal((await update({ shippingStatus: 'Ready to Ship' })).status, 409);
  assert.equal((await post('/payments/' + first.paymentKey + '/confirm', {})).status, 200);
  assert.equal((await get()).balance.state, 'Partially paid');
  assert.equal((await update({ shippingStatus: 'Shipped' })).status, 409);
  const second = { amount: 6000, method: 'Venmo', paymentKey: crypto.randomUUID() };
  assert.equal((await post('/payments', second)).status, 200);
  assert.equal((await update({ shippingStatus: 'Ready to Ship' })).status, 409);
  assert.equal((await post('/payments/' + second.paymentKey + '/confirm', {})).status, 200);
  const paid = await get();
  assert.equal(paid.status, 'Full Payment Received');
  assert.equal(paid.balance.state, 'Full Payment Received');
  assert.equal(paid.management.productionStatus, 'Artwork Finished');
  assert.equal(paid.balance.paid, 9000);
  assert.equal((await update({ shippingStatus: 'Ready to Ship' })).status, 200);
  assert.equal((await update({ shipping: 1500 })).status, 409);
  assert.equal((await update({ shippingStatus: 'Shipped', carrier: 'USPS', tracking: 'TEST-123' })).status, 200);
  assert.equal((await get()).status, 'Shipped');
  assert.equal((await get()).management.tracking, 'TEST-123');
  assert.equal((await update({ outcome: 'Completed' })).status, 200);
  assert.equal((await get()).status, 'Completed');
  assert.equal((await get()).management.shippingStatus, 'Shipped');
  assert.deepEqual(statuses, ['New Request', 'Customer Contacted', 'Details and Price Confirmed', 'In Production',
    'Artwork Finished', 'Completed Artwork Photographs Sent', 'Awaiting Customer Approval', 'Customer Approved',
    'Awaiting Payment', 'Full Payment Received', 'Ready to Ship', 'Shipped', 'Completed', 'Cancelled']);
  assert.equal((await (await request('/api/owner/orders')).json()).orders[0].status, 'Completed');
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

test('existing ready orders keep their quote and do not acquire shipping clearance', async t => {
  const { request, env, jobs } = await harness(t);
  const response = await request(path, { method: 'POST', body: publicForm(crypto.randomUUID()) });
  const { requestNumber } = await response.json();
  await Promise.all(jobs);
  await env.ORDERS_DB.prepare('UPDATE orders SET status = ?, management = ? WHERE id = ?')
    .bind('Ready', JSON.stringify({ artwork: 8000, tax: 500, shipping: 1000, notes: 'Prior order note.' }), requestNumber).run();
  const { order } = await (await request('/api/owner/orders/' + requestNumber)).json();
  assert.equal(order.management.productionStatus, 'Artwork Finished');
  assert.equal(order.management.shippingStatus, 'Not Ready to Ship');
  assert.equal(order.balance.total, 9500);
  assert.equal(order.management.notes, 'Prior order note.');
});

test('matching heart shirt requests require two sizes and keep the selected pair through confirmation', async t => {
  const { directory, request, jobs } = await harness(t);
  const pair = { product: 'two-hearts-become-one', design: 'hearts', inspiration: heartInspiration.id,
    firstShirtSize: 'M', secondShirtSize: 'XL', colors: 'Turquoise and violet', size: '' };
  const submit = edits => request(path, { method: 'POST', body: publicForm(crypto.randomUUID(), { ...pair, ...edits }) });
  for (const invalid of [{ firstShirtSize: '' }, { secondShirtSize: '' }, { quantity: '1' },
    { quantity: '3' }, { design: 'ripple' }, { inspiration: inspiration.id }]) {
    assert.equal((await submit(invalid)).status, 400);
  }
  const submitted = await submit();
  assert.equal(submitted.status, 201);
  const { requestNumber } = await submitted.json();
  await Promise.all(jobs);
  const { order } = await (await request('/api/owner/orders/' + requestNumber)).json();
  assert.equal(order.details.size, 'Shirt 1: M · Shirt 2: XL');
  assert.equal(order.details.quantity, 2);
  assert.equal(order.details.colors, 'Turquoise and violet');
  assert.deepEqual(order.details.photo, heartInspiration);
  const mail = new DatabaseSync(join(directory, 'orders.sqlite'), { readOnly: true });
  t.after(() => mail.close());
  const messages = mail.prepare('SELECT details FROM preview_mail').all().map(row => JSON.parse(row.details));
  assert.equal(messages.length, 2);
  for (const message of messages) {
    assert.match(message.subject, new RegExp(requestNumber));
    assert.ok(message.text.includes(heartInspiration.pair));
    assert.ok(message.text.includes(origin + order.reference));
    assert.ok(message.text.includes(order.details.size));
    assert.ok(message.text.includes(order.details.colors));
  }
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

  assert.deepEqual(overallsSizes.map(({ name, waist }) => [name, waist]), [
    ['XS', '26–28'], ['S', '30–32'], ['M', '33–34'], ['L', '36–38'],
    ['XL', '40–41'], ['XXL', '42–44'], ['3XL', '46–47'], ['4XL', '48–50'],
  ]);
  assert.equal(overallsSizes.at(-1).limited, true);
  assert.equal((await query({ product: 'overalls', collection: 'family', overallsSize: 'M', waist: '40.1' })).status, 400);
  assert.equal((await query({ product: 'overalls', collection: 'family', overallsSize: '5XL' })).status, 400);
  assert.equal((await query({ product: 'overalls', collection: 'family', overallsSize: 'M', additionalOverallSizes: ['5XL'] })).status, 400);
  assert.equal((await query({ product: 'overalls', collection: 'individual', overallsSize: 'M', additionalOverallSizes: ['L'] })).status, 400);
  env.EMAIL_CUSTOMER_CONFIRMATION = 'false';
  const overalls = await query({ product: 'overalls', collection: 'family', overallsSize: 'XXL', additionalOverallSizes: ['XS', '4XL'], waist: '43', inseam: '31.25' });
  assert.equal(overalls.status, 201);
  const overallId = (await overalls.json()).requestNumber;
  await Promise.all(jobs);
  const over = (await (await request('/api/owner/orders/' + overallId)).json()).order;
  assert.equal(over.details.collectionName, 'Matching family overalls');
  assert.equal(over.details.size, 'XXL');
  assert.deepEqual(over.details.additionalSizes, ['XS', '4XL']);
  assert.equal(over.details.waist, 43);
  assert.equal(over.details.inseam, 31.25);
  assert.deepEqual(over.emails.map(email => email.kind), ['owner']);
  const mail = new DatabaseSync(join(directory, 'orders.sqlite'), { readOnly: true });
  t.after(() => mail.close());
  const original = JSON.parse(mail.prepare('SELECT details FROM preview_mail WHERE message_id = ?')
    .get(`custom-request/${overallId}/owner`).details);
  assert.match(original.text, /Collection: Matching family overalls\nSize: XXL\nAdditional requested sizes: XS, 4XL\nWaist: 43 in\nInseam: 31.25 in/);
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
