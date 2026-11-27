// Cloudflare Worker entry. Static files in /public are served by Workers Assets;
// every /api/* request comes here.
import cfg from '../client.config.js';
import { handle } from './api.js';
import { d1Store } from './store/d1.js';

export default {
  async fetch(request, env) {
    const res = await handle(request, { store: d1Store(env.DB), env, cfg });
    if (res) return res;
    return env.ASSETS.fetch(request);
  },
};
