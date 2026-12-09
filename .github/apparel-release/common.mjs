import { readFile } from 'node:fs/promises';
import { api, environments, mask, name, projectPath, query, requireValue } from '../scripts/cloudflare-orders.mjs';

const shop = 'https://' + environments.production.host;
const originHost = /^https:\/\/[a-z0-9-]+\.tye-dyed-hippie-shop\.pages\.dev$/;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export async function shopProject() {
  const project = await api(projectPath, 'Read the shop Pages project');
  const { production, preview } = project.deployment_configs || {};
  const live = project.canonical_deployment?.id;
  const database = production?.d1_databases?.ORDERS_DB?.id;
  const previewDatabase = preview?.d1_databases?.ORDERS_DB?.id;
  requireValue(project.name === name && project.production_branch === 'main' && uuid.test(live || '') &&
    uuid.test(database || '') && production?.env_vars?.SITE_ORIGIN?.value === shop &&
    [true, 'true'].includes(production?.env_vars?.ORDERS_ENABLED?.value),
  'The active project did not match the expected production shop configuration.');
  for (const id of [live, database, previewDatabase]) mask(id);
  return { project, production, preview, live, database, previewDatabase };
}

export async function applySyncSchema(database) {
  const source = await readFile('studio/orders/schema.sql', 'utf8');
  const additions = source.split(';').map(statement => statement.trim()).filter(statement =>
    /^CREATE (?:TABLE|INDEX) IF NOT EXISTS shop_tracker_/i.test(statement));
  requireValue(additions.length === 7, 'The expected seven additive schema statements were not found.');
  for (const statement of additions) await query(database, statement);
  const objects = await query(database, "SELECT name FROM sqlite_schema WHERE name LIKE 'shop_tracker_%'");
  requireValue(objects.length >= additions.length, 'The bridge schema could not be verified.');
}

export async function backup(database) {
  const at = new Date().toISOString();
  const saved = await api(`/d1/database/${database}/time_travel/bookmark?` + new URLSearchParams({ timestamp:at }),
    'Verify the current Cloudflare D1 backup');
  requireValue(typeof saved?.bookmark === 'string' && saved.bookmark.length > 0,
    'Cloudflare did not provide a point-in-time bookmark.');
  mask(saved.bookmark);
  console.log('Verified a Cloudflare-native D1 recovery point at ' + at + '.');
}

export async function smoke(origin, production) {
  requireValue(production ? origin === shop : originHost.test(origin), 'Unexpected smoke-test hostname.');
  const get = path => fetch(origin + path, {redirect:'manual', signal:AbortSignal.timeout(15_000)});
  const [home, products, order, bridge, owner, redirect] = await Promise.all([
    get('/'), get('/api/listings'), get('/api/custom/config?listing=design%3Ahearts'), get('/api/apparel-sync/v1/orders'),
    get('/owner/listings/'), get('/shop/bargain-bin/?via=fb'),
  ]);
  const config = await order.json().catch(() => null);
  const listings = await products.json().catch(() => null);
  requireValue(home.ok && products.ok && Array.isArray(listings?.listings) && order.ok &&
    config?.enabled === production && config?.reference?.design === 'hearts' && bridge.status === 403 &&
    [302, 401, 403].includes(owner.status) && redirect.status === 301 &&
    new URL(redirect.headers.get('location'), origin).searchParams.get('stock') === 'bargain-bin',
    'The storefront, order configuration, protected owner routes, or stock links failed smoke checks.');
}

export { shop, uuid };
