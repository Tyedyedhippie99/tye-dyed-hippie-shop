import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { handleOrderRequest } from './orders/api.js';
import { legacyOrderRedirect, listingPage, socialListingImage } from './orders/listings.js';
import { legacyBargainRedirect } from './assets/shop-stock.js';

const privateGallery = process.argv.includes('--private-gallery');
const demoOrders = process.argv.includes('--orders-preview');
const port = Number(process.env.PORT || 3000);
const output = resolve(import.meta.dirname, privateGallery ? 'dist-private' : process.argv.includes('--public-gallery') ? 'dist-release' : 'dist');
const localOrigins = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
const siteOrigin = process.env.STOREFRONT_PREVIEW_ORIGIN || localOrigins[1];
const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2',
  '.vtt': 'text/vtt; charset=utf-8', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
}));
const notFound = await readFile(resolve(output, '404.html'));
const headers = {
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};
if (privateGallery || demoOrders) headers['Cache-Control'] = 'private, no-store';

async function assets(request) {
  const pathname = decodeURIComponent(new URL(request.url).pathname);
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  if (pathname === '/_worker.js' || pathname.startsWith('/_worker.js/')) return new Response(null, { status: 404, headers });
  const extension = extname(pathname);
  const file = resolve(output, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  let contents = notFound;
  let status = 404;
  let type = types.get('.html');

  if (file.startsWith(output + sep) && types.has(extension || '.html')) {
    try {
      if (extension || pathname.endsWith('/')) {
        contents = await readFile(file);
        status = 200;
        type = types.get(extension || '.html');
      } else {
        await readFile(resolve(file, 'index.html'));
        return new Response(null, { status: 308, headers: { ...headers, Location: encodeURI(pathname + '/') } });
      }
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) throw error;
    }
  }

  return new Response(request.method === 'HEAD' ? null : contents,
    { status, headers: { ...headers, 'Content-Type': type, 'Content-Length': String(contents.length) } });
}

const { catalog } = await import(pathToFileURL(resolve(output, '_worker.js/catalog.js')).href);
const { listingShell } = await import(pathToFileURL(resolve(output, '_worker.js/listing-shell.js')).href);
const env = { ASSETS: { fetch: assets }, SITE_ORIGIN: siteOrigin, ORDER_CATALOG: catalog };
const services = { localOrigins };
let followup;
if (demoOrders) {
  const { previewDatabase } = await import('./orders/preview-db.mjs');
  const preview = previewDatabase(process.env.STOREFRONT_PREVIEW_DB || resolve(import.meta.dirname, '.order-preview'));
  Object.assign(env, { ORDERS_DB: preview.database, DEMO_MARKER: true, EMAIL_FROM: 'preview@example.test', EMAIL_OWNER_TO: 'owner@example.test' });
  // This process runs behind the owner-only Cloud preview portal. The production Worker never enables demo access.
  Object.assign(services, { demo: true, owner: () => true, send: preview.captureEmail });
  const { deliverDue } = await import('./orders/notifications.js');
  followup = setInterval(() => deliverDue(env, { send: services.send }).catch(() => {}), 30_000);
  followup.unref();
}

createServer(async (input, output) => {
  try {
    const url = new URL(input.url, siteOrigin);
    const path = decodeURIComponent(url.pathname);
    const isApi = path.startsWith('/api/') || path.startsWith('/artwork-image/') || path === '/owner' || path.startsWith('/owner/');
    const stream = input.method === 'GET' || input.method === 'HEAD' ? undefined : Readable.toWeb(input);
    const request = new Request(url, { method: input.method, headers: input.headers, body: stream, duplex: stream && 'half' });
    const result = isApi ? await handleOrderRequest(request, env, { waitUntil: job => job.catch(() => {}) }, services)
      : path.startsWith('/social-preview/') ? await socialListingImage(request, env, path)
      : legacyBargainRedirect(request) || legacyOrderRedirect(request) ||
        (path.startsWith('/shop/piece/') && await listingPage(request, env, path, listingShell)) || await assets(request);
    output.writeHead(result.status, Object.fromEntries(result.headers));
    if (result.body) Readable.fromWeb(result.body).pipe(output);
    else output.end();
  } catch {
    output.writeHead(400, headers).end('Invalid request.');
  }
}).listen(port, process.env.STOREFRONT_PREVIEW_BIND || '0.0.0.0', () => console.log('Storefront preview is listening.'));
