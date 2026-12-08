import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { api, environments, mask, name, projectPath, query, requireValue, retryScript, wrangler } from './cloudflare-orders.mjs';
import { paddedPhoto } from '../../studio/padded-photo.mjs';

const production = 'https://' + environments.production.host;
const accessTeam = 'https://odd-forest-282c.cloudflareaccess.com';
const revision = process.env.GITHUB_SHA;
const output = resolve('studio/dist-release');
const get = path => fetch(production + path, { redirect: 'manual', signal: AbortSignal.timeout(12_000) });
const email = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/u;

async function upgradeRetry(project, databaseId) {
  const key = process.env.RESEND_API_KEY?.trim();
  const inbox = process.env.EMAIL_OWNER_TO?.trim();
  const from = project.deployment_configs.production.env_vars.EMAIL_FROM?.value;
  requireValue(key && email.test(inbox || '') && from, 'The existing email retry configuration is incomplete.');
  mask(key);
  mask(inbox);
  const work = await mkdtemp(join(tmpdir(), 'tye-sharing-retry-'));
  try {
    for (const file of ['retry-worker.js', 'notifications.js', 'references.js', 'request.js']) {
      await copyFile(resolve('studio/orders', file), join(work, file));
    }
    await writeFile(join(work, 'secrets.json'), JSON.stringify({ RESEND_API_KEY: key, EMAIL_OWNER_TO: inbox }), { mode: 0o600 });
    await writeFile(join(work, 'wrangler.jsonc'), JSON.stringify({ name: retryScript, main: 'retry-worker.js',
      compatibility_date: '2026-12-06', workers_dev: false, preview_urls: false, triggers: { crons: ['*/5 * * * *'] },
      vars: { SITE_ORIGIN: production, EMAIL_FROM: from }, d1_databases: [
        { binding: 'ORDERS_DB', database_name: environments.production.dbName, database_id: databaseId },
      ] }));
    await wrangler(work, ['deploy', '--secrets-file', 'secrets.json'], 'Update the existing private retry Worker');
    const [subdomain, schedule] = await Promise.all([
      api(`/workers/scripts/${retryScript}/subdomain`, 'Verify private retry Worker addresses'),
      api(`/workers/scripts/${retryScript}/schedules`, 'Verify live email retry schedule'),
    ]);
    requireValue(!subdomain.enabled && !subdomain.previews_enabled && schedule?.schedules?.some(item => item.cron === '*/5 * * * *'),
      'The updated retry Worker is not private with its existing schedule.');
    console.log('Private email retries now preserve the original reference photo.');
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function smoke() {
  const [product, reference, catalog, owner, sitemap, home, shop, oldShop] = await Promise.all([
    get('/custom-creations/shirt-hearts/'), get('/api/custom/config?listing=design%3Ahearts'),
    get('/api/listings'), get('/owner/listings/'), get('/sitemap.xml'),
    get('/'), get('/shop/?stock=bargain-bin'), get('/shop/bargain-bin/?via=fb'),
  ]);
  requireValue(product.ok && catalog.ok && sitemap.ok, 'Public sharing routes, listings, or sitemap did not load.');
  const doc = await product.text();
  const image = doc.match(/<meta property="og:image" content="([^"]+)">/)?.[1];
  requireValue(image?.startsWith(production + '/assets/social/') && doc.includes('<meta property="og:image:width" content="1200">') &&
    doc.includes('<meta property="og:image:height" content="630">'), 'The share page metadata did not identify a padded image.');
  requireValue(doc.includes('data-share="link"') && doc.includes('data-share="fb"') && doc.includes('Heart Shirts'),
    'The approved product page did not include its copy and Facebook sharing controls.');
  const photo = await get(new URL(image).pathname);
  const order = await reference.json().catch(() => null);
  requireValue(photo.ok && photo.headers.get('Content-Type')?.startsWith('image/jpeg') && reference.ok && order?.enabled === true &&
    order.reference?.photo?.id && order.reference.design === 'hearts',
    'Design-specific order configuration or its artwork did not load.');
  const ownerRedirect = owner.headers.get('location');
  requireValue(owner.status === 302 && ownerRedirect && new URL(ownerRedirect).origin === accessTeam,
    'The live owner listing dashboard did not require sign-in.');
  const sales = await catalog.json();
  requireValue(Array.isArray(sales.listings), 'Public listing inventory is unavailable.');
  requireValue(home.ok && (await home.text()).includes('class="hero-actions home-shop-links"') && shop.ok &&
    (await shop.text()).includes('data-stock-filter="bargain-bin"'), 'The new homepage shopping links or stock filters are unavailable.');
  const redirect = new URL(oldShop.headers.get('location') || '/', production);
  requireValue(oldShop.status === 301 && redirect.origin === production && redirect.pathname === '/shop/' &&
    redirect.searchParams.get('stock') === 'bargain-bin' && redirect.searchParams.get('via') === 'fb',
  'The original Bargain Bin link did not redirect to the shop filter with its attribution intact.');
  console.log('Production share metadata, approved photo, live order references, inventory and owner sign-in verified.');
}

async function backfillSocialPreviews(databaseId) {
  const photos = await query(databaseId, `SELECT id, length(data) AS bytes FROM shop_listing_photos
    WHERE NOT EXISTS (SELECT 1 FROM shop_listing_social_images WHERE photo_id = shop_listing_photos.id)`);
  for (const { id, bytes } of photos) {
    const parts = [];
    for (let start = 1; start <= bytes; start += 240_000) {
      const [part] = await query(databaseId, 'SELECT hex(substr(data, ?, 240000)) AS hex FROM shop_listing_photos WHERE id = ?', [start, id]);
      requireValue(part?.hex, 'An existing shop photograph could not be read for its sharing preview.');
      parts.push(part.hex);
    }
    const source = Buffer.from(parts.join(''), 'hex');
    requireValue(source.length === bytes, 'An existing shop photograph did not match its recorded size.');
    const jpeg = await paddedPhoto(source);
    await query(databaseId, `INSERT INTO shop_listing_social_images (photo_id, data) VALUES (?, unhex(?))
      ON CONFLICT DO NOTHING`, [id, jpeg.toString('hex')]);
  }
  console.log(`Created padded sharing previews for ${photos.length} existing shop photographs.`);
}

async function deploy() {
  requireValue(process.env.GITHUB_REF === 'refs/heads/main' && /^[a-f\d]{40}$/i.test(revision || ''), 'Use the production branch.');
  const before = await api(projectPath, 'Read the current live storefront');
  const previous = before.canonical_deployment?.id;
  const prod = before.deployment_configs?.production;
  const preview = before.deployment_configs?.preview;
  requireValue(before.name === name && before.production_branch === 'main' && previous &&
    [true, 'true'].includes(prod?.env_vars.ORDERS_ENABLED?.value) && prod.d1_databases?.ORDERS_DB?.id,
    'The established live ordering configuration is missing.');
  mask(previous);
  const existingOrder = await (await get('/api/custom/config')).json();
  requireValue(existingOrder?.enabled === true, 'The current storefront is not taking custom requests.');
  const schema = (await readFile('studio/orders/schema.sql', 'utf8')).split(';').map(statement => statement.trim()).filter(Boolean);
  const databases = new Set([prod.d1_databases.ORDERS_DB.id, preview?.d1_databases?.ORDERS_DB?.id].filter(Boolean));
  await Promise.all([...databases].map(async id => {
    mask(id);
    for (const statement of schema) await query(id, statement);
  }));
  console.log('Additive schema applied to the existing order databases.');
  await backfillSocialPreviews(prod.d1_databases.ORDERS_DB.id);
  await upgradeRetry(before, prod.d1_databases.ORDERS_DB.id);
  try {
    await wrangler(process.cwd(), ['pages', 'deploy', output, '--project-name', name, '--branch', 'main',
      '--commit-hash', revision, '--commit-message', 'Publish the approved storefront update'], 'Storefront update deployment');
    let error;
    for (let attempt = 0; attempt < 12; attempt++) {
      try { await smoke(); error = null; break; }
      catch (failure) { error = failure; await delay(2400); }
    }
    if (error) throw error;
  } catch (error) {
    const after = await api(projectPath, 'Check the deployment after a release error');
    if (after.canonical_deployment?.id !== previous) {
      requireValue(after.canonical_deployment?.deployment_trigger?.metadata?.commit_hash === revision,
        'Another production revision appeared. The workflow did not roll it back.');
      await api(`${projectPath}/deployments/${previous}/rollback`, 'Restore the previous storefront deployment', { method: 'POST' });
    }
    throw error;
  }
}

deploy().catch(error => { console.error(error.message); process.exitCode = 1; });
