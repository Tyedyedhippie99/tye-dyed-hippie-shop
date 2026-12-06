import { handleOrderRequest } from './api.js';
import { catalog } from './catalog.js';

export default {
  fetch(request, env, ctx) {
    let path;
    try {
      path = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      return new Response('Invalid URL', { status: 400 });
    }
    if (path === '/_worker.js' || path.startsWith('/_worker.js/')) return new Response('Not found', { status: 404 });
    // Route every owner and API request through the Worker, including direct /owner/index.html.
    if (path === '/owner' || path.startsWith('/owner/') || path.startsWith('/api/')) {
      return handleOrderRequest(request, { ...env, ORDER_CATALOG: catalog }, ctx);
    }
    return env.ASSETS.fetch(request);
  },
};
