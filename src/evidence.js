// Evidence by default (ISO 37301 §7.5): every recorded action becomes a link in a
// SHA-256 hash chain. Changing or deleting any past record breaks the chain, and
// verifyChain() shows exactly where. Works in Node 18+ and Cloudflare Workers.

const enc = new TextEncoder();

export async function sha256(text) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Fingerprint of a file's bytes (given as base64), so it matches `shasum -a 256 <file>` on the original.
export async function sha256Bytes(b64) {
  const bytes = Uint8Array.from(atob(String(b64 || '')), (ch) => ch.charCodeAt(0));
  const buf = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// Recompute a stored file's fingerprint the way it was made (older files: over the base64 text).
export const fileHash = (f) => (f.alg === 'sha256-file' ? sha256Bytes(f.data) : sha256(String(f.data)));

// Stable JSON (sorted keys) so the same content always gives the same hash.
export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v ?? null);
}

export const seal = (obj) => sha256(canonical(obj));

export async function appendAudit(store, { userId, userName, action, detail = '', ref = null }) {
  const head = (await store.get('meta', 'auditHead')) || { seq: 0, hash: 'GENESIS' };
  const seq = head.seq + 1;
  const at = new Date().toISOString();
  const payload = { seq, at, userId: userId || null, userName: userName || null, action, detail: String(detail || ''), ref };
  const hash = await sha256(head.hash + canonical(payload));
  const rec = { id: 'a' + String(seq).padStart(9, '0'), ...payload, prevHash: head.hash, hash };
  await store.put('audit', rec.id, rec);
  await store.put('meta', 'auditHead', { id: 'auditHead', seq, hash, at });
  return rec;
}

export async function verifyChain(store) {
  const list = (await store.list('audit')).filter((r) => r.seq).sort((a, b) => a.seq - b.seq);
  let prev = 'GENESIS';
  for (const r of list) {
    const { seq, at, userId, userName, action, detail, ref } = r;
    const expect = await sha256(prev + canonical({ seq, at, userId, userName, action, detail, ref }));
    if (r.prevHash !== prev || r.hash !== expect) return { ok: false, count: list.length, brokenAt: seq };
    prev = r.hash;
  }
  return { ok: true, count: list.length, head: prev };
}
