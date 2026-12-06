import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { api, requireValue, wrangler, mask, name, projectPath, retryScript, plain } from './cloudflare-orders.mjs';

const origin = 'https://shop.tyedyedhippie.com';
const accessOrigin = 'https://odd-forest-282c.cloudflareaccess.com';
const output = resolve('studio/dist-release');
const releaseCommand = 'node studio/build.mjs --public-gallery';
const revision = process.env.GITHUB_SHA;
const apiGet = (path, options = {}) => fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(12_000), ...options });

function configured(project, acceptingOrders) {
  const production = project.deployment_configs?.production;
  const vars = production?.env_vars || {};
  const required = {
    'database binding': production?.d1_databases?.ORDERS_DB?.id,
    'canonical origin': vars.SITE_ORIGIN?.value === origin,
    'Turnstile site key': vars.TURNSTILE_SITE_KEY?.value,
    'Turnstile secret': vars.TURNSTILE_SECRET_KEY?.type === 'secret_text',
    'email sender': vars.EMAIL_FROM?.value,
    'Resend secret': vars.RESEND_API_KEY?.type === 'secret_text',
    'order inbox': vars.EMAIL_OWNER_TO?.type === 'secret_text',
    'owner identity': vars.ACCESS_OWNER_EMAIL?.type === 'secret_text',
    'Access issuer': vars.ACCESS_ISSUER?.value === accessOrigin,
    'Access audience': vars.ACCESS_AUDIENCE,
    'no preview gate in production': !vars.TDH_LAUNCH_TEST_KEY,
    'production order switch': vars.ORDERS_ENABLED?.value === String(acceptingOrders) || vars.ORDERS_ENABLED?.value === acceptingOrders,
    'preview order switch stays closed': ['false', false].includes(project.deployment_configs?.preview?.env_vars?.ORDERS_ENABLED?.value),
  };
  const missing = Object.entries(required).filter(([, pass]) => !pass).map(([key]) => key);
  requireValue(!missing.length, `Cloudflare configuration check failed: ${missing.join(', ')}.`);
}

async function smoke() {
  const [home, order, prices, gallery, config, sitemap, owner, ownerApi] = await Promise.all([
    apiGet('/'), apiGet('/custom/'), apiGet('/pricing/'), apiGet('/my-art-in-action/'), apiGet('/api/custom/config'),
    apiGet('/sitemap.xml'), apiGet('/owner/'), apiGet('/api/owner/orders'),
  ]);
  requireValue(home.ok && (await home.text()).includes('Welcome to My Colorful Little World'), 'The live homepage did not show the approved storefront.');
  requireValue([order, prices, gallery].every(response => response.ok), 'A primary storefront page failed to load.');
  requireValue(sitemap.ok && (await sitemap.text()).includes(origin + '/custom/'), 'The canonical sitemap did not load.');
  for (const response of [owner, ownerApi]) {
    const redirect = response.headers.get('location');
    requireValue(response.status >= 300 && response.status < 400 && redirect && new URL(redirect, origin).origin === accessOrigin,
      `An unauthenticated owner route did not require Cloudflare Access (HTTP ${response.status}).`);
  }
  const state = await config.json().catch(() => null);
  requireValue(config.ok && state?.enabled === true && state.demo === false && state.siteKey &&
    state.pricing?.book?.products?.bedding && state.catalog?.photos?.length > 100,
    'The production order form, approved catalog, or pricing is not active.');
  const photoPath = state.catalog.photos[0].src;
  requireValue(/^\/assets\/portfolio\/[a-z0-9/-]+\.webp$/.test(photoPath), 'The order gallery did not return an approved artwork path.');
  const photo = await apiGet(photoPath);
  requireValue(photo.ok && photo.headers.get('content-type')?.startsWith('image/webp'), 'An approved catalog photograph did not load.');
  const request = new FormData();
  request.set('requestKey', randomUUID());
  const rejected = await apiGet('/api/custom/requests', { method: 'POST', headers: { Origin: origin }, body: request });
  const guard = await rejected.json().catch(() => null);
  requireValue(rejected.status === 400 && guard?.error?.includes('spam check'),
    `The public order form did not reject a submission without Turnstile (HTTP ${rejected.status}).`);
  console.log('Public storefront, pricing, artwork, sitemap, live order configuration, Turnstile gate, and private owner routes verified.');
}

async function waitForSmoke() {
  let failure;
  for (let retry = 0; retry < 14; retry++) {
    try { await smoke(); return; }
    catch (error) { failure = error; await delay(2500); }
  }
  throw failure;
}

async function publish() {
  requireValue(process.env.GITHUB_REF === 'refs/heads/main' && /^[\da-f]{40}$/i.test(revision || ''), 'Dispatch this production workflow on main.');
  const baseline = await api(projectPath, 'Read the current production project');
  requireValue(baseline?.name === name && baseline.production_branch === 'main' && baseline.canonical_deployment?.id,
    'The expected GitHub-connected Cloudflare production project was not found.');
  requireValue(baseline.source?.type === 'github' && baseline.source.config?.production_deployments_enabled !== false,
    'The established automatic GitHub production deployment is not enabled.');
  if (baseline.deployment_configs?.production?.env_vars?.ORDERS_ENABLED?.value === 'true') {
    await smoke();
    console.log('The production storefront and orders are already live.');
    return;
  }
  configured(baseline, false);
  const oldHomepage = await readFile(resolve('index.html'), 'utf8');
  const response = await apiGet('/');
  requireValue(response.ok && (await response.text()) === oldHomepage, 'The public homepage changed since Coming Soon.');
  const [subdomain, schedule] = await Promise.all([
    api(`/workers/scripts/${retryScript}/subdomain`, 'Verify the retry Worker is private'),
    api(`/workers/scripts/${retryScript}/schedules`, 'Verify the live email retry schedule'),
  ]);
  requireValue(subdomain.enabled === false && subdomain.previews_enabled === false && schedule?.schedules?.some(entry => entry.cron === '*/5 * * * *'),
    'The private retry Worker or its five-minute retry schedule is missing.');
  const before = baseline.canonical_deployment.id;
  mask(before);
  const productionFlags = enabled => ({ deployment_configs: { production: { env_vars: {
    ORDERS_ENABLED: plain(String(enabled)), GALLERY_SUBMISSIONS_ENABLED: plain(String(enabled)), NODE_VERSION: plain('22'),
  } } } });
  try {
    await api(projectPath, 'Configure GitHub builds and enable production orders', { method: 'PATCH', body: {
      ...productionFlags(true), build_config: { root_dir: '', build_command: releaseCommand, destination_dir: 'studio/dist-release' },
    } });
    let failure;
    for (let attempt = 0; attempt < 10; attempt++) {
      try {
        const ready = await api(projectPath, 'Confirm configuration before deploying');
        configured(ready, true);
        requireValue(ready.canonical_deployment?.id === before && ready.build_config?.build_command === releaseCommand &&
          ready.build_config?.destination_dir === 'studio/dist-release', 'The expected build settings or Coming Soon deployment changed before publication.');
        failure = null;
        break;
      } catch (error) {
        failure = error;
        await delay(1500);
      }
    }
    if (failure) throw failure;
    await wrangler(process.cwd(), ['pages', 'deploy', output, '--project-name', name, '--branch', 'main',
      '--commit-hash', revision, '--commit-message', 'Publish the approved TYE DYED HIPPIE storefront'], 'Cloudflare Pages production deployment');
    await waitForSmoke();
    const live = await api(projectPath, 'Verify the production deployment');
    requireValue(live.canonical_deployment?.id && live.canonical_deployment.id !== before &&
      live.canonical_deployment.environment === 'production', 'Cloudflare did not record a new production deployment.');
    requireValue(live.source?.type === 'github' && live.source.config?.production_deployments_enabled !== false &&
      live.build_config?.build_command === releaseCommand, 'Automatic GitHub deployment settings did not persist.');
    configured(live, true);
    console.log('The production shop is live and automatic GitHub deployments use the approved storefront build.');
  } catch (error) {
    console.error(error.message);
    const state = await api(projectPath, 'Identify the current deployment for recovery');
    await api(projectPath, 'Close production order intake after failed verification', { method: 'PATCH', body: productionFlags(false) });
    if (state.canonical_deployment?.id !== before) {
      requireValue(state.canonical_deployment?.deployment_trigger?.metadata?.commit_hash === revision,
        'A different production revision appeared. Manual rollback review is required.');
      await api(`${projectPath}/deployments/${before}/rollback`, 'Restore the Coming Soon deployment', { method: 'POST' });
    }
    console.log('Production order intake was closed and the original Coming Soon deployment was retained or restored.');
    process.exitCode = 1;
  }
}

publish().catch(error => { console.error(error.message); process.exitCode = 1; });
