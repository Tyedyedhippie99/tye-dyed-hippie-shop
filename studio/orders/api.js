import { checkOwner, checkTurnstile } from './access.js';
import { deliverDue, maxAttempts } from './notifications.js';
import { approvalStages, customerApproved, outcomes, parseManagement, paymentBalance, productionStages, quoteTotal, shippingStages, workflowStatus } from './workflow.js';

export { statuses } from './workflow.js';
const methods = ['Zelle', 'Venmo', 'Cash App'];
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/;
const maxBody = 4_800_000;
const photoLimit = 1_500_000;
const emailPattern = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/u;
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};
const json = (value, status = 200) => Response.json(value, { status, headers: privateHeaders });

class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function requireInput(condition, message, status) {
  if (!condition) throw new RequestError(message, status);
}

function value(source, key, label, max, required = true) {
  const raw = source instanceof FormData ? source.get(key) : source[key];
  const string = typeof raw === 'string' ? raw.trim() : '';
  requireInput((!required || string) && string.length <= max && !string.includes('\0'), `Check the ${label} field.`);
  return string;
}

function choose(source, key, label, choices) {
  const string = value(source, key, label, 64);
  requireInput(choices.includes(string), `Select a valid ${label}.`);
  return string;
}

async function limitedRequest(request, limit = maxBody) {
  requireInput(Number(request.headers.get('Content-Length')) <= limit, 'The upload exceeds the size limit.', 413);
  requireInput(request.body, 'The request body is missing.');
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value: chunk } = await reader.read();
    if (done) break;
    size += chunk.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new RequestError('The upload exceeds the size limit.', 413);
    }
    parts.push(chunk);
  }
  return new Response(new Blob(parts), { headers: { 'Content-Type': request.headers.get('Content-Type') || '' } });
}

function imageType(bytes) {
  const begins = (...header) => header.every((byte, index) => bytes[index] === byte);
  if (begins(255, 216, 255)) return 'image/jpeg';
  if (begins(137, 80, 78, 71, 13, 10, 26, 10)) return 'image/png';
  if (begins(82, 73, 70, 70) && [87, 69, 66, 80].every((byte, index) => bytes[index + 8] === byte)) return 'image/webp';
  return null;
}

function measurement(form, name) {
  const display = value(form, name, `${name} measurement`, 8, false);
  if (!display) return null;
  const inches = Number(display);
  requireInput(/^\d+(?:\.\d{1,2})?$/.test(display) && inches >= 1 && inches <= 120 && Number.isInteger(inches * 4),
    `Enter the ${name} in inches, using quarter-inch increments.`);
  return inches;
}

function productInput(form, products) {
  const productId = value(form, 'product', 'product type', 64);
  const product = products.find(item => item.id === productId);
  requireInput(product, 'Choose a product.');
  const collection = value(form, 'collection', 'product combination', 64, Boolean(product.variants));
  const choice = product.variants?.find(([id]) => id === collection);
  requireInput(!collection || choice, 'Choose a combination for the selected product.');
  const overalls = product.overallsSizes?.map(entry => entry.name);
  let size;
  let additionalSizes = [];
  if (overalls) {
    size = choose(form, 'overallsSize', 'overalls size', overalls);
    additionalSizes = [...new Set(form.getAll('additionalOverallSizes'))];
    requireInput(additionalSizes.every(entry => overalls.includes(entry)), 'Choose a listed option for each overalls size.');
    requireInput(collection !== 'individual' || !additionalSizes.length, 'Additional sizes apply to matching or group overalls.');
  } else if (product.sizes) {
    size = choose(form, 'beddingSize', 'bedding size', product.sizes);
  } else if (productId === 'two-hearts-become-one') {
    const first = value(form, 'firstShirtSize', 'first shirt size', 45);
    const second = value(form, 'secondShirtSize', 'second shirt size', 45);
    size = `Shirt 1: ${first} · Shirt 2: ${second}`;
  } else {
    size = value(form, 'size', 'preferred size', 90);
  }
  return {
    productId,
    product: productId === 'other' ? value(form, 'otherProduct', 'garment or product type', 120) : product.name,
    collection: choice?.[0] || null,
    collectionName: choice?.[1] || null,
    size,
    ...(additionalSizes.length ? { additionalSizes } : {}),
    waist: productId === 'overalls' ? measurement(form, 'waist') : null,
    inseam: productId === 'overalls' ? measurement(form, 'inseam') : null,
  };
}

function orderInput(form, catalog) {
  const designId = value(form, 'design', 'signature design', 64);
  const design = catalog.designs.find(item => item.id === designId);
  requireInput(design, 'Select a signature design.');
  const photoId = value(form, 'inspiration', 'inspiration photograph', 64, false);
  const photo = catalog.photos.find(item => item.id === photoId);
  requireInput(!photoId || photo, 'Choose a photograph from the inspiration gallery.');

  const email = value(form, 'email', 'email address', 254);
  const phone = value(form, 'phone', 'phone number', 35);
  const desiredDate = value(form, 'desiredDate', 'desired completion date', 10, false);
  const quantity = Number(value(form, 'quantity', 'quantity', 3));
  const product = productInput(form, catalog.products);
  requireInput(emailPattern.test(email), 'Enter a valid email address.');
  requireInput(/^\+?[\d\s().-]+$/.test(phone) && phone.replace(/\D/g, '').length >= 7, 'Enter a valid phone number.');
  requireInput(Number.isInteger(quantity) && quantity >= 1 && quantity <= 999, 'Enter a quantity between 1 and 999.');
  if (product.productId === 'two-hearts-become-one') {
    requireInput(quantity === 2 && designId === 'hearts', 'Choose two matching heart shirts.');
    requireInput(!photo || photo.pair, 'Choose a photograph from the matching heart shirt examples.');
  }
  if (desiredDate) {
    const date = new Date(desiredDate + 'T00:00:00Z');
    requireInput(/^\d{4}-\d\d-\d\d$/.test(desiredDate) && !Number.isNaN(date.valueOf()) &&
      date.toISOString().slice(0, 10) === desiredDate, 'Select a valid completion date.');
  }
  return {
    customer: { name: value(form, 'name', 'customer name', 100), email, phone,
      contact: choose(form, 'contact', 'contact method', ['Email', 'Text', 'Phone call']) },
    details: { designId, designName: design.name, photo: photo || null, ...product,
      quantity, colors: value(form, 'colors', 'preferred colors', 240, false),
      special: value(form, 'special', 'special requests', 2000, false), desiredDate,
      fulfillment: choose(form, 'fulfillment', 'fulfillment method', ['Shipping', 'Local pickup']),
      payment: choose(form, 'payment', 'payment method', methods) },
  };
}

async function orderPhotos(form, key) {
  const files = form.getAll(key).filter(file => typeof file !== 'string' && file.size);
  requireInput(files.length <= 3, 'Upload up to three photos at a time.');
  return Promise.all(files.map(async file => {
    requireInput(file.size <= photoLimit, 'Each photo must be 1.5 MB or smaller.', 413);
    const data = await file.arrayBuffer();
    const mime = imageType(new Uint8Array(data));
    requireInput(mime, 'Photos must be JPEG, PNG, or WebP.');
    return { id: crypto.randomUUID(), mime, data, size: file.size };
  }));
}

function isEnabled(env) {
  let origin;
  try {
    origin = new URL(env.SITE_ORIGIN);
  } catch {
    return false;
  }
  return Boolean(env.ORDERS_ENABLED === 'true' && env.ORDERS_DB && origin.protocol === 'https:' && origin.origin === env.SITE_ORIGIN &&
    env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY && env.RESEND_API_KEY &&
    env.EMAIL_FROM && env.EMAIL_OWNER_TO && emailPattern.test(env.EMAIL_OWNER_TO) &&
    env.ACCESS_ISSUER && env.ACCESS_AUDIENCE && env.ACCESS_OWNER_EMAIL && emailPattern.test(env.ACCESS_OWNER_EMAIL));
}

async function readForm(request) {
  requireInput(request.headers.get('Content-Type')?.startsWith('multipart/form-data;'), 'Submit the custom request form.');
  try {
    return await (await limitedRequest(request)).formData();
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError('The form could not be read.');
  }
}

async function orderRoute(request, env, services) {
  requireInput(services.demo || isEnabled(env), 'Custom requests aren’t open yet.', 503);
  const form = await readForm(request);
  requireInput(!form.get('companyWebsite'), 'The request could not be accepted.');
  const key = value(form, 'requestKey', 'request key', 36);
  requireInput(uuid.test(key), 'Refresh the form and try again.');
  const db = env.ORDERS_DB;
  const find = () => db.prepare('SELECT id FROM orders WHERE request_key = ?').bind(key).first();
  const existing = await find();
  if (existing) return { requestNumber: existing.id, created: false };
  const token = form.get('cf-turnstile-response');
  requireInput(services.demo || (typeof token === 'string' && await checkTurnstile(token, env, env.SITE_ORIGIN)),
    'Please complete the spam check and try again.');
  const { customer, details } = orderInput(form, env.ORDER_CATALOG);
  const files = await orderPhotos(form, 'references');
  const id = 'TDH-' + crypto.randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase();
  const now = Date.now();
  try {
    await db.batch([
      db.prepare('INSERT INTO orders (id, request_key, created_at, customer, details) VALUES (?, ?, ?, ?, ?)')
        .bind(id, key, now, JSON.stringify(customer), JSON.stringify(details)),
      ...files.map(photo => db.prepare('INSERT INTO order_photos (id, order_id, mime, size, data) VALUES (?, ?, ?, ?, ?)')
        .bind(photo.id, id, photo.mime, photo.size, photo.data)),
      ...(env.EMAIL_CUSTOMER_CONFIRMATION === 'false' ? ['owner'] : ['owner', 'customer'])
        .map(kind => db.prepare('INSERT INTO order_email (order_id, kind, due_at) VALUES (?, ?, ?)').bind(id, kind, now)),
    ]);
  } catch (error) {
    const retry = await find();
    if (retry) return { requestNumber: retry.id, created: false };
    throw error;
  }
  return { requestNumber: id, created: true };
}

function verifiedDetails(env) {
  try {
    const supplied = JSON.parse(env.VERIFIED_PAYMENT_DETAILS || '{}');
    return Object.fromEntries(methods.flatMap(method => {
      const entry = supplied[method];
      return entry?.verified === true && typeof entry.instructions === 'string' && entry.instructions.trim()
        ? [[method, entry.instructions.trim().slice(0, 1000)]] : [];
    }));
  } catch {
    return {};
  }
}

async function orderDetails(db, order) {
  const id = order.id;
  const [attachments, artwork, payments, emails] = await Promise.all([
    db.prepare('SELECT id, mime, size FROM order_photos WHERE order_id = ?').bind(id).all(),
    db.prepare('SELECT id, mime, size FROM completed_order_photos WHERE order_id = ? ORDER BY uploaded_at, sequence, id').bind(id).all(),
    db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY recorded_at, id').bind(id).all(),
    db.prepare('SELECT kind, attempt, sent_at, due_at FROM order_email WHERE order_id = ? ORDER BY kind').bind(id).all(),
  ]);
  const management = parseManagement(order);
  const paid = payments.results.reduce((sum, payment) => sum + (payment.confirmed_at ? payment.amount : 0), 0);
  const balance = paymentBalance(management, paid, payments.results.some(payment => !payment.confirmed_at));
  return { id, createdAt: order.created_at, version: order.version, customer: JSON.parse(order.customer),
    details: JSON.parse(order.details), status: workflowStatus(management, balance), management, attachments: attachments.results,
    artwork: artwork.results, payments: payments.results, emails: emails.results, balance };
}

async function readJson(request) {
  requireInput(request.headers.get('Content-Type')?.startsWith('application/json'), 'Expected order data in JSON.');
  try {
    const data = await (await limitedRequest(request, 8192)).json();
    requireInput(data && typeof data === 'object' && !Array.isArray(data), 'Invalid order data.');
    return data;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError('Invalid order data.');
  }
}

function cents(data, key, optional = false) {
  const amount = data[key];
  if (optional && amount === null) return null;
  requireInput(Number.isSafeInteger(amount) && amount >= 0 && amount <= 100_000_000, 'Enter a valid dollar amount.');
  return amount;
}

async function updateOrder(db, order, request) {
  const data = await readJson(request);
  requireInput(Number.isInteger(data.version) && data.version === order.version,
    'This order changed. Reload it before saving updates.', 409);
  requireInput(!Object.hasOwn(data, 'status'), 'Update production, approval, or shipping separately.');
  const previous = parseManagement(order);
  const management = { ...previous };
  for (const key of ['artwork', 'tax', 'shipping']) {
    if (Object.hasOwn(data, key)) management[key] = cents(data, key, key === 'artwork');
  }
  for (const [key, label, limit] of [
    ['agreedPayment', 'agreed payment method', 40], ['notes', 'production notes', 4000],
    ['carrier', 'carrier', 100], ['tracking', 'tracking number', 120],
  ]) {
    if (Object.hasOwn(data, key)) management[key] = value(data, key, label, limit, false);
  }
  requireInput(!management.agreedPayment || methods.includes(management.agreedPayment), 'Select a valid payment method.');
  for (const [key, label, choices] of [
    ['productionStatus', 'production stage', productionStages], ['approvalStatus', 'photo approval stage', approvalStages],
    ['shippingStatus', 'shipping stage', shippingStages], ['outcome', 'order outcome', outcomes],
  ]) {
    if (Object.hasOwn(data, key)) management[key] = choose(data, key, label, choices);
  }
  if (management.approvalStatus !== approvalStages[0]) {
    requireInput(management.productionStatus === 'Artwork Finished',
      'Mark the artwork finished before updating photo approval.', 409);
    if (management.approvalStatus !== previous.approvalStatus) {
      const photo = await db.prepare('SELECT id FROM completed_order_photos WHERE order_id = ? LIMIT 1').bind(order.id).first();
      requireInput(photo, 'Upload a completed artwork photograph before recording photo approval.', 409);
    }
  }

  const approved = management.approvalStatus === customerApproved;
  if (Object.hasOwn(data, 'paymentRequested')) {
    requireInput(typeof data.paymentRequested === 'boolean', 'Select a valid payment request status.');
    requireInput(!data.paymentRequested || approved, 'Record customer approval of the finished photographs before requesting payment.', 409);
    management.paymentRequested = data.paymentRequested;
  }
  if (!approved) management.paymentRequested = false;
  management.approvedAt = approved ? previous.approvedAt || Date.now() : null;

  const total = quoteTotal(management);
  const shippingChanged = management.shippingStatus !== previous.shippingStatus;
  const requiresPayment = management.shippingStatus !== shippingStages[0] &&
    (shippingChanged || total !== quoteTotal(previous) || approved !== (previous.approvalStatus === customerApproved));
  if (requiresPayment) {
    requireInput(approved, 'Record customer approval of the finished photographs before shipping.', 409);
    requireInput(total > 0, 'Enter the agreed price and confirm full payment before shipping.', 409);
  }
  // Check the confirmed ledger in the same statement that changes the shipping stage.
  const paymentGuard = requiresPayment
    ? ' AND (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE order_id = orders.id AND confirmed_at IS NOT NULL) >= ?'
    : '';
  const updated = await db.prepare(`UPDATE orders SET management = ?, version = version + 1 WHERE id = ? AND version = ?${paymentGuard}`)
    .bind(JSON.stringify(management), order.id, order.version, ...(requiresPayment ? [total] : [])).run();
  if (requiresPayment && updated.meta.changes !== 1) {
    const latest = await db.prepare('SELECT version FROM orders WHERE id = ?').bind(order.id).first();
    if (latest?.version === order.version) throw new RequestError('Confirm full payment before setting Ready to Ship or Shipped.', 409);
  }
  requireInput(updated.meta.changes === 1, 'This order changed. Reload it before saving updates.', 409);
}

async function uploadArtwork(db, orderId, request) {
  const form = await readForm(request);
  const key = value(form, 'uploadKey', 'upload key', 36);
  requireInput(uuid.test(key), 'Reload the order before uploading photographs.');
  const files = await orderPhotos(form, 'artwork');
  requireInput(files.length, 'Choose completed artwork photographs to upload.');
  const now = Date.now();
  await db.batch(files.map((photo, index) => db.prepare(`INSERT INTO completed_order_photos
    (id, order_id, mime, size, data, uploaded_at, upload_key, sequence) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (order_id, upload_key, sequence) DO NOTHING`)
    .bind(photo.id, orderId, photo.mime, photo.size, photo.data, now, key, index)));
}

async function ownerApi(request, env, pathname, ctx, services) {
  const db = env.ORDERS_DB;
  requireInput(db, 'Order storage hasn’t been configured.', 503);
  if (pathname === '/api/owner/orders' && request.method === 'GET') {
    const offset = new URL(request.url).searchParams.get('offset') || '0';
    requireInput(/^\d{1,6}$/.test(offset), 'Invalid page.');
    const { results } = await db.prepare(`SELECT id, created_at, customer, details, status, management,
      (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE order_id = orders.id AND confirmed_at IS NOT NULL) AS paid
      FROM orders ORDER BY created_at DESC, id DESC LIMIT 26 OFFSET ?`).bind(Number(offset)).all();
    return json({ orders: results.slice(0, 25).map(order => {
      const management = parseManagement(order);
      return { id: order.id, createdAt: order.created_at, name: JSON.parse(order.customer).name,
        design: JSON.parse(order.details).designName, status: workflowStatus(management, paymentBalance(management, order.paid, false)) };
    }),
      next: results.length > 25 ? Number(offset) + 25 : null, demo: Boolean(env.DEMO_MARKER) });
  }

  const path = pathname.match(/^\/api\/owner\/orders\/(TDH-[A-F\d]{16})(?:\/(payments|photos|artwork-photos|retry-email)(?:\/([a-f\d-]{36})(\/confirm)?)?)?$/);
  requireInput(path, 'Order page not found.', 404);
  const [, id, action, item, confirm] = path;
  const order = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  requireInput(order, 'Order not found.', 404);
  if ((action === 'photos' || action === 'artwork-photos') && item && !confirm && request.method === 'GET') {
    const table = action === 'photos' ? 'order_photos' : 'completed_order_photos';
    const photo = await db.prepare(`SELECT mime, data FROM ${table} WHERE order_id = ? AND id = ?`).bind(id, item).first();
    requireInput(photo, 'Photo not found.', 404);
    return new Response(new Uint8Array(photo.data), { headers: { ...privateHeaders, 'Content-Type': photo.mime,
      'Content-Disposition': 'inline', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
  }
  if (!action && request.method === 'GET') {
    const detail = await orderDetails(db, order);
    const paymentDetails = detail.management.approvalStatus === customerApproved ? verifiedDetails(env) : {};
    return json({ order: detail, paymentDetails, productionStages, approvalStages, shippingStages, outcomes, methods,
      demo: Boolean(services.demo) });
  }
  requireInput(request.method === 'POST', 'Method not allowed.', 405);
  if (!action) await updateOrder(db, order, request);
  else if (action === 'artwork-photos' && !item) await uploadArtwork(db, id, request);
  else if (action === 'retry-email' && !item) {
    requireInput(services.demo || isEnabled(env), 'Email delivery hasn’t been configured.', 503);
    const now = Date.now();
    await db.prepare(`UPDATE order_email SET due_at = ?, attempt = 0, lease = NULL
      WHERE order_id = ? AND sent_at IS NULL AND (lease IS NULL OR due_at <= ?)`).bind(now, id, now).run();
    ctx.waitUntil(deliverDue(env, { orderId: id, send: services.send }).catch(() => {}));
  }
  else if (action === 'payments' && !item) {
    const data = await readJson(request);
    const amount = cents(data, 'amount');
    const method = choose(data, 'method', 'payment method', methods);
    requireInput(amount > 0 && typeof data.paymentKey === 'string' && uuid.test(data.paymentKey), 'Enter a payment amount greater than zero.');
    const recorded = await db.prepare(`INSERT INTO payments (id, order_id, method, amount, recorded_at)
      SELECT ?, id, ?, ?, ? FROM orders WHERE id = ? AND json_extract(management, '$.approvalStatus') = ?
      ON CONFLICT(id) DO NOTHING`).bind(data.paymentKey, method, amount, Date.now(), id, customerApproved).run();
    if (!recorded.meta.changes) {
      const previous = await db.prepare('SELECT amount, method FROM payments WHERE id = ? AND order_id = ?')
        .bind(data.paymentKey, id).first();
      requireInput(previous?.amount === amount && previous.method === method,
        'Record customer approval of the finished photographs before recording payment.', 409);
    }
  } else if (action === 'payments' && confirm) {
    const updated = await db.prepare(`UPDATE payments SET confirmed_at = COALESCE(confirmed_at, ?) WHERE id = ? AND order_id = ?
      AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND json_extract(management, '$.approvalStatus') = ?)`)
      .bind(Date.now(), item, id, id, customerApproved).run();
    requireInput(updated.meta.changes === 1, 'Confirm an existing payment after recording the customer’s photo approval.', 409);
  } else throw new RequestError('Order page not found.', 404);
  return json({ ok: true });
}

export async function handleOrderRequest(request, env, ctx, services = {}) {
  const pathname = decodeURIComponent(new URL(request.url).pathname);
  const ownerPage = pathname === '/owner' || pathname.startsWith('/owner/');
  const ownerApiPath = pathname === '/api/owner' || pathname.startsWith('/api/owner/');
  try {
    if (ownerPage || ownerApiPath) {
      const allowed = services.owner ? await services.owner(request) : await checkOwner(request, env);
      requireInput(allowed, 'Owner sign-in required.', 403);
      if (ownerPage) {
        const page = await env.ASSETS.fetch(request);
        const headers = new Headers(page.headers);
        for (const [key, value] of Object.entries(privateHeaders)) headers.set(key, value);
        return new Response(page.body, { status: page.status, headers });
      }
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const origin = request.headers.get('Origin');
      requireInput(origin && (origin === env.SITE_ORIGIN || services.localOrigins?.includes(origin)), 'Invalid request origin.', 403);
    }
    if (ownerApiPath) return await ownerApi(request, env, pathname, ctx, services);
    if (pathname === '/api/custom/config' && request.method === 'GET') {
      return json({ enabled: services.demo || isEnabled(env), demo: Boolean(services.demo),
        siteKey: services.demo ? null : env.TURNSTILE_SITE_KEY || null, catalog: env.ORDER_CATALOG });
    }
    if (pathname === '/api/custom/requests' && request.method === 'POST') {
      const { requestNumber, created } = await orderRoute(request, env, services);
      ctx.waitUntil(deliverDue(env, { orderId: requestNumber, send: services.send }).catch(() => {}));
      return json({ requestNumber }, created ? 201 : 200);
    }
    return json({ error: 'Page not found.' }, 404);
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    return json({ error: 'The request could not be completed right now. Please try again.' }, 503);
  }
}
