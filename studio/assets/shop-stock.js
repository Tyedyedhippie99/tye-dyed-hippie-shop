export const shopPath = '/shop/';
export const bargainStock = 'bargain-bin';
export const stockTypes = [['regular', 'Regular Stock'], [bargainStock, 'Bargain Bin']];
export const stockPath = (stock = '') => stock ? `${shopPath}?stock=${stock}` : shopPath;
export const reproducibleShirtTypes = Object.freeze(['shirt', 'long-sleeve', 'tank-top', 'two-hearts-become-one',
  'hoodie', 'sweatshirt', 'kids-shirt', 'button-up', 'polo']);
export const stockFrom = category => category === bargainStock ? bargainStock : 'regular';

export function legacyBargainRedirect(request) {
  if (!['GET', 'HEAD'].includes(request.method)) return null;
  const url = new URL(request.url);
  if (!['/shop/bargain-bin', '/shop/bargain-bin/', '/shop/bargain-bin/index.html'].includes(url.pathname)) return null;
  url.pathname = shopPath;
  url.searchParams.set('stock', bargainStock);
  return Response.redirect(url.href, 301);
}
