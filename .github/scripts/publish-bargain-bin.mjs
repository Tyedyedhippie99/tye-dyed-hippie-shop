import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { api, environments, mask, name, projectPath, query, requireValue, wrangler } from './cloudflare-orders.mjs';

const revision = process.env.GITHUB_SHA;
const { dbName, host } = environments.production;
const inventoryPath = '/shop/?stock=bargain-bin';
const batch = process.env.INVENTORY_BATCH || 'bargain-bin';
const december = batch === 'december-2026';

async function liveStorefront() {
  for (let attempt = 0; attempt < 18; attempt++) {
    const project = await api(projectPath, 'Read the production storefront');
    requireValue(project.name === name && project.production_branch === 'main', 'The expected production shop was not found.');
    const live = project.canonical_deployment;
    if (live?.environment === 'production' && (december || live.deployment_trigger?.metadata?.commit_hash === revision) &&
        live.latest_stage?.status === 'success') return project.deployment_configs.production;
    await delay(10_000);
  }
  throw new Error('The approved revision is awaiting a successful Cloudflare Pages production deployment. Rerun after it is live.');
}

async function publish() {
  requireValue(process.env.GITHUB_REF === 'refs/heads/main' && /^[a-f\d]{40}$/i.test(revision || ''), 'Run the inventory import on main.');
  requireValue(['bargain-bin', 'december-2026'].includes(batch), 'Choose an approved inventory batch.');
  const production = await liveStorefront();
  const id = production.d1_databases?.ORDERS_DB?.id;
  requireValue(/^[a-f\d-]{36}$/i.test(id || '') && ['true', true].includes(production.env_vars?.ORDERS_ENABLED?.value),
    'The live shop database or order intake is unavailable.');
  mask(id);
  const database = await api(`/d1/database/${id}`, 'Verify the existing shop database');
  requireValue(database.name === dbName && database.uuid === id, 'The production binding does not match the existing shop database.');
  const category = await fetch(`https://${host}${inventoryPath}`, { signal: AbortSignal.timeout(12_000) });
  requireValue(category.ok && (await category.text()).includes('data-stock-filter="bargain-bin"'), 'The public Bargain Bin filter is unavailable.');

  const work = await mkdtemp(join(tmpdir(), 'tdh-bargain-release-'));
  try {
    const sql = join(work, 'inventory.sql');
    if (december) {
      const { checkInventory, inventorySql } = await import('../../studio/orders/import-december-inventory.mjs');
      const existing = await query(id, 'SELECT id, slug, name FROM shop_listings');
      checkInventory(existing);
      console.log('Checked the production catalog, including sold and draft listings, for duplicate titles and inventory numbers.');
      await writeFile(sql, await inventorySql(), { flag: 'wx', mode: 0o600 });
    } else {
      execFileSync(process.execPath, [resolve('studio/orders/import-bargain-bin.mjs'), '--sql', sql], { stdio: 'inherit' });
    }
    await writeFile(join(work, 'wrangler.jsonc'), JSON.stringify({ name, compatibility_date: '2026-12-06',
      d1_databases: [{ binding: 'ORDERS_DB', database_name: dbName, database_id: id }] }));
    await wrangler(work, ['d1', 'execute', 'ORDERS_DB', '--remote', '--file', sql, '--yes'], 'Import the approved storefront inventory');
    console.log('The approved inventory is stored in the production shop database.');
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

publish().catch(error => { console.error(error.message); process.exitCode = 1; });
