import { defaultPricing, priceEstimate, priceRule, validatePricing } from './pricing.js';
import { json, limitedRequest, RequestError, requireInput, value } from './request.js';

export async function currentPricing(env) {
  const row = env.ORDERS_DB && await env.ORDERS_DB.prepare('SELECT version, settings FROM storefront_pricing WHERE id = 1').first();
  return row ? { version: row.version, book: JSON.parse(row.settings) } : { version: 0, book: defaultPricing };
}

export async function pricingRoute(request, env, owner) {
  if (request.method === 'GET') return json(await currentPricing(env));
  requireInput(owner && request.method === 'POST', 'Method not allowed.', 405);
  requireInput(env.ORDERS_DB, 'Pricing storage hasn’t been configured.', 503);
  requireInput(request.headers.get('Content-Type')?.startsWith('application/json'), 'Expected pricing data in JSON.');
  let input;
  try {
    input = await (await limitedRequest(request, 300_000)).json();
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError('Invalid pricing data.');
  }
  const { book, version } = input || {};
  requireInput(Number.isSafeInteger(version) && version >= 0, 'Refresh the pricing page before saving.');
  const error = validatePricing(book);
  requireInput(!error, error);
  const settings = JSON.stringify(book);
  const db = env.ORDERS_DB;
  const row = version === 0
    ? await db.prepare('INSERT INTO storefront_pricing (id, version, settings) VALUES (1, 1, ?) ON CONFLICT DO NOTHING RETURNING version').bind(settings).first()
    : await db.prepare('UPDATE storefront_pricing SET version = version + 1, settings = ? WHERE id = 1 AND version = ? RETURNING version').bind(settings, version).first();
  requireInput(row, 'Pricing changed in another session. Refresh this page before saving.', 409);
  return json({ version: row.version, book });
}

export function pricedOrder(form, current, quantity, fulfillment) {
  const { book, version } = current;
  requireInput(value(form, 'pricingVersion', 'pricing version', 32) === String(version),
    'Prices changed since this page opened. Refresh the page for the current prices.', 409);
  const product = value(form, 'product', 'product type', 64);
  const variant = value(form, 'collection', 'product option', 64, false);
  const rule = priceRule(book, product, variant);
  requireInput(rule, 'Choose an available product and option.');
  const design = value(form, 'design', 'signature design', 64);
  const size = value(form, 'size', 'preferred size', 90, false);
  const first = value(form, 'firstShirtSize', 'first shirt size', 45, false);
  const second = value(form, 'secondShirtSize', 'second shirt size', 45, false);
  const grouped = product === 'overalls' && variant !== 'individual';
  const counts = grouped ? (rule.sizes || []).map(option => {
    const count = value(form, `count-${option}`, `${option} quantity`, 3, false);
    requireInput(!count || /^\d{1,3}$/.test(count), 'Enter whole numbers for each size.');
    return [option, Number(count)];
  }).filter(([, count]) => count) : undefined;
  if (grouped) requireInput(counts.length, 'Enter at least one overalls size and quantity.');
  if (rule.sizeMode === 'custom' || rule.sizeMode === 'dimensions') requireInput(size, 'Enter a size or preferred dimensions.');
  const extraPairs = Number(value(form, 'extraPairs', 'additional pillowcase pairs', 3, false));
  const price = priceEstimate(book, { product, variant, design, quantity, size, first, second, counts, extraPairs });
  requireInput(!price.error, price.error);
  return {
    productId: product,
    product: product === 'other' ? value(form, 'otherProduct', 'garment or product type', 120) : book.products[product].name,
    collection: variant || null, collectionName: variant ? rule.name : null,
    designId: design, designName: book.designs[design],
    size: rule.sizeMode === 'pair' ? `Shirt 1: ${first} · Shirt 2: ${second}`
      : grouped ? counts.map(([option, count]) => `${option} × ${count}`).join(', ') : size || null,
    destination: value(form, 'destination', 'shipping ZIP code or destination', 120, fulfillment === 'Shipping'),
    pricing: { ...price, version },
  };
}
