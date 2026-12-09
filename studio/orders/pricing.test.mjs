import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { defaultPricing, priceEstimate, priceLabel, shirtSleeveOptions, validatePricing } from '../assets/pricing.js';
import { handleOrderRequest } from './api.js';
import { previewDatabase } from './preview-db.mjs';

const price = (product, fields) => priceEstimate(defaultPricing, { product, quantity: 1, variant: '', ...fields });

test('all approved apparel prices match the design, upgrade, size and quantity rules', () => {
  const shirts = { standard: 35, hearts: 35, spiral: 35, 'lost-universe': 35, 'lost-universe-stars': 40,
    'mr-charlie': 45, 'smiley-face': 45, 'peace-signs': 45, ripple: 50 };
  for (const [design, base] of Object.entries(shirts)) {
    assert.deepEqual(shirtSleeveOptions(defaultPricing, design).map(([product]) => product), ['shirt', 'long-sleeve']);
    for (const [product, premium] of [['shirt', 0], ['long-sleeve', 5], ['tank-top', 0]]) {
      for (const [size, surcharge] of [['XS', 0], ['3XL', 0], ['4XL', 10]]) {
        assert.equal(price(product, { design, size, quantity: 3 }).subtotal, (base + premium + surcharge) * 300);
      }
    }
  }
  for (const variant of ['pullover', 'zip-up']) {
    for (const [design, expected] of [['spiral', 7500], ['lost-universe', 7500], ['lost-universe-stars', 9000]]) {
      assert.equal(price('hoodie', { variant, design }).subtotal, expected);
    }
    assert(price('hoodie', { variant, design: 'hearts' }).error);
  }
  for (const [design, expected] of [['spiral', 6500], ['hearts', 6500], ['lost-universe', 6500], ['lost-universe-stars', 8000]]) {
    assert.equal(price('sweatshirt', { design }).subtotal, expected);
  }
  assert(price('sweatshirt', { design: 'ripple' }).error);
  assert(price('shirt', { design: 'spiral', size: '5XL' }).error);
  assert(price('shirt', { design: 'spiral', size: 'M', quantity: 0 }).error);
  assert(price('shirt', { design: 'spiral', size: 'M', quantity: 1000 }).error);
  const disabled = structuredClone(defaultPricing);
  disabled.products['long-sleeve'].available = false;
  assert.deepEqual(shirtSleeveOptions(disabled, 'hearts').map(([product]) => product), ['shirt']);
});

test('bedding inclusions, upgrades and pillowcase pricing use the approved sizes', () => {
  for (const [size, base, cases] of [['Twin', 150, 1], ['Twin XL', 160, 1], ['Full', 175, 2],
    ['Queen', 175, 2], ['King', 200, 2], ['California King', 225, 4]]) {
    for (const [design, upgrade] of [['spiral', 0], ['mr-charlie', 100]]) {
      const result = price('bedding', { variant: 'complete-set', design, size, quantity: 2, extraPairs: 3 });
      assert.equal(result.pillowcases, cases);
      assert.equal(result.designUpgrade, upgrade * 200);
      assert.equal(result.extras, 15000);
      assert.equal(result.subtotal, (base + upgrade) * 200 + 15000);
    }
  }
  for (const variant of ['fitted-sheet', 'flat-sheet', 'coordinated']) assert(price('bedding', { variant, design: 'spiral' }).error);
  assert(price('bedding', { variant: 'complete-set', design: 'hearts', size: 'Queen' }).error);
  assert(price('bedding', { variant: 'complete-set', design: 'spiral', size: 'Custom' }).error);
  assert.equal(price('bedding', { variant: 'pillowcases', design: 'artist-choice', quantity: 2 }).subtotal, 10000);
});

test('overalls and matching shirts count individual 4XL surcharges', () => {
  for (const [design, upgrade] of [['standard', 0], ['lost-universe-stars', 2500]]) {
    for (const [size, surcharge] of [['XS', 0], ['3XL', 0], ['4XL', 2500]]) {
      const result = price('overalls', { variant: 'individual', design, size });
      assert.equal(result.subtotal, 10000 + upgrade + surcharge);
      assert.deepEqual(result.limited, size === '4XL' ? ['4XL'] : []);
    }
  }
  const family = price('overalls', { variant: 'family', design: 'lost-universe-stars', counts: [['M', 2], ['4XL', 1]], quantity: 3 });
  assert.equal(family.subtotal, 40000);
  assert.equal(family.sizeSurcharge, 2500);
  assert(price('overalls', { variant: 'group', design: 'standard', counts: [['M', 2]], quantity: 3 }).error);

  for (const [variant, base] of [['short-sleeve', 7000], ['long-sleeve', 8000]]) {
    assert.equal(price('two-hearts-become-one', { variant, design: 'hearts', first: 'L', second: '4XL' }).subtotal, base + 1000);
    assert.equal(price('two-hearts-become-one', { variant, design: 'hearts', first: '4XL', second: '4XL', quantity: 2 }).subtotal, 2 * (base + 2000));
  }
});

test('quote-only and pending prices never become guaranteed estimates', () => {
  for (const product of ['dress', 'shorts', 'button-up', 'textile', 'bucket-hat', 'socks', 'galaxy-request']) {
    assert.equal(price(product, { design: product === 'galaxy-request' ? 'galaxy' : 'artist-choice' }).subtotal, undefined);
  }
  assert.equal(priceLabel(defaultPricing, 'dress'), 'Starting at $75 — Request a Custom Quote');
  assert.match(priceLabel(defaultPricing, 'bucket-hat'), /\$50 pending/);
  assert.match(priceLabel(defaultPricing, 'socks'), /\$10–\$20/);
  assert.equal(price('pants', { variant: 'painters', design: 'artist-choice' }).subtotal, 7500);
  assert.equal(price('pants', { variant: 'other-pants', design: 'artist-choice' }).subtotal, undefined);
  assert.equal(price('kids-shirt', { design: 'artist-choice', quantity: 5 }).subtotal, 10000);
  assert.equal(price('baby-one-piece', { design: 'artist-choice' }).subtotal, 2000);
  assert.equal(defaultPricing.products.bandana, undefined);
  assert.equal(validatePricing(defaultPricing), null);
});

test('owner pricing edits require sign-in and saved orders use a server-calculated immutable estimate', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'pricing-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const { database } = previewDatabase(directory);
  const origin = 'https://shop.example.test';
  const env = { ORDERS_DB: database, SITE_ORIGIN: origin, ORDER_CATALOG: { priced: true, designs: [], photos: [] } };
  const app = { demo: true, owner: () => true };
  function request(path, body, services = app) {
    const headers = { Origin: origin };
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    return handleOrderRequest(new Request(origin + path, { method: body ? 'POST' : 'GET', headers, body }), env,
      { waitUntil: promise => promise.catch(() => {}) }, services);
  }
  const book = structuredClone(defaultPricing);
  book.products.shirt.base = 3700;
  assert.equal((await request('/api/owner/pricing', { version: 0, book }, {})).status, 403);
  assert.equal((await request('/api/owner/pricing', { version: 0, book })).status, 200);
  assert.equal((await request('/api/owner/pricing', { version: 0, book })).status, 409);
  const view = await (await request('/api/pricing')).json();
  assert.equal(view.book.products.shirt.base, 3700);
  const form = new FormData();
  for (const [name, value] of Object.entries({ requestKey: crypto.randomUUID(), pricingVersion: '1',
    product: 'shirt', design: 'lost-universe-stars', size: '4XL', quantity: '2', fulfillment: 'Shipping',
    destination: '80001', name: 'Test Customer', email: 'test@example.com', phone: '5551234567', contact: 'Email',
    payment: 'Venmo', subtotal: '1' })) form.set(name, value);
  form.set('pricingVersion', '0');
  assert.equal((await request('/api/custom/requests', form)).status, 409);
  form.set('pricingVersion', '1');
  form.delete('destination');
  assert.equal((await request('/api/custom/requests', form)).status, 400);
  form.set('destination', '80001');
  const reply = await request('/api/custom/requests', form);
  assert.equal(reply.status, 201);
  const { requestNumber } = await reply.json();
  const saved = await database.prepare('SELECT details FROM orders WHERE id = ?').bind(requestNumber).first();
  const details = JSON.parse(saved.details);
  assert.equal(details.destination, '80001');
  assert.equal(details.pricing.subtotal, 10400);
  assert.equal(details.pricing.designUpgrade, 1000);
  assert.equal(details.pricing.sizeSurcharge, 2000);
  assert.equal(details.pricing.version, 1);
  book.products.shirt.base = 3900;
  assert.equal((await request('/api/owner/pricing', { version: 1, book })).status, 200);
  const result = await (await request('/api/owner/orders/' + requestNumber)).json();
  assert.equal(result.order.details.pricing.subtotal, 10400);
  assert.equal(result.order.balance.total, null);
});
