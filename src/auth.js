// Sign-in: PBKDF2 password hashes, random session tokens in an HttpOnly cookie,
// simple lockout after repeated failures. Optional Cloudflare Access: when
// TRUST_CF_ACCESS=true, the e-mail verified by Access identifies the user.
const enc = new TextEncoder();
const ITER = 20000; // keeps CPU time low on Cloudflare Workers; Access is recommended in production
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array(s.match(/../g).map((h) => parseInt(h, 16)));

async function derive(password, salt, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${hex(salt)}$${await derive(password, salt, ITER)}`;
}
export async function verifyPassword(password, stored) {
  if (!stored) return false;
  const [, iter, salt, hash] = stored.split('$');
  const got = await derive(password, unhex(salt), Number(iter));
  let diff = 0;
  for (let i = 0; i < Math.max(got.length, hash.length); i++) diff |= (got.charCodeAt(i) || 0) ^ (hash.charCodeAt(i) || 0);
  return diff === 0;
}
export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));

export function readCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}
export function sessionCookie(token, request, maxAge = 60 * 60 * 12) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `ch_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

// Resolve the signed-in user for a request.
export async function currentUser(request, { store, env, users }) {
  if (env.TRUST_CF_ACCESS === 'true') {
    const email = (request.headers.get('cf-access-authenticated-user-email') || '').toLowerCase();
    if (email) return users.find((u) => (u.email || '').toLowerCase() === email && u.active !== false) || null;
  }
  const token = readCookie(request, 'ch_session');
  if (!token) return null;
  const s = await store.get('sessions', token);
  if (!s || s.expires < Date.now()) return null;
  return users.find((u) => u.id === s.userId && u.active !== false) || null;
}

export async function startSession(store, userId, hub) {
  const token = newToken();
  // ch-update-140: the hub is kept so SpeakUpHub sessions are never screen-locked; seen = last user activity.
  await store.put('sessions', token, { id: token, userId, hub: hub ? String(hub).slice(0, 20) : null, created: Date.now(), seen: Date.now(), expires: Date.now() + 12 * 3600 * 1000 });
  return token;
}

// Lockout: 5 failed attempts → 15 minutes
export async function checkLock(store, email) {
  const r = await store.get('loginFails', email);
  return r && r.until && r.until > Date.now() ? r.until : 0;
}
export async function recordFail(store, email) {
  const r = (await store.get('loginFails', email)) || { id: email, n: 0 };
  r.n += 1;
  if (r.n >= 5) { r.until = Date.now() + 15 * 60 * 1000; r.n = 0; }
  await store.put('loginFails', email, r);
}
export const clearFails = (store, email) => store.del('loginFails', email);
