import { createHash, randomBytes } from 'node:crypto';
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { api, query, requireValue, wrangler, mask, name, projectPath, retryScript, environments, plain, secret } from './cloudflare-orders.mjs';

const release = resolve('storefront-release/studio');
const issuer = 'https://odd-forest-282c.cloudflareaccess.com';
const from = 'TYE DYED HIPPIE Shop <orders@notify.tyedyedhippie.com>';
const email = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/u;
function mailbox(secretValue) {
  const value = secretValue?.replace(/[\u200b\u200e\u200f\ufeff]/g, '').trim()
    .replace(/^(?:TDH_ORDER_EMAIL|TDH_OWNER_EMAIL|EMAIL_OWNER_TO|ACCESS_OWNER_EMAIL)\s*=\s*/i, '') || '';
  if (email.test(value) && !/[\"'=:()]/.test(value)) return value;
  const candidates = [...new Set(value.match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [])];
  return candidates.length === 1 && email.test(candidates[0]) ? candidates[0] : null;
}
const inbox = mailbox(process.env.EMAIL_OWNER_TO);
const owner = mailbox(process.env.ACCESS_OWNER_EMAIL) || inbox;
const resendKey = process.env.RESEND_API_KEY?.trim();
const environment = {
  production: { host: environments.production.host, label: 'TYE DYED HIPPIE Shop Owner' },
  preview: { host: environments.preview.host, label: 'TYE DYED HIPPIE Shop Owner Preview' },
};
for (const value of [inbox, owner, resendKey]) mask(value);
console.log(`TDH_ORDER_EMAIL ${inbox ? 'contains one usable email address' : process.env.EMAIL_OWNER_TO ? 'is present but contains no unambiguous mailbox address' : 'is missing'}.`);
console.log(`RESEND_API_KEY ${resendKey ? 'is present' : 'is missing'}.`);

async function attempt(operation) {
  try { return await operation(); }
  catch (error) { console.error(error.message); process.exitCode = 1; return null; }
}

async function ownerAccess(config, apps) {
  requireValue(email.test(owner || ''), 'TDH_ORDER_EMAIL must contain the owner’s email address.');
  const destinations = ['/owner', '/api/owner'].map(path => ({ type: 'public', uri: config.host + path }));
  const requestedPolicy = { name: 'Shop owner only', decision: 'allow', include: [{ email: { email: owner } }] };
  const existing = apps.find(app => app.name === config.label);
  const app = existing || await api('/access/apps', `Create ${config.label} Access application`, {
    method: 'POST', body: { name: config.label, domain: destinations[0].uri, type: 'self_hosted', destinations,
      session_duration: '12h', app_launcher_visible: false, http_only_cookie_attribute: true, policies: [requestedPolicy] },
  });
  const full = await api(`/access/apps/${app.id}`, `Verify ${config.label} Access application`);
  const patterns = (full.destinations || []).map(item => item.uri);
  requireValue(full.type === 'self_hosted' && patterns.length === destinations.length && destinations.every(item => patterns.includes(item.uri)),
    `${config.label} does not cover exactly the intended owner routes.`);
  const policies = await api(`/access/apps/${app.id}/policies`, `Verify ${config.label} Access policy`);
  const access = policies?.[0];
  requireValue(policies?.length === 1 && access.decision === 'allow' && access.include?.length === 1 &&
    access.include[0].email?.email?.toLowerCase() === owner.toLowerCase() && !access.exclude?.length,
    `${config.label} does not have the expected owner-only policy.`);
  requireValue(typeof full.aud === 'string' && full.aud.length > 20, `${config.label} did not return an application audience.`);
  mask(full.aud);
  console.log(`${config.label} verified with an owner-only policy.`);
  return full.aud;
}

async function verifyEdgeOwner(host, label) {
  for (const path of ['/owner/', '/api/owner/orders']) {
    const result = await fetch(`https://${host}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
    const target = result.headers.get('location');
    requireValue(result.status >= 300 && result.status < 400 && target && new URL(target, `https://${host}`).origin === issuer,
      `${label} ${path} did not redirect an anonymous request to Cloudflare Access (HTTP ${result.status}).`);
  }
  console.log(`${label} owner dashboard and API both require Cloudflare Access sign-in.`);
}

async function retryWorker(databaseId) {
  requireValue(/^[\da-f-]{36}$/i.test(databaseId || ''), 'The verified production D1 binding is required for retries.');
  const active = Boolean(resendKey && inbox);
  if (!active) {
    const existing = await api('/workers/scripts', 'Inspect existing retry Worker');
    if (existing.some(item => item.id === retryScript)) {
      console.log('The retry Worker already exists. It was preserved while the owner email is unavailable.');
      return;
    }
  }
  const work = await mkdtemp(join(tmpdir(), 'tye-mail-retry-'));
  try {
    const secretsFile = join(work, 'worker-secrets.json');
    await Promise.all([
      copyFile(join(release, 'orders/retry-worker.js'), join(work, 'retry-worker.js')),
      copyFile(join(release, 'orders/notifications.js'), join(work, 'notifications.js')),
      writeFile(secretsFile, JSON.stringify({ ...(resendKey ? { RESEND_API_KEY: resendKey } : {}), ...(inbox ? { EMAIL_OWNER_TO: inbox } : {}) }), { mode: 0o600 }),
      writeFile(join(work, 'wrangler.jsonc'), JSON.stringify({ name: retryScript, main: 'retry-worker.js',
        compatibility_date: '2026-12-06', workers_dev: false, preview_urls: false, triggers: { crons: active ? ['*/5 * * * *'] : [] },
        vars: { SITE_ORIGIN: `https://${environment.production.host}`, EMAIL_FROM: from },
        d1_databases: [{ binding: 'ORDERS_DB', database_name: environments.production.dbName, database_id: databaseId }] })),
    ]);
    await wrangler(work, ['deploy', '--secrets-file', secretsFile], 'Private retry Worker deployment');
    const workerPath = `/workers/scripts/${retryScript}`;
    const [addresses, triggers] = await Promise.all([
      api(`${workerPath}/subdomain`, 'Verify private retry Worker addresses'),
      api(`${workerPath}/schedules`, 'Verify email retry schedule'),
    ]);
    requireValue(addresses.enabled === false && addresses.previews_enabled === false, 'The retry Worker has a public address enabled.');
    const schedules = triggers?.schedules || [];
    requireValue(active ? schedules.some(entry => entry.cron === '*/5 * * * *') : schedules.length === 0,
      'The private Worker schedule does not match its mail configuration.');
    console.log(active ? 'Workers Scripts Edit verified: the private retry Worker deployed with a five-minute schedule.'
      : 'Workers Scripts Edit verified: the private retry Worker deployed with no public address and its schedule paused.');
    return true;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function settings(project, audiences, gate) {
  const deployment_configs = {};
  for (const label of ['production', 'preview']) {
    const current = project.deployment_configs?.[label];
    requireValue(current?.d1_databases?.ORDERS_DB?.id && current.env_vars?.TURNSTILE_SECRET_KEY?.type === 'secret_text' &&
      current.env_vars?.ORDERS_ENABLED?.value === 'false', `${label} does not have verified storage, spam protection, and closed ordering.`);
    deployment_configs[label] = { env_vars: { ...(resendKey && email.test(inbox || '') ? {
      EMAIL_FROM: plain(from), EMAIL_OWNER_TO: secret(inbox), RESEND_API_KEY: secret(resendKey),
    } : {}), ...(audiences[label] ? { ACCESS_ISSUER: plain(issuer), ACCESS_AUDIENCE: secret(audiences[label]), ACCESS_OWNER_EMAIL: secret(owner) } : {}),
    ...(label === 'preview' ? { TDH_LAUNCH_TEST_KEY: secret(gate) } : {}) } };
  }
  await api(projectPath, 'Set protected Pages mail and owner bindings', { method: 'PATCH', body: { deployment_configs } });
  const updated = await api(projectPath, 'Verify that Pages ordering is closed');
  for (const label of ['preview', 'production']) {
    const env = updated.deployment_configs?.[label]?.env_vars;
    requireValue(env?.ORDERS_ENABLED?.value === 'false' && env.TURNSTILE_SECRET_KEY?.type === 'secret_text',
      `${label} order gate or Turnstile setting changed unexpectedly.`);
    if (resendKey && inbox) requireValue(env.RESEND_API_KEY?.type === 'secret_text', `${label} mail secret was not saved securely.`);
    if (audiences[label]) requireValue(env.ACCESS_OWNER_EMAIL?.type === 'secret_text', `${label} owner email was not saved securely.`);
  }
  requireValue(!updated.deployment_configs?.production?.env_vars?.TDH_LAUNCH_TEST_KEY, 'A preview-only gate appeared in production.');
  console.log('Pages mail and owner settings were saved with ordering closed in production and preview.');
}

async function deployPreview(project) {
  const branch = 'order-launch-check';
  requireValue(project.production_branch && project.production_branch !== branch, 'The restricted test must use a separate preview branch.');
  const output = join(release, 'dist');
  await copyFile(join(output, '_worker.js/index.js'), join(output, '_worker.js/storefront.js'));
  await writeFile(join(output, '_worker.js/index.js'), `import storefront from './storefront.js';
import { handleOrderRequest } from './api.js';
import { catalog } from './catalog.js';
export default { async fetch(request, env, context) {
  const path = decodeURIComponent(new URL(request.url).pathname);
  if (path === '/owner' || path.startsWith('/owner/') || path === '/api/owner' || path.startsWith('/api/owner/')) {
    return storefront.fetch(request, env, context);
  }
  if (/^\\/assets\\/[a-z0-9-]+\\.(?:css|js|woff2|png|webp)$/.test(path) && ['GET', 'HEAD'].includes(request.method)) {
    return storefront.fetch(request, env, context);
  }
  const supplied = request.headers.get('X-TDH-Launch-Test') || '';
  const key = env.TDH_LAUNCH_TEST_KEY;
  if (!key || supplied.length !== key.length || !crypto.subtle.timingSafeEqual(new TextEncoder().encode(supplied), new TextEncoder().encode(key))) {
    return new Response('Restricted preview', { status: 403, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
  }
  if (path === '/api/custom/requests' && request.method === 'POST') {
    const form = await request.clone().formData();
    if (form.get('email') !== env.EMAIL_OWNER_TO) return new Response('Use the authorized test inbox.', { status: 403 });
    return handleOrderRequest(request, { ...env, ORDER_CATALOG: catalog }, context, { demo: true });
  }
  return storefront.fetch(request, env, context);
} };`);
  const directory = await mkdtemp(join(tmpdir(), 'tye-restricted-preview-'));
  try {
    await wrangler(directory, ['pages', 'deploy', output, '--project-name', name, '--branch', branch], 'Restricted staging deployment');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
  const anon = await fetch(`https://${environment.preview.host}/custom/`, { signal: AbortSignal.timeout(15_000) });
  requireValue(anon.status === 403, `Anonymous visitors could access the staging form (HTTP ${anon.status}).`);
  console.log('The test storefront deployed to a separate preview and rejects anonymous order access.');
}

async function testOrder(project, gate) {
  requireValue(resendKey && email.test(inbox || ''), 'The preview order test requires RESEND_API_KEY and TDH_ORDER_EMAIL.');
  const origin = `https://${environment.preview.host}`;
  const requestSeed = createHash('sha256').update(`tye-shop-prelaunch-${process.env.GITHUB_RUN_ID}`).digest('hex');
  const key = `${requestSeed.slice(0, 8)}-${requestSeed.slice(8, 12)}-4${requestSeed.slice(13, 16)}-a${requestSeed.slice(17, 20)}-${requestSeed.slice(20, 32)}`;
  const form = new FormData();
  for (const [field, value] of Object.entries({ requestKey: key, pricingVersion: '0', name: 'Launch test', email: inbox,
    phone: '3035550142', contact: 'Email', product: 'bedding', collection: 'complete-set', design: 'mr-charlie', size: 'Queen',
    quantity: '1', destination: '80001', fulfillment: 'Shipping', payment: 'Venmo', special: 'PRELAUNCH TEST — DO NOT FULFILL' })) form.set(field, value);
  const url = `${origin}/api/custom/requests`;
  const anonymous = await fetch(url, { method: 'POST', body: form, headers: { Origin: origin }, signal: AbortSignal.timeout(15_000) });
  requireValue(anonymous.status === 403, `The private preview did not reject an anonymous test submission (HTTP ${anonymous.status}).`);
  const reply = await fetch(url, { method: 'POST', body: form, headers: { Origin: origin, 'X-TDH-Launch-Test': gate }, signal: AbortSignal.timeout(20_000) });
  const receipt = await reply.json().catch(() => null);
  requireValue([200, 201].includes(reply.status) && /^TDH-[A-F\d]{16}$/.test(receipt?.requestNumber || ''),
    `The restricted preview order failed (HTTP ${reply.status}).`);
  const databaseId = project.deployment_configs.preview.d1_databases.ORDERS_DB.id;
  const [saved] = await query(databaseId, 'SELECT details FROM orders WHERE id = ? AND request_key = ?', [receipt.requestNumber, key]);
  requireValue(saved && JSON.parse(saved.details).pricing.subtotal === 27500, 'The live preview order or its server-calculated price was not saved correctly.');
  console.log('A restricted live preview order was saved in Cloudflare D1 with the correct $275 subtotal.');
  let messages = [];
  for (let index = 0; index < 12; index++) {
    messages = await query(databaseId, 'SELECT kind, provider_id, sent_at FROM order_email WHERE order_id = ? ORDER BY kind', [receipt.requestNumber]);
    if (messages.length === 2 && messages.every(item => item.sent_at && item.provider_id)) break;
    await delay(3000);
  }
  requireValue(messages.length === 2 && messages.every(item => item.sent_at && item.provider_id),
    'The order was saved, but Resend has not accepted both messages. Check the verified sender and sending-key scope.');
  console.log('Resend accepted both the owner notification and the customer confirmation for the authorized inbox.');
  const delivery = async message => {
    for (let index = 0; index < 10; index++) {
      const response = await fetch(`https://api.resend.com/emails/${message.provider_id}`, {
        headers: { Authorization: `Bearer ${resendKey}` }, signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) return `${message.kind} inbox delivery status unavailable from the Resend API (HTTP ${response.status}).`;
      const value = await response.json();
      if (['delivered', 'opened', 'clicked'].includes(value.last_event)) return `${message.kind} inbox delivery verified by Resend.`;
      if (['bounced', 'failed', 'complained', 'suppressed'].includes(value.last_event)) return `${message.kind} inbox delivery failed (${value.last_event}).`;
      await delay(4000);
    }
    return `${message.kind} inbox delivery still pending at Resend.`;
  };
  for (const status of await Promise.all(messages.map(delivery))) console.log(status);
}

async function verifyResendSimulator() {
  requireValue(resendKey, 'RESEND_API_KEY is missing.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json', 'Idempotency-Key': `tye-shop-resend-simulator-${process.env.GITHUB_RUN_ID}` },
    body: JSON.stringify({ from, to: ['delivered@resend.dev'], subject: 'TYE DYED HIPPIE Shop sender check',
      text: 'This test uses Resend’s simulated recipient to verify the authorized sending domain and key.' }),
  });
  const value = await response.json().catch(() => null);
  const reason = ['validation_error', 'restricted_api_key', 'invalid_api_key', 'missing_api_key', 'rate_limit_exceeded'].includes(value?.name)
    ? `, ${value.name}` : '';
  requireValue(response.ok && value?.id, `Resend sender verification failed (HTTP ${response.status}${reason}).`);
  console.log('Resend accepted a message from the verified shop sender to its built-in simulator. No customer email was sent.');
}

async function prelaunch() {
  const project = await api(projectPath, 'Read the existing Pages settings');
  requireValue(project?.name === name && project.canonical_deployment?.id, 'The existing production deployment could not be identified.');
  const apps = await attempt(() => api('/access/apps?per_page=100', 'Read the account Access applications'));
  if (!inbox) {
    if (apps) console.log('The Cloudflare Access API is available. An exact owner mailbox is still required before adding the allow policy.');
    await Promise.all([
      attempt(verifyResendSimulator),
      attempt(() => retryWorker(project.deployment_configs?.production?.d1_databases?.ORDERS_DB?.id)),
    ]);
    const after = await api(projectPath, 'Verify the production deployment was preserved');
    requireValue(after.canonical_deployment?.id === project.canonical_deployment.id, 'The production deployment changed during this test.');
    console.log('The original production deployment was preserved.');
    process.exitCode = 1;
    return;
  }
  const gate = randomBytes(32).toString('hex');
  mask(gate);
  const audiences = {};
  if (apps) {
    requireValue(Array.isArray(apps), 'Could not read the Access application list.');
    for (const label of ['production', 'preview']) audiences[label] = await attempt(() => ownerAccess(environment[label], apps));
  }
  const worker = attempt(() => retryWorker(project.deployment_configs?.production?.d1_databases?.ORDERS_DB?.id));
  await settings(project, audiences, gate);
  if (audiences.production) await attempt(() => verifyEdgeOwner(environment.production.host, 'Production'));
  const preview = await attempt(async () => { await deployPreview(project); return true; });
  if (preview && audiences.preview) await attempt(() => verifyEdgeOwner(environment.preview.host, 'Preview'));
  if (preview && process.env.SEND_TEST_ORDER === 'true') await attempt(() => testOrder(project, gate));
  await worker;
  const after = await api(projectPath, 'Verify the production deployment was preserved');
  requireValue(after.canonical_deployment?.id === project.canonical_deployment.id, 'The production deployment changed during this test.');
  console.log('The original production deployment was preserved.');
}

prelaunch().catch(error => { console.error(error.message); process.exitCode = 1; });
