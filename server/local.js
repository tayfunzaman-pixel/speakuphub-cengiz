// Run CENGİZ SpeakUpHub on your own computer:  node server/local.js   → http://localhost:8788
// Uses a JSON file (data/speakuphub.json) instead of Cloudflare D1. No npm packages needed.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import cfg from '../client.config.js';
import { handle } from '../src/api.js';
import { jsonStore } from '../src/store/json.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');

// Load .env (PORT, ADMIN_EMAIL, ADMIN_PASSWORD ...)
const envFile = join(root, '.env');
const env = { ...process.env };
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const store = jsonStore(join(root, 'data', 'speakuphub.json'));
const port = Number(env.PORT || 8788);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json' };

createServer(async (req, res) => {
  try {
    const url = `http://localhost:${port}${req.url}`;
    if (req.url.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const request = new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
      const response = await handle(request, { store, env, cfg });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    let p = normalize(decodeURIComponent(new URL(url).pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = join(pub, p);
    if (!file.startsWith(pub)) { res.writeHead(403); return res.end(); }
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(pub, 'index.html');
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(readFileSync(file));
  } catch (e) {
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end(String(e));
  }
}).listen(port, () => {
  console.log(`\n  CENGİZ SpeakUpHub  →  http://localhost:${port}\n  Client: ${cfg.clientName} · ${cfg.demoMode ? 'DEMO mode' : 'client mode'}\n`);
});
