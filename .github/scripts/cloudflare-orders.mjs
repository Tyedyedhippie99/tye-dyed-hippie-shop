import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.replace(/\s/g, '');
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
if (!accountId || !/^[a-f\d]{32}$/i.test(accountId) || !token) {
  console.error('Cloudflare repository secrets are missing or have an invalid format.');
  process.exit(1);
}
const mask = value => { if (typeof value === 'string' && value.length > 0) console.log(`::add-mask::${value}`); };
mask(accountId);
mask(token);

const name = 'tye-dyed-hippie-shop';
const projectPath = `/pages/projects/${name}`;
const retryScript = 'tye-dyed-hippie-order-email-retry';
const apiOrigin = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;
const releaseRevision = 'e79e2f706038fe9b14f9f9c23ce666fcf0723b59';
const sourceRoot = `https://raw.githubusercontent.com/Tyedyedhippie99/${name}/${releaseRevision}/studio/orders`;
const environments = {
  production: { dbName: 'tye-dyed-hippie-orders', host: 'shop.tyedyedhippie.com', widget: 'TYE DYED HIPPIE shop' },
  preview: { dbName: 'tye-dyed-hippie-orders-preview', host: `order-launch-check.${name}.pages.dev`, widget: 'TYE DYED HIPPIE order preview' },
};

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

async function api(path, operation, { method = 'GET', body, missing = false } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(apiOrigin + path, { method, headers, signal: AbortSignal.timeout(20_000),
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
  if (missing && response.status === 404) return null;
  const result = await response.json().catch(() => null);
  const codes = (result?.errors || []).map(error => error.code).filter(Number.isInteger).join(', ');
  const serverMessages = (result?.errors || []).map(error => error.message).join(' ');
  const needsEnrollment = /zero trust.+not (?:enabled|configured)|not (?:enabled|configured).+zero trust|team.+not (?:found|configured)|onboarding|(?:no|without) (?:a )?(?:zero trust )?(?:organization|team)/i.test(serverMessages);
  const hint = needsEnrollment ? ' Cloudflare reported missing Zero Trust enrollment.' : '';
  requireValue(response.ok && result?.success, `${operation} failed (HTTP ${response.status}${codes ? `, Cloudflare ${codes}` : ''}).${hint}`);
  return result.result;
}

async function source(file) {
  const response = await fetch(`${sourceRoot}/${file}`, { signal: AbortSignal.timeout(15_000) });
  requireValue(response.ok, `The pinned storefront release is missing ${file}.`);
  return response.text();
}

async function query(id, sql, params = []) {
  const result = await api(`/d1/database/${id}/query`, 'D1 query', { method: 'POST', body: { sql, params } });
  requireValue(Array.isArray(result) && result.every(entry => entry.success), 'A D1 statement did not succeed.');
  return result[0]?.results || [];
}

async function database(config, existing, statements, label) {
  const search = new URLSearchParams({ name: config.dbName });
  const matches = await api(`/d1/database?${search}`, `${label} D1 lookup`);
  requireValue(Array.isArray(matches), `${label} D1 lookup returned no database list.`);
  let db = matches.find(entry => entry.name === config.dbName);
  if (existing?.id) requireValue(db?.uuid === existing.id, `${label} already has a different database binding. Review it before changing where orders are stored.`);
  if (!db) db = await api('/d1/database', `${label} D1 creation`, { method: 'POST', body: { name: config.dbName } });
  requireValue(/^[a-f\d-]{36}$/i.test(db?.uuid || ''), `${label} D1 did not return a database ID.`);
  mask(db.uuid);
  for (const statement of statements) await query(db.uuid, statement);
  const id = `TDH-${randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}`;
  await query(db.uuid, 'INSERT INTO orders (id, request_key, created_at, customer, details) VALUES (?, ?, ?, ?, ?)',
    [id, randomUUID(), Date.now(), '{}', '{"setupProbe":true}']);
  try {
    const [saved] = await query(db.uuid, 'SELECT id FROM orders WHERE id = ? AND json_extract(details, \'$.setupProbe\') = 1', [id]);
    requireValue(saved?.id === id, `${label} D1 could not read back the isolated storage test.`);
  } finally {
    await query(db.uuid, 'DELETE FROM orders WHERE id = ? AND json_extract(details, \'$.setupProbe\') = 1', [id]);
  }
  console.log(`${label} D1 schema applied and storage write/read verified.`);
  return db.uuid;
}

async function widget(config, widgets, label) {
  const match = widgets.find(entry => entry.name === config.widget);
  const info = match
    ? await api(`/challenges/widgets/${match.sitekey}`, `${label} Turnstile configuration`)
    : await api('/challenges/widgets', `${label} Turnstile creation`, { method: 'POST',
      body: { name: config.widget, domains: [config.host], mode: 'managed' } });
  requireValue(info?.sitekey && info?.secret && info.domains?.length === 1 && info.domains[0] === config.host,
    `${label} Turnstile widget could not be verified for its intended host.`);
  mask(info.sitekey);
  mask(info.secret);
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', body: new URLSearchParams({ secret: info.secret, response: 'tdh-setup-invalid-token' }),
    signal: AbortSignal.timeout(12_000),
  });
  const verification = await response.json().catch(() => null);
  requireValue(response.ok && verification?.success === false && verification['error-codes']?.includes('invalid-input-response'),
    `${label} Turnstile did not reject the simulated invalid response as expected.`);
  console.log(`${label} Turnstile is restricted to its shop hostname and rejects an invalid response.`);
  return info;
}

const plain = value => ({ type: 'plain_text', value });
const secret = value => ({ type: 'secret_text', value });

async function prepareEnvironment(label, config, existing, statements, widgets) {
  const [storage, challenge] = await Promise.allSettled([
    database(config, existing?.d1_databases?.ORDERS_DB, statements, label),
    widget(config, widgets, label),
  ]);
  for (const result of [storage, challenge]) if (result.status === 'rejected') console.error(result.reason.message);
  const envVars = {};
  if (Object.keys(existing?.env_vars || {}).length === 0) {
    envVars.SITE_ORIGIN = plain(`https://${config.host}`);
    envVars.ORDERS_ENABLED = plain('false');
  } else {
    requireValue(existing.env_vars.SITE_ORIGIN?.value === `https://${config.host}` && existing.env_vars.ORDERS_ENABLED?.value === 'false',
      `${label} already has origin or order settings that require review.`);
  }
  if (challenge.status === 'fulfilled' && (existing?.env_vars?.TURNSTILE_SITE_KEY?.value !== challenge.value.sitekey ||
      existing?.env_vars?.TURNSTILE_SECRET_KEY?.type !== 'secret_text')) {
    envVars.TURNSTILE_SITE_KEY = plain(challenge.value.sitekey);
    envVars.TURNSTILE_SECRET_KEY = secret(challenge.value.secret);
  }
  const change = { ...(Object.keys(envVars).length ? { env_vars: envVars } : {}),
    ...(storage.status === 'fulfilled' && existing?.d1_databases?.ORDERS_DB?.id !== storage.value ? { d1_databases: { ORDERS_DB: { id: storage.value } } } : {}) };
  return { change, databaseId: storage.value, complete: storage.status === 'fulfilled' && challenge.status === 'fulfilled' };
}

async function wrangler(directory, arguments_, label) {
  const command = spawn('npx', ['--yes', '--package=node@24', '--package=wrangler@4.171.0', '--', 'wrangler', ...arguments_], {
    cwd: directory, env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: accountId, CLOUDFLARE_API_TOKEN: token, WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  for (const stream of [command.stdout, command.stderr]) stream.on('data', chunk => { output = (output + chunk).slice(-24_000); });
  const code = await new Promise((resolve, reject) => {
    command.on('error', reject);
    command.on('close', resolve);
  });
  const codes = [...new Set([...output.matchAll(/\[code:\s*(\d{3,8})\]/ig)].map(match => match[1]))].join(', ');
  const denied = /authentication error|unauthori[sz]ed|forbidden|not have permission|HTTP[^\d]*403|denied/i.test(output);
  requireValue(code === 0, `${label} failed${denied ? ' with a Cloudflare authorization error' : ''}${codes ? ` (Cloudflare ${codes})` : ''}.`);
}

async function prepareRetry(databaseId) {
  const scriptPath = `/workers/scripts/${retryScript}`;
  const scripts = await api('/workers/scripts', 'Worker scripts access');
  requireValue(Array.isArray(scripts), 'Worker scripts access did not return a script list.');
  if (scripts.some(script => script.id === retryScript)) {
    const config = await api(`${scriptPath}/subdomain`, 'Verify the retry Worker public addresses');
    requireValue(!config.enabled && !config.previews_enabled, 'The existing retry Worker has public addresses enabled.');
    console.log('The private retry Worker already exists. Existing script settings were preserved.');
    return;
  }
  const directory = await mkdtemp(join(tmpdir(), 'tye-worker-'));
  try {
    const [worker, notifications] = await Promise.all([source('retry-worker.js'), source('notifications.js')]);
    await Promise.all([
      writeFile(join(directory, 'retry-worker.js'), worker),
      writeFile(join(directory, 'notifications.js'), notifications),
      writeFile(join(directory, 'wrangler.jsonc'), JSON.stringify({ name: retryScript, main: 'retry-worker.js',
        compatibility_date: '2026-12-06', workers_dev: false, preview_urls: false,
        vars: { SITE_ORIGIN: `https://${environments.production.host}` },
        d1_databases: [{ binding: 'ORDERS_DB', database_name: environments.production.dbName, database_id: databaseId }] })),
    ]);
    await wrangler(directory, ['deploy'], 'Workers Edit deployment');
    const config = await api(`${scriptPath}/subdomain`, 'Verify the retry Worker public addresses');
    requireValue(!config.enabled && !config.previews_enabled, 'The retry Worker has public addresses enabled.');
    console.log('Workers Edit verified by deploying the private email retry Worker. Its schedule will be configured after mail credentials are available.');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function probeAccess() {
  const outcome = await Promise.allSettled([
    api('/access/apps?per_page=20', 'Access application permissions').then(apps => {
      requireValue(Array.isArray(apps), 'Cloudflare Access did not return a list of applications.');
      console.log('Cloudflare Access application permissions verified.');
    }),
    api('/access/organizations', 'Zero Trust organization lookup', { missing: true }).then(organization => {
      if (!organization?.auth_domain) {
        console.log('Cloudflare returned no Zero Trust team domain for this account.');
        return;
      }
      console.log('An existing Zero Trust team domain was found.');
    }),
  ]);
  for (const result of outcome) if (result.status === 'rejected') console.error(result.reason.message);
  if (outcome[0].status === 'rejected') throw new Error('The secure owner Access application still requires account access.');
}

async function verifyPreview(productionBranch) {
  const branch = 'order-launch-check';
  requireValue(productionBranch && productionBranch !== branch, 'Could not verify that the runtime check uses a preview branch.');
  const directory = await mkdtemp(join(tmpdir(), 'tye-pages-runtime-'));
  const output = join(directory, 'preview');
  try {
    await mkdir(output);
    await Promise.all([
      writeFile(join(output, 'index.html'), '<!doctype html><html lang="en"><meta name="robots" content="noindex, nofollow"><title>Shop setup check</title><p>Shop setup check.</p></html>'),
      writeFile(join(output, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n'),
      writeFile(join(output, '_worker.js'), `export default { async fetch(request, env) {
        if (request.method !== 'GET' || new URL(request.url).pathname !== '/health') return env.ASSETS.fetch(request);
        const table = await env.ORDERS_DB.prepare("SELECT 1 AS available FROM sqlite_schema WHERE type = 'table' AND name = 'orders'").first();
        return Response.json({ database: table?.available === 1, spamProtection: Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY),
          ordersClosed: env.ORDERS_ENABLED === 'false' }, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
      } };`),
    ]);
    await wrangler(directory, ['pages', 'deploy', output, '--project-name', name, '--branch', branch], 'Preview Worker deployment');
    const response = await fetch(`https://${environments.preview.host}/health`, { signal: AbortSignal.timeout(20_000), redirect: 'manual' });
    const health = await response.json().catch(() => null);
    requireValue(response.ok && health?.database && health.spamProtection && health.ordersClosed,
      `The separate preview Worker could not confirm its runtime configuration (HTTP ${response.status}).`);
    console.log('The separate Pages Worker verified the D1 and Turnstile bindings on its live preview hostname. Orders are closed.');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function prepare() {
  const [project, statements, widgets] = await Promise.all([
    api(projectPath, 'Pages project lookup'),
    source('schema.sql').then(sql => sql.split(';').map(statement => statement.trim()).filter(Boolean)),
    api('/challenges/widgets?per_page=100', 'Turnstile widget access'),
  ]);
  requireValue(project?.name === name && project.canonical_deployment?.id, 'Could not identify the production deployment to preserve.');
  const launch = await Promise.all(Object.entries(environments).map(async ([label, config]) => {
    const settings = project.deployment_configs?.[label];
    return [label, await prepareEnvironment(label, config, settings, statements, widgets)];
  }));
  const deployment_configs = Object.fromEntries(launch.filter(([, result]) => Object.keys(result.change).length)
    .map(([label, result]) => [label, result.change]));
  if (Object.keys(deployment_configs).length) await api(projectPath, 'Update Pages runtime bindings', { method: 'PATCH', body: { deployment_configs } });
  const verified = await api(projectPath, 'Verify Pages runtime bindings');
  requireValue(verified.canonical_deployment?.id === project.canonical_deployment.id,
    'The production deployment changed while configuration was running. Review the storefront.');
  for (const [label, result] of launch) {
    if (!result.complete) continue;
    const state = verified.deployment_configs?.[label];
    requireValue(state?.d1_databases?.ORDERS_DB?.id === result.databaseId && state.env_vars?.TURNSTILE_SECRET_KEY?.type === 'secret_text',
      `${label} database or Turnstile binding did not persist.`);
    console.log(`${label} Pages runtime bindings verified. Order intake remains disabled.`);
  }
  console.log('The current production deployment was preserved.');
  const result = await Promise.allSettled([
    probeAccess(),
    launch[0][1].databaseId ? prepareRetry(launch[0][1].databaseId) : Promise.reject(new Error('The retry Worker requires the production D1 database.')),
  ]);
  for (const item of result) if (item.status === 'rejected') console.error(item.reason.message);
  if (launch[1][1].complete) {
    try {
      await verifyPreview(project.production_branch);
      const afterPreview = await api(projectPath, 'Verify production after the preview deployment');
      requireValue(afterPreview.canonical_deployment?.id === project.canonical_deployment.id,
        'The production deployment changed while previewing. Review the storefront.');
      console.log('The existing production deployment was verified again after the preview test.');
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
  console.log(`Resend API key provided: ${Boolean(process.env.RESEND_API_KEY)}.`);
  console.log(`Order notification inbox provided: ${Boolean(process.env.EMAIL_OWNER_TO)}.`);
  console.log(`Owner sign-in email provided: ${Boolean(process.env.ACCESS_OWNER_EMAIL)}.`);
  if (launch.some(([, environment]) => !environment.complete) || result.some(item => item.status === 'rejected')) process.exitCode = 1;
}

export { api, query, requireValue, wrangler, mask, name, projectPath, retryScript, environments, plain, secret };

if (pathToFileURL(process.argv[1] || '').href === import.meta.url) {
  prepare().catch(error => { console.error(error.message || 'Cloudflare configuration failed.'); process.exitCode = 1; });
}
