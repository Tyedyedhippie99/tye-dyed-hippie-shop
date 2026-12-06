import { randomUUID } from 'node:crypto';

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
  requireValue(response.ok && result?.success, `${operation} failed (HTTP ${response.status}${codes ? `, Cloudflare ${codes}` : ''}).`);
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
  if (challenge.status === 'fulfilled') {
    envVars.TURNSTILE_SITE_KEY = plain(challenge.value.sitekey);
    envVars.TURNSTILE_SECRET_KEY = secret(challenge.value.secret);
  }
  const change = { ...(Object.keys(envVars).length ? { env_vars: envVars } : {}),
    ...(storage.status === 'fulfilled' ? { d1_databases: { ORDERS_DB: { id: storage.value } } } : {}) };
  return { change, databaseId: storage.value, complete: storage.status === 'fulfilled' && challenge.status === 'fulfilled' };
}

async function prepareRetry(databaseId) {
  const scriptPath = `/workers/scripts/${retryScript}`;
  const scripts = await api('/workers/scripts', 'Worker scripts access');
  requireValue(Array.isArray(scripts), 'Worker scripts access did not return a script list.');
  if (scripts.some(script => script.id === retryScript)) {
    console.log('The private retry Worker already exists. Existing script settings were preserved.');
    return;
  }
  const [worker, notifications] = await Promise.all([source('retry-worker.js'), source('notifications.js')]);
  const files = new FormData();
  files.set('metadata', new Blob([JSON.stringify({ main_module: 'retry-worker.js', compatibility_date: '2026-12-06',
    bindings: [{ name: 'ORDERS_DB', type: 'd1', id: databaseId },
      { name: 'SITE_ORIGIN', type: 'plain_text', text: `https://${environments.production.host}` }] })], { type: 'application/json' }));
  files.set('retry-worker.js', new Blob([worker], { type: 'application/javascript+module' }), 'retry-worker.js');
  files.set('notifications.js', new Blob([notifications], { type: 'application/javascript+module' }), 'notifications.js');
  await api(scriptPath, 'Workers Edit deployment', { method: 'PUT', body: files });
  await api(`${scriptPath}/subdomain`, 'Disable public Worker addresses', { method: 'POST', body: { enabled: false, previews_enabled: false } });
  console.log('Workers Edit verified by deploying the private email retry Worker. Its schedule will be configured after mail credentials are available.');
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
  const deployment_configs = Object.fromEntries(launch.map(([label, result]) => [label, result.change]));
  await api(projectPath, 'Update Pages runtime bindings', { method: 'PATCH', body: { deployment_configs } });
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
    api('/access/apps?per_page=20', 'Access application permissions').then(apps => {
      requireValue(Array.isArray(apps), 'Cloudflare Access did not return a list of applications.');
      console.log('Cloudflare Access application permissions verified. An owner email is needed to create the private access policy.');
    }),
    launch[0][1].databaseId ? prepareRetry(launch[0][1].databaseId) : Promise.reject(new Error('The retry Worker requires the production D1 database.')),
  ]);
  for (const item of result) if (item.status === 'rejected') console.error(item.reason.message);
  console.log(`Resend API key provided: ${Boolean(process.env.RESEND_API_KEY)}.`);
  console.log(`Order notification inbox provided: ${Boolean(process.env.EMAIL_OWNER_TO)}.`);
  console.log(`Owner sign-in email provided: ${Boolean(process.env.ACCESS_OWNER_EMAIL)}.`);
  if (launch.some(([, environment]) => !environment.complete) || result.some(item => item.status === 'rejected')) process.exitCode = 1;
}

prepare().catch(error => { console.error(error.message || 'Cloudflare configuration failed.'); process.exitCode = 1; });
