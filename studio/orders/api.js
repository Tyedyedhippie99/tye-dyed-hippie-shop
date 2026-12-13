import { apparelSync } from './tracker.js';
import { checkOwner, checkTurnstile } from './access.js';
import { currentPricing, pricedOrder, pricingRoute } from './pricing-store.js';
import { surpriseModes } from './pricing.js';
import { handleArtInAction } from './art-in-action.js';
import { listingApi, listingImageData, listingReference } from './listings.js';
import { imageType, preserveLegacyReferences, referenceImage, referenceStatements, referenceUrl } from './references.js';
import { orderChannel, recordReferral, referralReport } from './referrals.js';
import { emailPattern, json, limitedRequest, privateHeaders, readForm, RequestError, requireInput, value } from './request.js';
import { deliverDue, maxAttempts } from './notifications.js';
import { approvalStages, customerApproved, outcomes, parseManagement, paymentBalance, productionStages, quoteTotal, shippingStages, workflowStatus } from './workflow.js';

export { statuses } from './workflow.js';
const methods = ['Zelle', 'Venmo', 'Cash App'];
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/;
const photoLimit = 1_500_000;
const isStockOrder = details => details.originalListing?.intent === 'ready';
const canRecordPayment = (details, management) => isStockOrder(details)
  ? Boolean(management.stockConfirmation) && management.outcome === 'Open' : management.approvalStatus === customerApproved;
function choose(source, key, label, choices) {
  const string = value(source, key, label, 64);
  requireInput(choices.includes(string), `Select a valid ${label}.`);
  return string;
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

function orderInput(form, catalog, pricing, reference) {
  const ready = reference?.intent === 'ready';
  const designId = ready ? reference.design : value(form, 'design', 'signature design', 64);
  const design = catalog.designs.find(item => item.id === designId);
  requireInput(pricing || design, 'Select a signature design.');
  const photoId = value(form, 'inspiration', 'inspiration photograph', 64, false);
  const photo = reference?.photo || catalog.photos.find(item => item.id === photoId);
  requireInput(!photoId || photo, 'Choose a photograph from the inspiration gallery.');

  const email = value(form, 'email', 'email address', 254);
  const phone = value(form, 'phone', 'phone number', 35);
  const desiredDate = ready ? '' : value(form, 'desiredDate', 'desired completion date', 10, false);
  const quantity = Number(value(form, 'quantity', 'quantity', 3));
  requireInput(Number.isInteger(quantity) && quantity >= 1 && quantity <= 999, 'Enter a quantity between 1 and 999.');
  const fulfillment = choose(form, 'fulfillment', 'fulfillment method', ['Shipping', 'Local pickup']);
  let product;
  if (ready) {
    requireInput(quantity <= reference.quantity && reference.priceMinor > 0, 'Check the quantity available on this listing.');
    product = { productId: reference.product, product: reference.name, designId: reference.design,
      designName: pricing.book.designs[reference.design] || 'Original piece', size: reference.size || null,
      destination: value(form, 'destination', 'shipping ZIP code or destination', 120, fulfillment === 'Shipping'),
      pricing: { base: reference.priceMinor * quantity, subtotal: reference.priceMinor * quantity, unit: 'item',
        quantity, version: pricing.version, limited: [] } };
  } else product = pricing ? pricedOrder(form, pricing, quantity, fulfillment) : productInput(form, catalog.products);
  if (!ready && pricing && product.productId === 'overalls') Object.assign(product, { waist: measurement(form, 'waist'), inseam: measurement(form, 'inseam') });
  requireInput(emailPattern.test(email), 'Enter a valid email address.');
  requireInput(/^\+?[\d\s().-]+$/.test(phone) && phone.replace(/\D/g, '').length >= 7, 'Enter a valid phone number.');
  if (!ready && product.productId === 'two-hearts-become-one') {
    if (!pricing) requireInput(quantity === 2 && designId === 'hearts', 'Choose two matching heart shirts.');
    requireInput(!photo || photo.pair || reference, 'Choose a photograph from the matching heart shirt examples.');
  }
  if (desiredDate) {
    const date = new Date(desiredDate + 'T00:00:00Z');
    requireInput(/^\d{4}-\d\d-\d\d$/.test(desiredDate) && !Number.isNaN(date.valueOf()) &&
      date.toISOString().slice(0, 10) === desiredDate, 'Select a valid completion date.');
  }
  const fallback = photo ? (catalog.shares?.find(item => item.id === 'art:' + photo.id) ||
    { id: photo.id, name: photo.title || photo.alt, referenceDesign: photo.design }) : null;
  const original = reference || fallback;
  const originListing = original ? { id: original.id, name: original.name, path: original.path || null,
    designId: original.referenceDesign || null,
    designName: pricing?.book.designs[original.referenceDesign] || catalog.designs.find(item => item.id === original.referenceDesign)?.name || null,
    availability: original.availability || null, priceMinor: original.priceMinor ?? null, intent: original.intent || 'custom' } : null;
  const tracked = reference?.trackId || (photo ? 'art:' + photo.id : design ? 'design:' + design.id : 'offer:' + product.productId);
  return {
    customer: { name: value(form, 'name', 'customer name', 100), email, phone,
      contact: choose(form, 'contact', 'contact method', ['Email', 'Text', 'Phone call']) },
    details: { designId, designName: design?.name, photo: photo || null, ...product,
      quantity, originalListing: originListing, attribution: { listing: tracked, channel: orderChannel(form.get('referral')) },
      colors: ready ? '' : value(form, 'colors', 'preferred colors', 240, false),
      placement: ready ? '' : value(form, 'placement', 'preferred color placement', 400, false),
      special: value(form, 'special', 'special requests', 2000, false), desiredDate,
      fulfillment,
      payment: ready ? null : choose(form, 'payment', 'payment method', methods) },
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
  const pricing = env.ORDER_CATALOG.priced ? await currentPricing(env) : null;
  const surprise = value(form, 'surprise', 'Surprise Me option', 20, false);
  if (surprise) {
    requireInput(pricing && Object.hasOwn(surpriseModes, surprise) && !form.get('listing'), 'Choose a valid Surprise Me option.');
    form.set('product', 'shirt');
    form.set('design', 'standard');
    form.set('quantity', '1');
    for (const key of ['intent', 'collection', 'inspiration', 'colors', 'placement', 'references', 'extraPairs']) form.delete(key);
  }
  const reference = await listingReference(env, value(form, 'listing', 'original listing', 120, false),
    value(form, 'inspiration', 'inspiration photograph', 64, false), value(form, 'intent', 'request type', 12, false));
  const { customer, details } = orderInput(form, env.ORDER_CATALOG, pricing, reference);
  if (surprise) {
    details.surprise = surprise;
    details.designId = 'artist-choice';
    details.designName = surpriseModes[surprise];
    details.attribution.listing = 'offer:surprise-' + surprise;
  }
  const inStock = isStockOrder(details);
  const files = inStock ? [] : await orderPhotos(form, 'references');
  const id = 'TDH-' + crypto.randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase();
  const now = Date.now();
  const image = await listingImageData(env, reference);
  const snapshot = details.photo && (image || env.ASSETS)
    ? await referenceStatements(env, id, details.photo, image) : [];
  const stockGuard = inStock ? `WHERE EXISTS (SELECT 1 FROM shop_listings
    WHERE id = ? AND status = 'available' AND quantity >= ? AND price = ?)` : '';
  try {
    const [saved] = await db.batch([
      db.prepare(`INSERT INTO orders (id, request_key, created_at, customer, details) SELECT ?, ?, ?, ?, ? ${stockGuard}`)
        .bind(id, key, now, JSON.stringify(customer), JSON.stringify(details),
          ...(inStock ? [reference.id, details.quantity, reference.priceMinor] : [])),
      ...snapshot,
      ...files.map(photo => db.prepare('INSERT INTO order_photos (id, order_id, mime, size, data) VALUES (?, ?, ?, ?, ?)')
        .bind(photo.id, id, photo.mime, photo.size, photo.data)),
      ...(env.EMAIL_CUSTOMER_CONFIRMATION === 'false' ? ['owner'] : ['owner', 'customer'])
        .map(kind => db.prepare('INSERT INTO order_email (order_id, kind, due_at) SELECT id, ?, ? FROM orders WHERE id = ?').bind(kind, now, id)),
    ]);
    requireInput(saved.meta.changes === 1, 'This item’s availability or price changed. Refresh the product page and try again.', 409);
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
  const details = JSON.parse(order.details);
  const paid = payments.results.reduce((sum, payment) => sum + (payment.confirmed_at ? payment.amount : 0), 0);
  const balance = paymentBalance(management, paid, payments.results.some(payment => !payment.confirmed_at));
  return { id, createdAt: order.created_at, version: order.version, customer: JSON.parse(order.customer),
    details, paymentAllowed: canRecordPayment(details, management), reference: order.reference_token ? referenceUrl(order.reference_token) : null,
    status: workflowStatus(management, balance), management, attachments: attachments.results,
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

async function confirmStock(db, order, request) {
  const details = JSON.parse(order.details);
  const management = parseManagement(order);
  requireInput(isStockOrder(details), 'This request does not reference in-stock inventory.', 409);
  if (management.stockConfirmation) return;
  const { version } = await readJson(request);
  requireInput(version === order.version && management.outcome === 'Open', 'This request changed or is closed. Reload it before confirming stock.', 409);
  const listing = details.originalListing.id;
  const quantity = details.quantity;
  requireInput(uuid.test(listing) && Number.isInteger(quantity) && quantity > 0, 'The original inventory details are unavailable.', 409);
  const confirmation = crypto.randomUUID();
  management.stockConfirmation = confirmation;
  management.productionStatus = 'Details and Price Confirmed';
  management.artwork ??= details.pricing?.subtotal ?? null;
  const [confirmed, inventory] = await db.batch([
    db.prepare(`UPDATE orders SET management = ?, version = version + 1 WHERE id = ? AND version = ?
      AND EXISTS (SELECT 1 FROM shop_listings WHERE id = ? AND status = 'available' AND quantity >= ?)`)
      .bind(JSON.stringify(management), order.id, version, listing, quantity),
    db.prepare(`UPDATE shop_listings SET quantity = quantity - ?, status = CASE WHEN quantity = ? THEN 'sold' ELSE status END,
      updated_at = ?, version = version + 1 WHERE id = ?
      AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND json_extract(management, '$.stockConfirmation') = ?)`)
      .bind(quantity, quantity, Date.now(), listing, order.id, confirmation),
  ]);
  requireInput(confirmed.meta.changes === 1 && inventory.meta.changes === 1,
    'This item no longer has enough available stock, or the request changed. Reload before trying again.', 409);
}

async function updateOrder(db, order, request) {
  const data = await readJson(request);
  requireInput(Number.isInteger(data.version) && data.version === order.version,
    'This order changed. Reload it before saving updates.', 409);
  requireInput(!Object.hasOwn(data, 'status'), 'Update production, approval, or shipping separately.');
  const details = JSON.parse(order.details);
  const ready = isStockOrder(details);
  requireInput(!ready || !['productionStatus', 'approvalStatus'].some(key => Object.hasOwn(data, key)),
    'Use Confirm order and update stock for in-stock requests.', 409);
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
  if (!ready && management.approvalStatus !== approvalStages[0]) {
    requireInput(management.productionStatus === 'Artwork Finished',
      'Mark the artwork finished before updating photo approval.', 409);
    if (management.approvalStatus !== previous.approvalStatus) {
      const photo = await db.prepare('SELECT id FROM completed_order_photos WHERE order_id = ? LIMIT 1').bind(order.id).first();
      requireInput(photo, 'Upload a completed artwork photograph before recording photo approval.', 409);
    }
  }

  const approved = canRecordPayment(details, management);
  const approvalHint = ready ? 'Confirm this order and update its stock first.' : 'Record customer approval of the finished photographs first.';
  if (Object.hasOwn(data, 'paymentRequested')) {
    requireInput(typeof data.paymentRequested === 'boolean', 'Select a valid payment request status.');
    requireInput(!data.paymentRequested || approved, approvalHint, 409);
    management.paymentRequested = data.paymentRequested;
  }
  if (!approved) management.paymentRequested = false;
  if (!ready) management.approvedAt = approved ? previous.approvedAt || Date.now() : null;

  const total = quoteTotal(management);
  const shippingChanged = management.shippingStatus !== previous.shippingStatus;
  const approvalChanged = approved !== canRecordPayment(details, previous) && (!ready || management.outcome === 'Open');
  const requiresPayment = management.shippingStatus !== shippingStages[0] &&
    (shippingChanged || total !== quoteTotal(previous) || approvalChanged);
  if (requiresPayment) {
    requireInput(approved, approvalHint, 409);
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
    const params = new URL(request.url).searchParams;
    const offset = params.get('offset') || '0';
    const queue = params.get('view') === 'production';
    requireInput(/^\d{1,6}$/.test(offset), 'Invalid page.');
    if (env.ASSETS) ctx.waitUntil(preserveLegacyReferences(env).catch(() => {}));
    const { results } = await db.prepare(`SELECT id, created_at, customer, details, status, management,
      (SELECT token FROM order_design_references WHERE order_id = orders.id) AS reference_token,
      (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE order_id = orders.id AND confirmed_at IS NOT NULL) AS paid
      FROM orders ${queue ? "WHERE COALESCE(json_extract(management, '$.outcome'), CASE WHEN status IN ('Completed','Cancelled') THEN status ELSE 'Open' END) = 'Open' AND COALESCE(json_extract(management, '$.shippingStatus'), status) <> 'Shipped' AND COALESCE(json_extract(management, '$.productionStatus'), status) IN ('Details and Price Confirmed','Order Confirmed','In Production','Artwork Finished')" : ''}
      ORDER BY created_at ${queue ? 'ASC' : 'DESC'}, id DESC LIMIT 26 OFFSET ?`).bind(Number(offset)).all();
    return json({ orders: results.slice(0, 25).map(order => {
      const management = parseManagement(order);
      const details = JSON.parse(order.details);
      return { id: order.id, createdAt: order.created_at, name: JSON.parse(order.customer).name,
        reference: order.reference_token ? referenceUrl(order.reference_token) : details.photo?.src,
        alt: details.photo?.alt, production: details.product, size: details.size, quantity: details.quantity,
        colors: details.colors, placement: details.placement, instructions: details.special,
        design: details.originalListing?.name || details.designName, status: workflowStatus(management, paymentBalance(management, order.paid, false)) };
    }),
      next: results.length > 25 ? Number(offset) + 25 : null, demo: Boolean(env.DEMO_MARKER) });
  }

  const path = pathname.match(/^\/api\/owner\/orders\/(TDH-[A-F\d]{16})(?:\/(payments|photos|artwork-photos|retry-email|confirm-stock)(?:\/([a-f\d-]{36})(\/confirm)?)?)?$/);
  requireInput(path, 'Order page not found.', 404);
  const [, id, action, item, confirm] = path;
  const order = await db.prepare(`SELECT *, (SELECT token FROM order_design_references WHERE order_id = orders.id) AS reference_token
    FROM orders WHERE id = ?`).bind(id).first();
  requireInput(order, 'Order not found.', 404);
  if ((action === 'photos' || action === 'artwork-photos') && item && !confirm && request.method === 'GET') {
    const table = action === 'photos' ? 'order_photos' : 'completed_order_photos';
    const photo = await db.prepare(`SELECT mime, data FROM ${table} WHERE order_id = ? AND id = ?`).bind(id, item).first();
    requireInput(photo, 'Photo not found.', 404);
    return new Response(new Uint8Array(photo.data), { headers: { ...privateHeaders, 'Content-Type': photo.mime,
      'Content-Disposition': 'inline', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
  }
  if (!action && request.method === 'GET') {
    if (!order.reference_token && env.ASSETS) {
      const photo = JSON.parse(order.details).photo;
      if (photo) try {
        await db.batch(await referenceStatements(env, id, photo));
        order.reference_token = (await db.prepare('SELECT token FROM order_design_references WHERE order_id = ?').bind(id).first())?.token;
      } catch {}
    }
    const detail = await orderDetails(db, order);
    const paymentDetails = detail.paymentAllowed ? verifiedDetails(env) : {};
    return json({ order: detail, paymentDetails, productionStages, approvalStages, shippingStages, outcomes, methods,
      demo: Boolean(services.demo) });
  }
  requireInput(request.method === 'POST', 'Method not allowed.', 405);
  const ready = isStockOrder(JSON.parse(order.details));
  const paymentGuard = ready ? "json_extract(management, '$.stockConfirmation') IS NOT NULL AND json_extract(management, '$.outcome') = 'Open'"
    : "json_extract(management, '$.approvalStatus') = 'Customer Approved'";
  const paymentHint = ready ? 'Confirm the in-stock order before recording payment.' : 'Record customer approval of the finished photographs before recording payment.';
  if (!action) await updateOrder(db, order, request);
  else if (action === 'confirm-stock' && !item) await confirmStock(db, order, request);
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
      SELECT ?, id, ?, ?, ? FROM orders WHERE id = ? AND ${paymentGuard}
      ON CONFLICT(id) DO NOTHING`).bind(data.paymentKey, method, amount, Date.now(), id).run();
    if (!recorded.meta.changes) {
      const previous = await db.prepare('SELECT amount, method FROM payments WHERE id = ? AND order_id = ?')
        .bind(data.paymentKey, id).first();
      requireInput(previous?.amount === amount && previous.method === method, paymentHint, 409);
    }
  } else if (action === 'payments' && confirm) {
    const updated = await db.prepare(`UPDATE payments SET confirmed_at = COALESCE(confirmed_at, ?) WHERE id = ? AND order_id = ?
      AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND ${paymentGuard})`)
      .bind(Date.now(), item, id, id).run();
    requireInput(updated.meta.changes === 1, ready ? 'Confirm an existing payment for an open, confirmed in-stock order.'
      : 'Confirm an existing payment after recording the customer’s photo approval.', 409);
  } else throw new RequestError('Order page not found.', 404);
  return json({ ok: true });
}

export async function handleOrderRequest(request, env, ctx, services = {}) {
  const pathname = decodeURIComponent(new URL(request.url).pathname);
  const ownerPage = pathname === '/owner' || pathname.startsWith('/owner/');
  const ownerApiPath = pathname === '/api/owner' || pathname.startsWith('/api/owner/');
  try {
    if (pathname.startsWith('/api/apparel-sync/v1/')) return await apparelSync(request, env, pathname);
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
    if (pathname === '/api/art-in-action' || pathname.startsWith('/api/art-in-action/') ||
        pathname === '/api/owner/art-in-action' || pathname.startsWith('/api/owner/art-in-action/')) {
      return await handleArtInAction(request, env, pathname, services);
    }
    if (pathname === '/api/listings' || pathname === '/api/owner/listings' || pathname.startsWith('/api/owner/listing-photo/') ||
        pathname.startsWith('/artwork-image/')) return await listingApi(request, env, pathname, ownerApiPath);
    const savedPhoto = pathname.match(/^\/api\/design-reference\/([a-f\d-]{36})$/)?.[1];
    if (savedPhoto && ['GET', 'HEAD'].includes(request.method)) {
      requireInput(env.ORDERS_DB, 'Photograph not found.', 404);
      return await referenceImage(env.ORDERS_DB, savedPhoto, request.method);
    }
    if (pathname === '/api/shop-referral') return await recordReferral(request, env);
    if (ownerApiPath && pathname === '/api/owner/shop-referrals' && request.method === 'GET') return await referralReport(env);
    if (pathname === '/api/pricing' || pathname === '/api/owner/pricing') return await pricingRoute(request, env, ownerApiPath);
    if (ownerApiPath) return await ownerApi(request, env, pathname, ctx, services);
    if (pathname === '/api/custom/config' && request.method === 'GET') {
      const pricing = env.ORDER_CATALOG.priced ? await currentPricing(env) : null;
      const params = new URL(request.url).searchParams;
      const reference = await listingReference(env, params.get('listing')?.slice(0, 120), params.get('photo')?.slice(0, 64), params.get('intent'));
      if (reference) delete reference.data;
      const { shares, categories, ...catalog } = env.ORDER_CATALOG;
      return json({ enabled: services.demo || isEnabled(env), demo: Boolean(services.demo), pricing, reference,
        siteKey: services.demo ? null : env.TURNSTILE_SITE_KEY || null, catalog });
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
