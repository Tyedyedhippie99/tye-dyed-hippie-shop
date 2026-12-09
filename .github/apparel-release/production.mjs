import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { api, name, plain, projectPath, requireValue, wrangler } from '../scripts/cloudflare-orders.mjs';
import { applySyncSchema, backup, shop, shopProject, smoke } from './common.mjs';

function sameSetting(before, after) {
  return !!after && before.type === after.type && (before.type !== 'plain_text' || before.value === after.value);
}

async function release() {
  const revision = process.env.GITHUB_SHA;
  requireValue(process.env.GITHUB_REF === 'refs/heads/codex/apparel-release-production' &&
    /^[a-f\d]{40}$/i.test(revision || ''), 'Release from the dedicated apparel deployment branch.');
  const publicKey = (await readFile('.github/apparel-release/bridge-public.txt', 'utf8')).trim();
  requireValue(/^[a-zA-Z0-9_-]{43}$/.test(publicKey), 'Invalid apparel verification key.');
  const before = await shopProject();
  await backup(before.database);
  await applySyncSchema(before.database);
  const settings = before.production.env_vars || {};
  requireValue(!settings.APPAREL_SYNC_PUBLIC_KEY || settings.APPAREL_SYNC_PUBLIC_KEY.value === publicKey,
    'A different connection key is configured. Review it before changing production.');
  if (!settings.APPAREL_SYNC_PUBLIC_KEY) {
    await api(projectPath, 'Configure the apparel public verification key', { method:'PATCH', body:{
      deployment_configs: { production: { env_vars: { APPAREL_SYNC_PUBLIC_KEY: plain(publicKey) } } },
    }});
  }
  const current = await shopProject();
  requireValue(current.database === before.database && current.live === before.live &&
    current.production.env_vars?.APPAREL_SYNC_PUBLIC_KEY?.value === publicKey &&
    Object.entries(settings).every(([key, value]) => sameSetting(value, current.production.env_vars[key])),
    'The current production configuration did not preserve its existing settings.');
  try {
    await wrangler(process.cwd(), ['pages','deploy','studio/dist-release','--project-name',name,'--branch','main',
      '--commit-hash',revision,'--commit-message','Activate the apparel order connection'],
    'Deploy the verified storefront build');
    for (let attempt = 0; attempt < 15; attempt++) {
      const state = await shopProject();
      if (state.project.canonical_deployment?.deployment_trigger?.metadata?.commit_hash === revision) {
        try {
          await smoke(shop, true);
          console.log('The new production deployment passed the storefront, order intake and private-route smoke checks.');
          return;
        } catch (error) {
          if (attempt === 14) throw error;
        }
      }
      await delay(2600);
    }
    throw new Error('The new production deployment could not be verified.');
  } catch (error) {
    const state = await shopProject();
    if (state.live !== before.live) {
      requireValue(state.project.canonical_deployment?.deployment_trigger?.metadata?.commit_hash === revision,
        'An independent release appeared. The workflow did not replace it.');
      await api(`${projectPath}/deployments/${before.live}/rollback`, 'Restore the prior Pages deployment', {method:'POST'});
      console.log('The previous production deployment was restored after a release check failed.');
    }
    throw error;
  }
}

release().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
