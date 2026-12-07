import { deliverDue } from './notifications.js';
import { preserveLegacyReferences } from './references.js';

export default {
  scheduled(_event, env, context) {
    context.waitUntil(preserveLegacyReferences(env, true).catch(() => {}).then(() => deliverDue(env)));
  },
};
