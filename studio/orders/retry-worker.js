import { deliverDue } from './notifications.js';

export default {
  scheduled(_event, env, context) {
    context.waitUntil(deliverDue(env));
  },
};
