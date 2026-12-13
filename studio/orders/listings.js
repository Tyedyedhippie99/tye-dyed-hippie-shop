import { customOrderPath, html, listingPath, listingPhotoPath, shareTools, slugify, shopOrigin } from './share-markup.js';
import { photoField } from './art-in-action.js';
import { currentPricing } from './pricing-store.js';
import { moneyUSD, priceLabel } from './pricing.js';
import { imageType } from './references.js';
import { productShareTitle, socialHeight, socialPhotoPath, socialWidth } from './social-preview.js';
import { bargainStock, reproducibleShirtTypes, shopPath, stockFrom, stockPath, stockTypes } from './shop-stock.js';
import { json, privateHeaders, readForm, RequestError, requireInput, value } from './request.js';

const slug = /^[a-z\d]+(?:-[a-z\d]+)*$/;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/;
const states = ['draft', 'available', 'sold', 'reference', 'archived'];
const statuses = {
  available: 'Available now', sold: 'Sold out · Original piece',
  reference: 'Past creation · Made to order', archived: 'Archived creation', draft: 'Draft',
};
const variations = 'Every piece is dyed by hand. I can use this photo for inspiration and work in the colors you choose. Your finished piece will have its own variations.';
const listingRows = `SELECT l.*, s.stock_type, p.one_of_a_kind FROM shop_listings l
  LEFT JOIN shop_listing_stock s ON l.id = s.listing_id LEFT JOIN shop_tracker_policy p ON l.id = p.listing_id`;
const availableListings = "l.status = 'available' AND l.quantity > 0";
const shirtIds = reproducibleShirtTypes.map(id => "'" + id + "'").join(',');
const reorderableListings = `l.status IN ('reference','sold') AND COALESCE(p.one_of_a_kind, 0) = 0
    AND (l.custom = 1 OR l.product IN (${shirtIds}))`;

function listRecord(row) {
  const photos = JSON.parse(row.photo_ids).map(photo => ({
    ...photo, src: listingPhotoPath(photo.id, photo.mime), thumb: listingPhotoPath(photo.id, photo.mime), title: row.name,
    product: row.product, design: row.design, collection: row.option_id,
  }));
  const oneOfAKind = row.one_of_a_kind === 1;
  const custom = !oneOfAKind && row.status !== 'archived' && (reproducibleShirtTypes.includes(row.product) || Boolean(row.custom));
  return { id: row.id, trackId: 'piece:' + row.slug, slug: row.slug, path: listingPath(row.slug), photos, name: row.name,
    version: row.version, description: row.description, status: row.status,
    availability: row.status === 'sold' && custom ? 'Sold out as shown · Made to order' : statuses[row.status],
    product: row.product, design: row.design, category: row.category, stockType: row.stock_type ?? stockFrom(row.category), collection: row.option_id, size: row.size,
    quantity: row.quantity, priceMinor: row.price, oneOfAKind, custom };
}

async function readListing(db, key) {
  if (!db || !slug.test(key) || key.length > 80) return null;
  const row = await db.prepare(`${listingRows} WHERE l.slug = ?`).bind(key).first();
  return row ? listRecord(row) : null;
}

const validPhoto = photo => photo && uuid.test(photo.id);
function referencePhoto(item, photo) {
  return { ...photo, title: item.name, product: item.product, design: item.design, collection: item.collection };
}

export async function listingReference(env, requested, photoId = '', intent = '') {
  if (!requested) return null;
  if (requested.startsWith('piece:')) {
    const item = await readListing(env.ORDERS_DB, requested.slice(6));
    requireInput(item && !['draft', 'archived'].includes(item.status), 'This listing is unavailable.', 404);
    const finished = intent === 'ready';
    requireInput(finished ? item.status === 'available' && item.quantity > 0 : item.custom,
      finished ? 'This finished piece is no longer available. You can check the listing for custom options.' : 'This artwork isn’t open for custom requests.', 409);
    let photo = photoId ? item.photos.find(entry => entry.id === photoId) : item.photos[0];
    let image;
    if (photoId && uuid.test(photoId) && !photo) {
      image = await env.ORDERS_DB.prepare('SELECT id, alt, width, height, data FROM shop_listing_photos WHERE id = ? AND listing_id = ? AND published = 1')
        .bind(photoId, item.id).first();
      if (image) photo = { id: image.id, alt: image.alt, width: image.width, height: image.height,
        src: listingPhotoPath(image.id, imageType(new Uint8Array(image.data))) };
    }
    requireInput(validPhoto(photo), 'The selected listing photograph is unavailable.', 404);
    return { id: item.id, trackId: item.trackId, name: item.name, path: item.path, photo: referencePhoto(item, photo),
      design: item.design, referenceDesign: item.design, product: item.product, collection: item.collection, size: item.size, quantity: item.quantity,
      priceMinor: item.priceMinor, availability: item.availability, oneOfAKind: item.oneOfAKind, intent: finished ? 'ready' : 'custom', data: image?.data };
  }
  const item = env.ORDER_CATALOG?.shares?.find(entry => entry.id === requested);
  requireInput(item, 'This artwork link is unavailable.', 404);
  requireInput(item.custom !== false, 'This artwork isn’t open for custom requests.', 409);
  const selected = photoId || item.photo;
  const photo = selected && env.ORDER_CATALOG.photos.find(entry => entry.id === selected);
  requireInput(!selected || photo && (item.photos || [item.photo]).includes(selected), 'Choose a photograph from this artwork.', 404);
  return { id: item.id, trackId: item.id, name: item.name, path: item.path, photo: photo || null, design: item.design, referenceDesign: item.referenceDesign || item.design,
    product: item.product, collection: item.collection, priceMinor: item.priceMinor ?? null, availability: item.availability, intent: 'custom' };
}

export async function listingImageData(env, reference) {
  if (!reference?.photo || !uuid.test(reference.photo.id)) return null;
  return reference.data || (await env.ORDERS_DB.prepare('SELECT data FROM shop_listing_photos WHERE id = ? AND listing_id = ? AND published = 1')
    .bind(reference.photo.id, reference.id).first())?.data;
}

function priceOf(item, book) {
  if (item.status === 'available' && item.priceMinor != null) return moneyUSD(item.priceMinor) + ' plus shipping';
  return item.custom ? priceLabel(book, item.product, item.design, item.collection) || 'Personal quote' : '';
}

const orderUrl = (item, photo, intent = '') => customOrderPath + '?' + new URLSearchParams({
  listing: item.trackId, photo: photo.id, ...(intent ? { intent } : {}),
});
const shareDescription = item => item.size
  ? `Size ${item.size}. ${item.description}` : item.description;

export function legacyOrderRedirect(request) {
  if (!['GET', 'HEAD'].includes(request.method)) return null;
  const url = new URL(request.url);
  if (!['/custom', '/custom/', '/custom/index.html'].includes(url.pathname)) return null;
  if (!['listing', 'photo', 'product', 'design', 'collection'].some(key => url.searchParams.get(key))) return null;
  url.pathname = customOrderPath;
  return Response.redirect(url.href, 302);
}

function listingBody(item, photo, price, path) {
  const photoPath = entry => item.path + entry.id + '/';
  const sharing = (image, url, compact = false) => shareTools({
    id: item.trackId, name: item.name, path: url,
    description: shareDescription(item), availability: item.availability, image: image.src,
    price, action: item.status === 'available' ? 'Ask about this piece' : item.custom ? 'Order this design' : 'Explore the shop',
  }, compact);
  const picture = (entry, eager = false) => `<img src="${html(entry.src)}" width="${entry.width}" height="${entry.height}"
    alt="${html(entry.alt)}" ${eager ? '' : 'loading="lazy"'} decoding="async">`;
  return `<section class="shell inner-section detail-page${item.stockType === bargainStock ? ' bargain-bin-listing' : ''}" data-track-listing="${html(item.trackId)}">
    <nav class="product-shop-links" aria-label="Continue shopping">
      <a class="back-link" href="${shopPath}">Available Now</a><a class="back-link" href="${stockPath(bargainStock)}">Bargain Bin</a>
    </nav>
    <div class="product-detail"><div class="product-photos"><figure>${picture(photo, true)}
      ${path === item.path ? `<figcaption><a class="text-link" href="${photoPath(photo)}">Open this photograph</a></figcaption>` : ''}</figure>
      ${item.photos.filter(entry => entry.id !== photo.id).map(entry => `<figure>${picture(entry)}
        <figcaption><a href="${photoPath(entry)}">View this photograph</a>
        ${item.custom ? `<a class="text-link" href="${html(orderUrl(item, entry))}">Order From This Photo</a>` : ''}
        ${sharing(entry, photoPath(entry), true)}</figcaption></figure>`).join('')}</div>
    <div><p class="eyebrow">${html(item.availability)}</p><h1>${html(item.name)}</h1><p>${html(item.description)}</p>
      ${price ? `<p class="product-price">${html(price)}</p>` : ''}
      ${item.size ? `<p>Size ${html(item.size)}</p>` : ''}
      <div class="storefront-actions">
        ${item.status === 'available' && item.quantity > 0 ? `<a class="button" href="${html(orderUrl(item, photo, 'ready'))}">Request This Finished Piece</a>` : ''}
        ${item.custom ? `<a class="button secondary" href="${html(orderUrl(item, photo))}">Order This Design</a>` : ''}
        <a class="text-link" href="/shop/">See available creations</a>
      </div>
      ${item.custom ? `<p>${variations}</p>` : ''}
      ${item.oneOfAKind ? '<p>This is a one-of-a-kind piece.</p>' : ''}
      ${sharing(photo, path)}
    </div></div></section>`;
}

export async function listingPage(request, env, pathname, shell) {
  const match = pathname.match(/^\/shop\/piece\/([a-z\d-]+)(?:\/([a-f\d-]{36}))?\/?$/);
  if (!match) return null;
  const item = await readListing(env.ORDERS_DB, match[1]);
  if (!item || item.status === 'draft') return null;
  const photoId = match[2];
  let photo = photoId ? item.photos.find(entry => entry.id === photoId) : item.photos[0];
  if (!photo && photoId) {
    const old = await env.ORDERS_DB.prepare('SELECT id, alt, width, height, substr(data, 1, 12) AS signature FROM shop_listing_photos WHERE id = ? AND listing_id = ? AND published = 1')
      .bind(photoId, item.id).first();
    if (old) photo = { ...old, src: listingPhotoPath(old.id, imageType(new Uint8Array(old.signature))) };
  }
  if (!photo) return null;
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
  const { book } = await currentPricing(env);
  const price = priceOf(item, book);
  const path = photoId ? item.path + photo.id + '/' : item.path;
  const socialPhoto = await env.ORDERS_DB.prepare('SELECT photo_id FROM shop_listing_social_images WHERE photo_id = ?').bind(photo.id).first();
  const image = new URL(socialPhoto ? socialPhotoPath(photo.id) : photo.src, shopOrigin).href;
  const displayPrice = item.priceMinor == null ? price : moneyUSD(item.priceMinor);
  const description = [shareDescription(item), price || displayPrice, item.availability].filter(Boolean).join(' · ');
  const number = item.name.match(/#\s*([a-z\d-]+)/i)?.[1] || item.slug;
  const social = [
    socialPhoto ? `<meta property="og:image:width" content="${socialWidth}"><meta property="og:image:height" content="${socialHeight}"><meta property="og:image:type" content="image/jpeg">` : '',
    `<meta property="product:retailer_item_id" content="${html(number)}">`,
    item.priceMinor == null ? '' : `<meta property="product:price:amount" content="${(item.priceMinor / 100).toFixed(2)}"><meta property="product:price:currency" content="USD">`,
  ].join('');
  const meta = { TDH_LISTING_TITLE: html(item.name), TDH_LISTING_DESCRIPTION: html(description), TDH_LISTING_PATH: html(path),
    TDH_LISTING_CANONICAL: html(item.path),
    TDH_LISTING_TRACK: html(item.trackId), TDH_LISTING_PHOTO: html(image), TDH_LISTING_ALT: html(photo.alt), TDH_LISTING_SOCIAL: social,
    TDH_LISTING_SOCIALTITLE: html(productShareTitle(item.name, item.size, displayPrice)),
    TDH_LISTING_BODY: listingBody(item, photo, price, path) };
  const document = shell.replace(/TDH_LISTING_[A-Z]+/g, key => meta[key]);
  return new Response(request.method === 'HEAD' ? null : document, { headers: {
    'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache',
  } });
}

export async function currentShareMetadata(env, item, asset) {
  if (!asset.ok || !item?.product || !env.ORDERS_DB || !asset.headers.get('Content-Type')?.includes('text/html')) return asset;
  const { book } = await currentPricing(env);
  const price = priceLabel(book, item.product, item.design, item.collection);
  if (!price) return asset;
  const description = html([item.description, price + (price.includes('$') ? ' USD, plus shipping' : ''), item.availability].join(' · '));
  const body = (await asset.text()).replace(/(<meta (?:property="og:description"|name="twitter:description") content=")[^"]*(")/g,
    (_match, start, end) => start + description + end);
  const headers = new Headers(asset.headers);
  for (const name of ['content-length', 'content-encoding', 'etag']) headers.delete(name);
  headers.set('Cache-Control', 'public, max-age=60');
  return new Response(body, { status: asset.status, headers });
}

export async function catalogListings(request, env) {
  const db = env.ORDERS_DB;
  if (!db) return json({ listings: [] });
  const params = new URL(request.url).searchParams;
  const requestedCategory = params.get('category') || '';
  const category = requestedCategory === bargainStock ? '' : requestedCategory;
  const requestedStock = params.get('stock');
  const stock = stockTypes.some(([type]) => type === requestedStock) ? requestedStock : requestedCategory === bargainStock ? bargainStock : '';
  const references = params.get('collection') === 'references';
  const fresh = params.get('collection') === 'fresh';
  const status = references ? reorderableListings : availableListings;
  const { results } = await db.prepare(`${listingRows} WHERE ${status} AND (? = '' OR l.category = ?)
    AND (? = '' OR COALESCE(s.stock_type, CASE l.category WHEN 'bargain-bin' THEN 'bargain-bin' ELSE 'regular' END) = ?)
    ${fresh ? 'AND json_array_length(l.photo_ids) > 0' : ''}
    ORDER BY l.created_at DESC, l.id DESC ${fresh ? 'LIMIT 4' : references ? 'LIMIT 48' : ''}`).bind(category, category, stock, stock).all();
  return json({ listings: results.map(row => {
    const item = listRecord(row);
    const front = item.photos.find(photo => /\bfront view\b|\bfront of\b|\bfront$/i.test(photo.alt)) || item.photos[0];
    const back = item.photos.find(photo => photo !== front && /\b(back|rear) view\b|\b(back|rear) of\b|\b(back|rear)$/i.test(photo.alt))
      || item.photos.find(photo => photo !== front);
    return { path: item.path, name: item.name, image: item.photos[0]?.src, alt: item.photos[0]?.alt,
      ...(item.stockType === bargainStock && { size: item.size, description: item.description }),
      ...(fresh && {
        size: item.size,
        photos: [front, back].filter(Boolean).map(({ src, alt, width, height }) => ({ src, alt, width, height })),
        ready: orderUrl(item, front, 'ready'),
        custom: item.custom ? orderUrl(item, front) : null,
      }),
      price: item.status === 'available' && item.priceMinor != null ? moneyUSD(item.priceMinor) : item.availability };
  }) });
}

export async function addListingsToSitemap(asset, env) {
  if (!asset.ok || !env.ORDERS_DB) return asset;
  const { results } = await env.ORDERS_DB.prepare(`SELECT l.slug FROM shop_listings l
    LEFT JOIN shop_tracker_policy p ON l.id = p.listing_id
    WHERE (${availableListings}) OR (${reorderableListings}) ORDER BY l.slug`).all();
  const xml = await asset.clone().text();
  const urls = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]));
  const additions = results.filter(row => row.slug.length <= 80 && slug.test(row.slug))
    .map(row => shopOrigin + listingPath(row.slug)).filter(url => !urls.has(url));
  if (!additions.length) return asset;
  const headers = new Headers(asset.headers);
  for (const name of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(name);
  headers.set('Cache-Control', 'public, max-age=60');
  return new Response(xml.replace('</urlset>', additions.map(url => `<url><loc>${url}</loc></url>\n`).join('') + '</urlset>'), { headers });
}

async function editListing(request, env) {
  const db = env.ORDERS_DB;
  const form = await readForm(request);
  const key = value(form, 'editKey', 'save key', 36);
  requireInput(uuid.test(key), 'Reload this page before saving.');
  const listingId = value(form, 'id', 'listing ID', 36, false);
  requireInput(!listingId || uuid.test(listingId), 'This listing is unavailable.', 404);
  const existing = await db.prepare(`${listingRows} WHERE l.id = ?`).bind(listingId || key).first();
  if (existing?.edit_key === key) return json({ listing: listRecord(existing) });
  requireInput(!listingId || existing, 'This listing is unavailable.', 404);
  requireInput(!existing || Number(form.get('version')) === existing.version, 'This listing changed. Reload it before saving.', 409);
  const name = value(form, 'name', 'listing name', 100);
  const description = value(form, 'description', 'description', 1600);
  const status = value(form, 'status', 'availability', 16);
  const product = value(form, 'product', 'product type', 60);
  const design = value(form, 'design', 'design', 60);
  const category = value(form, 'category', 'category', 64, false);
  const stockType = value(form, 'stockType', 'stock type', 16, false) || existing?.stock_type || stockFrom(existing?.category ?? category);
  requireInput(stockTypes.some(([type]) => type === stockType), 'Choose Regular Stock or Bargain Bin.');
  const option = value(form, 'option', 'product option', 60, false);
  const size = value(form, 'listedSize', 'size', 90, false);
  const oneOfAKind = form.has('oneOfAKind') ? form.get('oneOfAKind') === 'true' : existing?.one_of_a_kind === 1;
  const custom = !oneOfAKind && (form.get('custom') === 'on' || status === 'reference');
  const priceText = value(form, 'price', 'listing price', 8, false);
  requireInput(!priceText || /^\d{1,5}(?:\.\d\d?)?$/.test(priceText), 'Enter a valid US dollar price.');
  const price = priceText ? Math.round(Number(priceText) * 100) : null;
  const qty = status === 'available' ? Number(form.get('quantity')) : 0;
  requireInput(states.includes(status) && Number.isInteger(qty) && qty >= 0 && qty <= 999 &&
    (status !== 'available' || qty > 0 && price > 0), 'Available pieces need a price and quantity.');
  requireInput(!oneOfAKind || qty <= 1, 'A one-of-a-kind listing can have at most one available garment.');
  requireInput(category !== 'bargain-bin' || status !== 'available' || qty === 1,
    'Set the available quantity to one for a Bargain Bin piece.');
  const { book } = await currentPricing(env);
  requireInput(Object.hasOwn(book.products, product) && Object.hasOwn(book.designs, design) &&
    (!category || env.ORDER_CATALOG.categories?.some(item => item.slug === category)) &&
    (!option || book.products[product].variants?.some(item => item.id === option)), 'Choose a listed product type, design and category.');
  const previous = existing ? JSON.parse(existing.photo_ids) : [];
  const retained = new Set(form.getAll('keepPhoto'));
  const photos = previous.filter(photo => retained.has(photo.id));
  const uploads = [];
  for (let index = 0; index < 3; index++) {
    const field = 'photo' + index;
    if (!form.get(field)?.size) continue;
    const image = await photoField(form, field, 550_000, 1600);
    const preview = form.get(`social${index}`)?.size ? await photoField(form, `social${index}`, 450_000, socialWidth) : null;
    requireInput(!preview || preview.width === socialWidth && preview.height === socialHeight, 'The social preview dimensions are invalid.');
    const photo = { id: crypto.randomUUID(), alt: value(form, 'alt' + index, 'photo description', 200, false) || name,
      width: image.width, height: image.height };
    photos.push(photo);
    uploads.push({ ...photo, data: image.data, social: preview?.data });
  }
  requireInput(photos.length <= 6 && (photos.length > 0 || status === 'draft'), 'Published listings need one to six photos.');
  const now = Date.now();
  const id = existing?.id || key;
  let permanent = existing?.slug || slugify(name);
  if (!existing) {
    const taken = await readListing(db, permanent);
    const reserved = env.ORDER_CATALOG.shares?.some(entry => entry.path === listingPath(permanent));
    if (taken || reserved) permanent += '-' + id.slice(0, 8);
  }
  const values = [key, now, status, name, description, product, design, category, option, size, qty, price, Number(custom), JSON.stringify(photos)];
  const row = existing ? db.prepare(`UPDATE shop_listings SET edit_key=?, updated_at=?, status=?, name=?, description=?, product=?, design=?,
    category=?, option_id=?, size=?, quantity=?, price=?, custom=?, photo_ids=?, version=version+1 WHERE id=? AND version=?`)
    .bind(...values, id, existing.version)
    : db.prepare(`INSERT INTO shop_listings (id, slug, created_at, edit_key, updated_at, status, name, description, product, design,
      category, option_id, size, quantity, price, custom, photo_ids) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id, permanent, now, ...values);
  const isPublic = status !== 'draft';
  const stock = db.prepare(`INSERT INTO shop_listing_stock (listing_id, stock_type)
    SELECT id, ? FROM shop_listings WHERE id = ? AND edit_key = ? ON CONFLICT(listing_id) DO UPDATE SET stock_type = excluded.stock_type`)
    .bind(stockType, id, key);
  const policy = db.prepare(`INSERT INTO shop_tracker_policy (listing_id, one_of_a_kind)
    SELECT id, ? FROM shop_listings WHERE id = ? AND edit_key = ?
    ON CONFLICT(listing_id) DO UPDATE SET one_of_a_kind = excluded.one_of_a_kind`)
    .bind(Number(oneOfAKind), id, key);
  const [saved] = await db.batch([row, stock, policy, ...uploads.map(photo => db.prepare(
    `INSERT INTO shop_listing_photos (id, listing_id, alt, width, height, data, published)
      SELECT ?, id, ?, ?, ?, ?, ? FROM shop_listings WHERE id = ? AND edit_key = ?`)
    .bind(photo.id, photo.alt, photo.width, photo.height, photo.data, Number(isPublic), id, key)),
    ...uploads.filter(photo => photo.social).map(photo => db.prepare(`INSERT INTO shop_listing_social_images (photo_id, data)
      SELECT id, ? FROM shop_listing_photos WHERE id = ?`).bind(photo.social, photo.id)),
    ...(isPublic ? photos.filter(photo => retained.has(photo.id)).map(photo => db.prepare(
      `UPDATE shop_listing_photos SET published = 1 WHERE id = ? AND EXISTS (
        SELECT 1 FROM shop_listings WHERE id = ? AND edit_key = ?)`).bind(photo.id, id, key)) : []),
  ]);
  requireInput(saved.meta.changes === 1, 'This listing changed. Reload it before saving.', 409);
  return json({ listing: await readListing(db, permanent) }, existing ? 200 : 201);
}

export async function socialListingImage(request, env, path) {
  const id = path.match(/^\/social-preview\/v1\/([a-f\d-]{36})\.jpg$/)?.[1];
  if (!id || !uuid.test(id) || !['GET', 'HEAD'].includes(request.method)) return new Response('Photograph not found.', { status: 404 });
  const data = await env.ORDERS_DB?.prepare(`SELECT s.data FROM shop_listing_social_images s
    JOIN shop_listing_photos p ON p.id = s.photo_id JOIN shop_listings l ON l.id = p.listing_id
    WHERE s.photo_id = ? AND p.published = 1 AND l.status <> 'draft'`).bind(id).first();
  if (!data) return new Response('Photograph not found.', { status: 404 });
  return new Response(request.method === 'HEAD' ? null : new Uint8Array(data.data), { headers: {
    'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300',
  } });
}

export async function trackerListings(env, after) {
  const { results } = await env.ORDERS_DB.prepare(`${listingRows} WHERE l.id > ? ORDER BY l.id LIMIT 31`).bind(after).all();
  return { listings: results.slice(0, 30).map(listRecord), next: results.length > 30 ? results[29].id : null,
    ...(after ? {} : { shares: env.ORDER_CATALOG.shares || [], photos: env.ORDER_CATALOG.photos || [],
      categories: env.ORDER_CATALOG.categories || [], ...(await currentPricing(env)) }) };
}

export async function listingApi(request, env, path, owner) {
  const db = env.ORDERS_DB;
  const method = request.method;
  if (path === '/api/listings' && method === 'GET') return catalogListings(request, env);
  requireInput(db, 'Listing storage is unavailable.', 503);
  if (owner && path === '/api/owner/listings' && method === 'POST') return editListing(request, env);
  if (owner && path === '/api/owner/listings' && method === 'GET') {
    const offset = new URL(request.url).searchParams.get('offset') || '0';
    requireInput(/^\d{1,6}$/.test(offset), 'Invalid page.');
    const { results } = await db.prepare(`${listingRows} ORDER BY l.created_at DESC, l.id DESC LIMIT 31 OFFSET ?`).bind(Number(offset)).all();
    return json({ listings: results.slice(0, 30).map(listRecord), next: results.length > 30 ? Number(offset) + 30 : null,
      shares: env.ORDER_CATALOG.shares || [], categories: env.ORDER_CATALOG.categories || [], ...(await currentPricing(env)) });
  }
  const photo = (owner ? path.match(/^\/api\/owner\/listing-photo\/([a-f\d-]{36})$/) :
    path.match(/^\/artwork-image\/([a-f\d-]{36})\.(?:jpg|png)$/))?.[1];
  if (!photo || !uuid.test(photo) || !['GET', 'HEAD'].includes(method)) throw new RequestError('Photograph not found.', 404);
  const result = await db.prepare(`SELECT p.data FROM shop_listing_photos p JOIN shop_listings l ON l.id = p.listing_id
    WHERE p.id = ? ${owner ? '' : "AND p.published = 1 AND l.status <> 'draft'"}`).bind(photo).first();
  requireInput(result, 'Photograph not found.', 404);
  const data = new Uint8Array(result.data);
  const mime = imageType(data);
  requireInput(mime && (owner || path === listingPhotoPath(photo, mime)), 'Photograph not found.', 404);
  return new Response(method === 'HEAD' ? null : data, { headers: {
    ...privateHeaders, 'Content-Type': mime, 'Content-Security-Policy': "default-src 'none'; sandbox",
    ...(owner ? {} : { 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'index' }),
  } });
}
