import { setTimeout as delay } from 'node:timers/promises';
import { api, name, projectPath, requireValue, wrangler } from '../scripts/cloudflare-orders.mjs';
import { applySyncSchema, shopProject, smoke, uuid } from './common.mjs';

async function stage() {
  const { live, database, previewDatabase, preview } = await shopProject();
  requireValue(uuid.test(previewDatabase || '') && previewDatabase !== database &&
    [false, 'false'].includes(preview?.env_vars?.ORDERS_ENABLED?.value),
    'The preview database is shared with production, missing, or taking orders.');
  await applySyncSchema(previewDatabase);
  const revision = process.env.GITHUB_SHA;
  const branch = 'apparel-sync-stage-' + process.env.GITHUB_RUN_ID;
  requireValue(/^apparel-sync-stage-\d+$/.test(branch) && /^[a-f\d]{40}$/i.test(revision || ''), 'Invalid staging revision.');
  await wrangler(process.cwd(), ['pages', 'deploy', 'studio/dist-release', '--project-name', name, '--branch', branch,
    '--commit-hash', revision, '--commit-message', 'Stage the apparel order connection'], 'Deploy the isolated Pages build');
  for (let attempt = 0; attempt < 12; attempt++) {
    const [project, deployments] = await Promise.all([
      api(projectPath, 'Verify production was preserved'),
      api(projectPath + '/deployments?per_page=25', 'Find the isolated Pages deployment'),
    ]);
    requireValue(project.canonical_deployment?.id === live, 'The live deployment changed while staging.');
    const deployment = deployments.find(item => item.deployment_trigger?.metadata?.branch === branch &&
      item.deployment_trigger?.metadata?.commit_hash === revision && item.environment === 'preview');
    if (deployment?.url) {
      try {
        await smoke(deployment.url, false);
        console.log('The isolated Pages deployment passed storefront and private-route checks. Production stayed on its prior deployment.');
        return;
      } catch (error) {
        if (attempt === 11) throw error;
      }
    }
    await delay(2500);
  }
  throw new Error('The isolated Pages deployment did not become ready.');
}

stage().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
