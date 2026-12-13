import { listingApi, trackerListings } from './listings.js';
import { json, limitedRequest, RequestError, requireInput } from './request.js';
import { parseManagement, paymentBalance, workflowStatus } from './workflow.js';

const base = '/api/apparel-sync/v1/';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const orderId = /^TDH-[A-F0-9]{16}$/;

async function bearerAuthorized(request, env) {
  const configured = env.APPAREL_SYNC_SECRET;
  const header = request.headers.get('Authorization') || '';
  if (typeof configured !== 'string' || configured.length < 32 || !header.startsWith('Bearer ') ||
      header.length > 512 || new URL(request.url).origin !== env.SITE_ORIGIN) return false;
  const digest = async value => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  const [supplied, expected] = await Promise.all([digest(header.slice(7)), digest(configured)]);
  return supplied.reduce((difference, byte, i) => difference | (byte ^ expected[i]), 0) === 0;
}

function decodeBase64Url(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), byte => byte.charCodeAt(0));
}

async function authorize(request, env, db) {
  const publicKey = env.APPAREL_SYNC_PUBLIC_KEY;
  if (!publicKey) return bearerAuthorized(request, env);
  const url = new URL(request.url);
  const time = request.headers.get('X-Apparel-Time') || '';
  const nonce = request.headers.get('X-Apparel-Nonce') || '';
  const signature = request.headers.get('X-Apparel-Signature') || '';
  const now = Math.floor(Date.now() / 1000);
  if (url.origin !== env.SITE_ORIGIN || !/^[0-9]{10}$/.test(time) || Math.abs(now - Number(time)) > 120 ||
      !uuid.test(nonce) || !/^[a-zA-Z0-9_-]{86}$/.test(signature) || !/^[a-zA-Z0-9_-]{43}$/.test(publicKey)) return false;
  const bytes = request.method === 'POST' ? await (await limitedRequest(request.clone())).arrayBuffer() : new Uint8Array();
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('');
  const message = new TextEncoder().encode([request.method, url.pathname + url.search, time, nonce, digest].join('\n'));
  const key = await crypto.subtle.importKey('raw', decodeBase64Url(publicKey), 'Ed25519', false, ['verify']);
  if (!await crypto.subtle.verify('Ed25519', key, decodeBase64Url(signature), message)) return false;
  if (request.method === 'POST' && db) {
    const [, claimed] = await db.batch([
      db.prepare('DELETE FROM shop_tracker_signatures WHERE expires_at < ?').bind(now),
      db.prepare('INSERT INTO shop_tracker_signatures VALUES (?, ?) ON CONFLICT DO NOTHING').bind(nonce, Number(time) + 120),
    ]);
    return claimed.meta.changes === 1;
  }
  return true;
}

async function body(request) {
  requireInput(request.headers.get('Content-Type')?.startsWith('application/json'), 'Expected JSON.');
  try {
    return await (await limitedRequest(request, 16_384)).json();
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError('Invalid JSON.');
  }
}

async function orders(db, after) {
  const { results } = await db.prepare(`SELECT id, created_at, customer, details, status, management, version
    FROM orders WHERE id > ? ORDER BY id LIMIT 31`).bind(after).all();
  const page = results.slice(0, 30);
  if (!page.length) return { orders: [], next: null };
  const ids = page.map(row => row.id);
  const placeholders = ids.map(() => '?').join(',');
  const [payments, allocations, refunds] = await Promise.all([
    db.prepare(`SELECT id, order_id, method, amount, recorded_at, confirmed_at FROM payments
      WHERE order_id IN (${placeholders}) ORDER BY recorded_at, id`).bind(...ids).all(),
    db.prepare(`SELECT order_id, listing_id, quantity, released_at FROM shop_tracker_allocations
      WHERE order_id IN (${placeholders})`).bind(...ids).all(),
    db.prepare(`SELECT order_id, payload FROM shop_tracker_refunds WHERE order_id IN (${placeholders})`).bind(...ids).all(),
  ]);
  return {
    orders: page.map(order => {
      const management = parseManagement(order);
      const detail = JSON.parse(order.details);
      const receipts = payments.results.filter(payment => payment.order_id === order.id);
      const balance = paymentBalance(management, receipts.reduce((sum, p) => sum + (p.confirmed_at ? p.amount : 0), 0),
        receipts.some(p => !p.confirmed_at));
      const used = allocations.results.filter(row => row.order_id === order.id && !row.released_at);
      const credits = refunds.results.filter(row => row.order_id === order.id).map(row => JSON.parse(row.payload));
      return { id: order.id, date: order.created_at, version: order.version, customer: JSON.parse(order.customer),
        details: detail, management, payments: receipts, balance, status: workflowStatus(management, balance),
        refunds: credits,
        allocation: used.length ? { listing_id: used.length === 1 ? used[0].listing_id : null,
          quantity: used.reduce((sum, row) => sum + row.quantity, 0), allocations: used } : null };
    }),
    next: results.length > 30 ? page.at(-1).id : null,
  };
}

async function allocate(db, request) {
  const { id } = (await body(request)) || {};
  requireInput(typeof id === 'string' && orderId.test(id), 'Invalid order number.');
  const order = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  requireInput(order, 'Order not found.', 404);
  const details = JSON.parse(order.details);
  const management = parseManagement(order);
  const existing = await db.prepare('SELECT * FROM shop_tracker_allocations WHERE order_id = ?').bind(id).first();
  if (existing && management.outcome === 'Cancelled' && management.shippingStatus !== 'Shipped' && !existing.released_at) {
    const release = Date.now();
    const [restored] = await db.batch([
      db.prepare(`WITH returns AS (
        SELECT listing_id, quantity FROM shop_tracker_allocations WHERE order_id = ? AND released_at IS NULL
      ) UPDATE shop_listings SET quantity = quantity + (SELECT quantity FROM returns WHERE listing_id = shop_listings.id),
        status = CASE WHEN status = 'sold' THEN 'available' ELSE status END,
        updated_at = ?, version = version + 1 WHERE id IN (SELECT listing_id FROM returns)
        AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND version = ?)`).bind(id, release, id, order.version),
      db.prepare(`UPDATE shop_tracker_allocations SET released_at = ? WHERE order_id = ? AND released_at IS NULL
        AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND version = ?)`).bind(release, id, id, order.version),
    ]);
    return json({ changed: restored.meta.changes > 0 });
  }
  if (existing || details.surprise || details.originalListing?.intent === 'ready' ||
      !['Details and Price Confirmed'].includes(management.productionStatus) || management.outcome !== 'Open' ||
      details.colors || details.placement || details.special || !details.size ||
      !Number.isSafeInteger(details.quantity) || details.quantity <= 0) return json({ changed: false });
  const lease = crypto.randomUUID();
  const listing = details.originalListing?.id || '';
  const [claimed] = await db.batch([
    db.prepare(`WITH eligible AS (
      SELECT l.id, l.quantity, COALESCE(SUM(l.quantity) OVER (
        ORDER BY CASE WHEN l.id = ? THEN 0 ELSE 1 END, l.quantity DESC, l.id
        ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
      ), 0) AS earlier
      FROM shop_listings l LEFT JOIN shop_tracker_policy p ON p.listing_id = l.id
      WHERE l.status = 'available' AND l.quantity > 0 AND COALESCE(p.one_of_a_kind, 0) = 0
      AND l.product = ? AND l.design = ? AND l.option_id = ? AND lower(trim(l.size)) = lower(trim(?))
    ) INSERT INTO shop_tracker_allocations (order_id, listing_id, quantity, lease)
      SELECT ?, id, MIN(quantity, ? - earlier), ? FROM eligible WHERE earlier < ?
      AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND version = ?)
      AND NOT EXISTS (SELECT 1 FROM shop_tracker_allocations WHERE order_id = ?)
      ON CONFLICT(order_id, listing_id) DO NOTHING`)
      .bind(listing, details.productId, details.designId || '', details.collection || '', details.size,
        id, details.quantity, lease, details.quantity, id, order.version, id),
    db.prepare(`WITH claims AS (SELECT listing_id, quantity FROM shop_tracker_allocations WHERE lease = ?)
      UPDATE shop_listings
      SET quantity = quantity - (SELECT quantity FROM claims WHERE listing_id = shop_listings.id),
      status = CASE WHEN quantity = (SELECT quantity FROM claims WHERE listing_id = shop_listings.id)
        THEN 'sold' ELSE status END, version = version + 1, updated_at = ?
      WHERE id IN (SELECT listing_id FROM claims)`).bind(lease, Date.now()),
  ]);
  return json({ changed: claimed.meta.changes > 0 });
}

async function moveStock(db, request) {
  const { id, items } = (await body(request)) || {};
  requireInput(typeof id === 'string' && uuid.test(id) && Array.isArray(items) && items.length && items.length <= 50 &&
    items.every(item => item && uuid.test(item.listing) && Number.isSafeInteger(item.quantity) &&
      item.quantity > 0 && item.quantity <= 999) &&
    new Set(items.map(item => item.listing)).size === items.length, 'Invalid stock movement.');
  const payload = JSON.stringify(items.map(({ listing, quantity }) => ({ listing, quantity })).sort((a, b) => a.listing.localeCompare(b.listing)));
  const repeat = async () => {
    const row = await db.prepare('SELECT items FROM shop_tracker_movements WHERE id = ?').bind(id).first();
    requireInput(!row || row.items === payload, 'This movement ID already has different quantities.', 409);
    return Boolean(row);
  };
  if (await repeat()) return json({ ok: true, duplicate: true });
  const lease = crypto.randomUUID();
  const [saved] = await db.batch([
    db.prepare(`INSERT INTO shop_tracker_movements (id, items, lease, created_at)
      SELECT ?, ?, ?, ? WHERE NOT EXISTS (
        SELECT 1 FROM json_each(?) AS i LEFT JOIN shop_listings l ON l.id = json_extract(i.value, '$.listing')
        WHERE l.id IS NULL OR l.status <> 'available' OR l.quantity < json_extract(i.value, '$.quantity'))
      ON CONFLICT(id) DO NOTHING`).bind(id, payload, lease, Date.now(), payload),
    db.prepare(`WITH movements AS (
      SELECT json_extract(i.value, '$.listing') id, json_extract(i.value, '$.quantity') units
      FROM shop_tracker_movements m, json_each(m.items) i WHERE m.id = ? AND m.lease = ?
    ) UPDATE shop_listings SET quantity = quantity - (SELECT units FROM movements WHERE id = shop_listings.id),
      status = CASE WHEN quantity = (SELECT units FROM movements WHERE id = shop_listings.id) THEN 'sold' ELSE status END,
      version = version + 1, updated_at = ? WHERE id IN (SELECT id FROM movements)`).bind(id, lease, Date.now()),
  ]);
  requireInput(saved.meta.changes === 1 || await repeat(), 'Shop stock changed. Review availability before recording the sale.', 409);
  return json({ ok: true });
}

async function recordRefund(db, request) {
  const { order, refund } = (await body(request)) || {};
  requireInput(typeof order === 'string' && orderId.test(order) && refund &&
    /^[a-f0-9]{32}$/.test(refund.id) && /^\d{4}-\d{2}-\d{2}$/.test(refund.date) &&
    ['net', 'tax', 'quantity'].every(field => Number.isSafeInteger(refund[field]) && refund[field] >= 0) &&
    refund.quantity > 0 && refund.net + refund.tax <= 100_000_000, 'Invalid refund record.');
  const snapshot = JSON.stringify({ id:refund.id, quantity:refund.quantity, net:refund.net, tax:refund.tax,
    date:refund.date, method:String(refund.method || '').slice(0, 60), reference:String(refund.reference || '').slice(0, 300),
    reason:String(refund.reason || '').slice(0, 1000) });
  const duplicate = async () => {
    const row = await db.prepare('SELECT order_id, payload FROM shop_tracker_refunds WHERE id = ?').bind(refund.id).first();
    requireInput(!row || (row.order_id === order && row.payload === snapshot), 'This refund ID has a different amount.', 409);
    return Boolean(row);
  };
  if (await duplicate()) return json({ ok:true });
  const amount = refund.net + refund.tax;
  const result = await db.prepare(`INSERT INTO shop_tracker_refunds (id, order_id, payload, amount)
    SELECT ?, id, ?, ? FROM orders WHERE id = ?
      AND (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE order_id = ? AND confirmed_at IS NOT NULL)
        >= ? + (SELECT COALESCE(SUM(amount), 0) FROM shop_tracker_refunds WHERE order_id = ?)
      AND json_extract(details, '$.quantity') >= ? + (SELECT COALESCE(SUM(json_extract(payload, '$.quantity')), 0)
        FROM shop_tracker_refunds WHERE order_id = ?)
    ON CONFLICT DO NOTHING`).bind(refund.id, snapshot, amount, order, order, amount, order, refund.quantity, order).run();
  requireInput(result.meta.changes === 1 || await duplicate(), 'Refund exceeds the confirmed payments or remaining units.', 409);
  return json({ ok:true });
}

export async function apparelSync(request, env, pathname) {
  const db = env.ORDERS_DB;
  requireInput(await authorize(request, env, db), 'Apparel synchronization authorization required.', 403);
  requireInput(db, 'Apparel synchronization storage is unavailable.', 503);
  const action = pathname.slice(base.length);
  const params = new URL(request.url).searchParams;
  const after = params.get('after') || '';
  if (request.method === 'GET') {
    if (action === 'catalog') {
      requireInput(!after || uuid.test(after), 'Invalid catalog page.');
      return json(await trackerListings(env, after));
    }
    if (action === 'orders') {
      requireInput(!after || orderId.test(after), 'Invalid order page.');
      return json(await orders(db, after));
    }
    if (/^photo\/[a-f0-9-]+$/.test(action)) return listingApi(request, env, '/api/owner/listing-photo/' + action.slice(6), true);
  } else if (request.method === 'POST') {
    if (action === 'allocate') return allocate(db, request);
    if (action === 'stock-sale') return moveStock(db, request);
    if (action === 'refund') return recordRefund(db, request);
    if (action === 'publish') return listingApi(request, env, '/api/owner/listings', true);
  }
  throw new RequestError('Apparel synchronization route not found.', 404);
}
