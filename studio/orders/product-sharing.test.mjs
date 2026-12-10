import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { handleOrderRequest } from './api.js';
import { addListingsToSitemap, legacyOrderRedirect, listingPage } from './listings.js';
import { preserveLegacyReferences } from './references.js';
import { previewDatabase } from './preview-db.mjs';
import { paddedPhoto } from '../padded-photo.mjs';
import { socialListingImage } from './listings.js';
import { shopOrigin } from '../assets/share-markup.js';
import { legacyBargainRedirect } from './shop-stock.js';

const origin = 'https://shop.example.test';
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAsICAoIBwsKCQoNDAsNERwSEQ8PESIZGhQcKSQrKigkJyctMkA3LTA9MCcnOEw5PUNFSElIKzZPVU5GVEBHSEX/2wBDAQwNDREPESESEiFFLicuRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUX/wAARCAAYABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAUG/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AmwGxUQAH/9k=', 'base64');
const photo = { id: 'gallery-001', title: 'Original heart artwork', src: '/assets/portfolio/heart.webp', alt: 'Rainbow heart', design: 'hearts', product: 'shirt' };
const share = { id: 'design:hearts', path: '/designs/hearts/', name: 'Hearts', photo: photo.id, photos: [photo.id], product: 'shirt', design: 'hearts' };
const fields = values => {
  const body = new FormData();
  for (const [key, value] of Object.entries(values)) body.set(key, value);
  return body;
};

test('older shared order URLs keep their selections when redirected to the direct form', () => {
  const query = new URLSearchParams({ listing: share.id, photo: photo.id, via: 'fb' });
  const redirect = legacyOrderRedirect(new Request(origin + '/custom/?' + query));
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get('location'), origin + '/custom/order/?' + query);
  assert.equal(legacyOrderRedirect(new Request(origin + '/custom/')), null);
  assert.equal(legacyOrderRedirect(new Request(redirect.headers.get('location'))), null);
});

test('the old Bargain Bin URL opens its stock filter without losing attribution', () => {
  const redirect = legacyBargainRedirect(new Request(origin + '/shop/bargain-bin/?via=fb'));
  assert.equal(redirect.status, 301);
  const url = new URL(redirect.headers.get('location'));
  assert.equal(url.pathname, '/shop/');
  assert.equal(url.searchParams.get('stock'), 'bargain-bin');
  assert.equal(url.searchParams.get('via'), 'fb');
  assert.equal(legacyBargainRedirect(new Request(origin + '/shop/piece/bargain-bin-item-04/')), null);
});

function inquiry(values) {
  return fields({ requestKey: crypto.randomUUID(), pricingVersion: '0', name: 'Test Shopper', email: 'shopper@example.test',
    phone: '555-010-1234', contact: 'Email', product: 'shirt', design: 'hearts', size: 'M',
    quantity: '1', fulfillment: 'Local pickup', payment: 'Venmo', colors: 'Purple and turquoise',
    placement: 'Turquoise on the outside', special: 'Darker background', ...values });
}

async function harness(t) {
  const directory = await mkdtemp(join(tmpdir(), 'tye-listing-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const { database } = previewDatabase(directory);
  const mail = [];
  const jobs = [];
  const env = { ORDERS_DB: database, SITE_ORIGIN: origin, EMAIL_FROM: 'studio@example.test', EMAIL_OWNER_TO: 'owner@example.test',
    ORDER_CATALOG: { priced: true, designs: [{ id: 'hearts', name: 'Hearts' }], photos: [photo], shares: [share], categories: [] },
    ASSETS: { fetch: request => new URL(request.url).pathname === photo.src ? new Response(jpeg) : new Response('Unavailable', { status: 404 }) } };
  const signedIn = { demo: true, owner: () => true, send: async message => { mail.push(message); return crypto.randomUUID(); } };
  function request(path, body, signed = true) {
    const headers = { Origin: origin };
    if (body && !(body instanceof FormData)) {
      body = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
    }
    return handleOrderRequest(new Request(origin + path, { method: body ? 'POST' : 'GET', body, headers }),
      env, { waitUntil: job => jobs.push(job) }, signed ? signedIn : {});
  }
  return { env, database, request, jobs, mail };
}

function edit(values = {}, upload = true) {
  const form = fields({ editKey: crypto.randomUUID(), name: 'Rainbow and Black Heart',
    description: 'A hand-dyed heart with a dark background.', status: 'available', product: 'shirt', design: 'hearts',
    price: '72.00', quantity: '1', listedSize: 'M', custom: 'on', ...values });
  if (upload) {
    form.set('photo0', new File([jpeg], 'artwork.jpg', { type: 'image/jpeg' }));
    form.set('alt0', 'First rainbow heart shirt');
  }
  return form;
}

test('stock filters use one existing listing and keep its product category, photo, price and link', async t => {
  const { database, env, request } = await harness(t);
  env.ORDER_CATALOG.categories = [{ slug: 't-shirts' }, { slug: 'bargain-bin' }];
  const regular = await (await request('/api/owner/listings', edit({ name: 'Regular shirt', category: 't-shirts', quantity: '2' }))).json();
  const bargain = await (await request('/api/owner/listings', edit({ name: 'Archive discount', category: 'bargain-bin' }))).json();
  await database.prepare('DELETE FROM shop_listing_stock WHERE listing_id = ?').bind(bargain.listing.id).run();
  const paths = async (filter = '') => (await (await request('/api/listings' + filter)).json()).listings.map(item => item.path).sort();
  const both = [bargain.listing.path, regular.listing.path].sort();
  assert.deepEqual(await paths(), both);
  assert.deepEqual(await paths('?stock=regular'), [regular.listing.path]);
  assert.deepEqual(await paths('?stock=bargain-bin'), [bargain.listing.path]);
  const change = edit({ id: regular.listing.id, version: String(regular.listing.version), name: regular.listing.name,
    category: 't-shirts', quantity: '2', keepPhoto: regular.listing.photos[0].id, stockType: 'bargain-bin' }, false);
  const saved = await request('/api/owner/listings', change);
  assert.equal(saved.status, 200, await saved.clone().text());
  const { listing } = await saved.json();
  assert.equal(listing.stockType, 'bargain-bin');
  for (const key of ['id', 'path', 'category', 'quantity', 'priceMinor', 'size', 'photos']) assert.deepEqual(listing[key], regular.listing[key]);
  assert.deepEqual(await paths('?stock=regular'), []);
  assert.deepEqual(await paths('?stock=bargain-bin'), both);
  assert.deepEqual(await paths('?category=bargain-bin'), both);
  assert.deepEqual(await paths('?category=t-shirts'), [regular.listing.path]);
  assert.deepEqual(await paths(), both);
});

test('the sitemap includes active product URLs once and excludes private or retired listings', async t => {
  const { env, request } = await harness(t);
  const list = async (name, values) => (await (await request('/api/owner/listings', edit({ name, ...values }))).json()).listing;
  const inStock = await list('In-stock shirt', {});
  const madeToOrder = await list('Made-to-order shirt', { status: 'sold' });
  const unavailable = await list('Sold one-of-a-kind shirt', { status: 'sold', oneOfAKind: 'true' });
  const archived = await list('Archived shirt', { status: 'archived' });
  const draft = await list('Private draft', { status: 'draft' });
  const initial = [shopOrigin + '/', shopOrigin + inStock.path];
  const asset = new Response(`<urlset>${initial.map(url => `<url><loc>${url}</loc></url>`).join('')}</urlset>`, {
    headers: { 'Content-Type': 'application/xml', ETag: 'static-sitemap' },
  });
  const response = await addListingsToSitemap(asset, env);
  const xml = await response.text();
  assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]), [...initial, shopOrigin + madeToOrder.path]);
  for (const item of [unavailable, archived, draft]) assert.ok(!xml.includes(item.path));
  assert.equal(response.headers.get('Content-Type'), 'application/xml');
  assert.equal(response.headers.get('ETag'), null);
});

test('owner listings have stable links, public photo previews and separate draft access', async t => {
  const { request, env } = await harness(t);
  assert.equal((await request('/api/owner/listings', edit(), false)).status, 403);
  const response = await request('/api/owner/listings', edit());
  assert.equal(response.status, 201, await response.clone().text());
  const { listing } = await response.json();
  assert.equal(listing.path, '/shop/piece/rainbow-and-black-heart/');
  const oldPhoto = listing.photos[0];
  assert.equal((await request(oldPhoto.src, undefined, false)).headers.get('content-type'), 'image/jpeg');
  const read = new Request(origin + listing.path);
  const shell = 'TDH_LISTING_TITLE TDH_LISTING_DESCRIPTION TDH_LISTING_PHOTO TDH_LISTING_SOCIAL TDH_LISTING_BODY' +
    `<link rel="canonical" href="${shopOrigin}TDH_LISTING_CANONICAL"><meta property="og:url" content="${shopOrigin}TDH_LISTING_PATH">`;
  const page = await (await listingPage(read, env, listing.path, shell)).text();
  assert.match(page, /72\.00/);
  assert.match(page, new RegExp(oldPhoto.id));
  const second = await (await request('/api/owner/listings', edit())).json();
  assert.notEqual(listing.path, second.listing.path);
  const sold = edit({ id: listing.id, version: String(listing.version), name: 'Renamed Heart', status: 'sold' });
  const renamed = await (await request('/api/owner/listings', sold)).json();
  assert.equal(renamed.listing.path, listing.path);
  assert.notEqual(renamed.listing.photos[0].id, oldPhoto.id);
  assert.equal((await request(oldPhoto.src, undefined, false)).status, 200);
  const historical = listing.path + oldPhoto.id + '/';
  const olderPage = await (await listingPage(new Request(origin + historical), env, historical, shell)).text();
  assert.ok(olderPage.includes(`<link rel="canonical" href="${shopOrigin}${listing.path}">`));
  assert.ok(olderPage.includes(`<meta property="og:url" content="${shopOrigin}${historical}">`));
  assert.match(olderPage, /Sold out/);
  assert.match(olderPage, /Order This Design/);
  assert.match(olderPage, new RegExp(oldPhoto.id));
  const orderLink = olderPage.match(/href="([^"]+)">Order This Design</)[1].replaceAll('&amp;', '&');
  const order = new URL(orderLink, origin);
  assert.equal(order.pathname, '/custom/order/');
  assert.equal(order.searchParams.get('listing'), listing.trackId);
  assert.equal(order.searchParams.get('photo'), oldPhoto.id);
  assert.equal((await request('/api/custom/config?listing=' + listing.trackId + '&photo=' + oldPhoto.id)).status, 200);
  assert.equal((await request('/api/custom/config?listing=' + listing.trackId + '&intent=ready')).status, 409);
  const draft = edit({ id: listing.id, version: String(renamed.listing.version), status: 'draft' }, false);
  assert.equal((await request('/api/owner/listings', draft)).status, 200);
  assert.equal(await listingPage(read, env, listing.path, shell), null);
  assert.equal((await request(oldPhoto.src, undefined, false)).status, 404);
});

test('in-stock requests use the listing price and only one owner confirmation can take the last unit', async t => {
  const { request, env, jobs, mail } = await harness(t);
  const upload = edit({ name: 'Youth T-Shirt #4', listedSize: 'Youth Large', price: '15.00' });
  upload.set('social0', new File([await paddedPhoto(jpeg)], 'social.jpg', { type: 'image/jpeg' }));
  const { listing } = await (await request('/api/owner/listings', upload)).json();
  const photo = listing.photos[0];
  const path = '/social-preview/v1/' + photo.id + '.jpg';
  const padded = await socialListingImage(new Request(origin + path), env, path);
  assert.equal(padded.headers.get('content-type'), 'image/jpeg');
  const page = await listingPage(new Request(origin + listing.path), env, listing.path,
    'TDH_LISTING_SOCIALTITLE TDH_LISTING_PHOTO TDH_LISTING_SOCIAL');
  const markup = await page.text();
  assert.match(markup, /Youth T-Shirt #4 · Size Youth Large · \$15/);
  assert.ok(markup.includes(path));
  assert.match(markup, /content="1200"/);

  const stockRequest = values => inquiry({ listing: listing.trackId, inspiration: photo.id, intent: 'ready',
    design: '', payment: '', desiredDate: 'ignored', special: 'Please text before pickup.', ...values });
  assert.equal((await request('/api/custom/requests', stockRequest({ quantity: '2' }))).status, 400);
  const ids = await Promise.all([0, 1].map(async () => {
    const response = await request('/api/custom/requests', stockRequest({}));
    assert.equal(response.status, 201, await response.clone().text());
    return (await response.json()).requestNumber;
  }));
  await Promise.all(jobs);
  assert.equal(mail.length, 4);
  assert.ok(mail.every(message => message.text.includes('Product subtotal: $15.00') && !message.text.includes('Desired date:')));
  const result = await Promise.all(ids.map(id => request(`/api/owner/orders/${id}/confirm-stock`, { version: 1 })));
  assert.deepEqual(result.map(response => response.status).sort(), [200, 409]);
  const accepted = '/api/owner/orders/' + ids[result.findIndex(response => response.status === 200)];
  assert.equal((await request(accepted + '/confirm-stock', { version: 1 })).status, 200);
  const { order } = await (await request(accepted)).json();
  assert.equal(order.status, 'Order Confirmed');
  assert.equal(order.details.originalListing.id, listing.id);
  assert.equal(order.paymentAllowed, true);
  assert.equal((await request('/api/custom/requests', stockRequest({}))).status, 409);
  const info = await (await request('/api/owner/listings')).json();
  assert.equal(info.listings[0].quantity, 0);
  assert.equal(info.listings[0].status, 'sold');
});

test('orders retain the exact uploaded design in both email roles, detail and production after it is removed', async t => {
  const { request, jobs, mail, database } = await harness(t);
  const { listing } = await (await request('/api/owner/listings', edit())).json();
  const image = listing.photos[0];
  const original = new Uint8Array(await (await request(image.src)).arrayBuffer());
  const selected = await (await request('/api/custom/config?listing=' + listing.trackId + '&photo=' + image.id)).json();
  assert.equal(selected.reference.photo.id, image.id);
  const body = inquiry({ listing: listing.trackId, inspiration: image.id, referral: 'ig' });
  body.append('references', new File([jpeg], 'customer-reference.jpg', { type: 'image/jpeg' }));
  const submitted = await request('/api/custom/requests', body);
  assert.equal(submitted.status, 201, await submitted.clone().text());
  const { requestNumber } = await submitted.json();
  await Promise.all(jobs);
  const privateUrl = '/api/owner/orders/' + requestNumber;
  const saved = (await (await request(privateUrl)).json()).order;
  assert.equal(saved.details.photo.id, image.id);
  assert.equal(saved.details.originalListing.name, listing.name);
  assert.equal(saved.details.placement, 'Turquoise on the outside');
  assert.equal(saved.details.attribution.channel, 'ig');
  assert.equal(saved.attachments.length, 1);
  assert.equal(mail.length, 2);
  for (const message of mail) {
    assert.ok(message.html.includes(origin + saved.reference));
    assert.ok(message.text.includes('Color placement: Turquoise on the outside'));
  }
  const draft = edit({ id: listing.id, version: '1', name: 'Edited Title', status: 'draft' }, false);
  assert.equal((await request('/api/owner/listings', draft)).status, 200);
  assert.equal((await request(image.src, undefined, false)).status, 404);
  const snapshot = await request(saved.reference, undefined, false);
  assert.deepEqual(new Uint8Array(await snapshot.arrayBuffer()), original);
  assert.equal((await request(privateUrl, undefined, false)).status, 403);
  await database.prepare('UPDATE orders SET management = ? WHERE id = ?')
    .bind(JSON.stringify({ productionStatus: 'In Production', outcome: 'Open' }), requestNumber).run();
  const queue = await (await request('/api/owner/orders?view=production')).json();
  assert.equal(queue.orders[0].reference, saved.reference);
  assert.equal(queue.orders[0].quantity, 1);
  const history = (await (await request(privateUrl)).json()).order;
  assert.equal(history.details.originalListing.name, listing.name);
});

test('static design requests use their exact catalog photo and support referral and historical backfill', async t => {
  const { request, database, env, jobs } = await harness(t);
  const fetchAsset = env.ASSETS.fetch;
  env.ASSETS.fetch = asset => {
    assert.equal(asset.redirect, 'manual');
    return fetchAsset(asset);
  };
  assert.equal((await request('/api/custom/config?listing=design:hearts&photo=made-up')).status, 404);
  const order = await request('/api/custom/requests', inquiry({ listing: share.id, inspiration: photo.id, referral: 'fb' }));
  assert.equal(order.status, 201, await order.clone().text());
  const { requestNumber } = await order.json();
  await Promise.all(jobs);
  const details = (await (await request('/api/owner/orders/' + requestNumber)).json()).order;
  assert.equal(details.details.photo.id, photo.id);
  assert.equal(details.details.originalListing.id, share.id);
  await database.prepare('DELETE FROM order_design_references WHERE order_id = ?').bind(requestNumber).run();
  await preserveLegacyReferences(env);
  assert.ok(await database.prepare('SELECT token FROM order_design_references WHERE order_id = ?').bind(requestNumber).first());
  assert.equal((await request('/api/shop-referral', { id: share.id, event: 'visit', channel: 'fb' })).status, 202);
  assert.equal((await request('/api/shop-referral', { id: share.id, event: 'share', channel: 'fb' })).status, 202);
  await database.prepare('UPDATE orders SET management = ? WHERE id = ?').bind('{"outcome":"Completed"}', requestNumber).run();
  await database.prepare('INSERT INTO payments (id, order_id, method, amount, recorded_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), requestNumber, 'Venmo', 4000, Date.now(), Date.now()).run();
  const report = await (await request('/api/owner/shop-referrals')).json();
  assert.deepEqual(report.items[0], { id: share.id, channel: 'fb', title: 'Hearts', visits: 1, shares: 1, inquiries: 1, completed: 1, confirmedCents: 4000 });
});

test('the order handler rejects a redirected reference photograph without saving an order', async t => {
  const { request, database, env } = await harness(t);
  env.ASSETS.fetch = async () => Response.redirect(origin + '/unexpected.webp', 302);
  const result = await request('/api/custom/requests', inquiry({ listing: share.id, inspiration: photo.id }));
  assert.equal(result.status, 409);
  assert.equal(await database.prepare('SELECT id FROM orders').first(), null);
});
