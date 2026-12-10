import { handleOrderRequest } from './api.js';
import { catalog } from './catalog.js';
import { addListingsToSitemap, currentShareMetadata, legacyOrderRedirect, listingPage, socialListingImage } from './listings.js';
import { listingShell } from './listing-shell.js';
import { shopOrigin } from './share-markup.js';
import { legacyBargainRedirect } from './shop-stock.js';

const sharePages = new Map(catalog.shares.map(item => [item.path, item]));

export default {
  async fetch(request, env, ctx) {
    let path;
    try {
      path = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      return new Response('Invalid URL', { status: 400 });
    }
    if (path === '/_worker.js' || path.startsWith('/_worker.js/')) return new Response('Not found', { status: 404 });
    const redirect = legacyBargainRedirect(request) || legacyOrderRedirect(request);
    if (redirect) return redirect;
    if (path === '/sitemap.xml' && new URL(request.url).origin === shopOrigin && ['GET', 'HEAD'].includes(request.method)) {
      const asset = await env.ASSETS.fetch(new Request(shopOrigin + '/sitemap.xml'));
      const sitemap = await addListingsToSitemap(asset, env).catch(() => asset);
      return request.method === 'HEAD' ? new Response(null, sitemap) : sitemap;
    }
    if (path.startsWith('/social-preview/')) return socialListingImage(request, env, path);
    // Route every owner and API request through the Worker, including direct /owner/index.html.
    if (path === '/owner' || path.startsWith('/owner/') || path.startsWith('/api/') || path.startsWith('/artwork-image/')) {
      return handleOrderRequest(request, { ...env, ORDER_CATALOG: catalog }, ctx);
    }
    if (path.startsWith('/shop/piece/')) {
      const page = await listingPage(request, { ...env, ORDER_CATALOG: catalog }, path, listingShell).catch(() => null);
      if (page) return page;
    }
    const asset = await env.ASSETS.fetch(request);
    const share = request.method === 'GET' && sharePages.get(path);
    return share ? currentShareMetadata(env, share, asset).catch(() => asset) : asset;
  },
};
