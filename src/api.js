// CENGİZ SpeakUpHub API. Shared by the local Node server and the Cloudflare Worker.
// Routes: /api/bootstrap, /api/auth/*, /api/public/speakup/* (no sign-in), /api/cases/* (compliance team),
// /api/admin/* (Uyum Sorumlusu).
import { hashPassword, verifyPassword, currentUser, startSession, sessionCookie, readCookie, checkLock, recordFail, clearFails } from './auth.js';
import { appendAudit, verifyChain } from './evidence.js';
import { can, ROLES } from '../public/js/roles.js';
import { VIOLATIONS } from '../public/js/violations.js';
import { handleSpeakupPublic, handleCases } from './speakup.js';
import { ensureSeed, resetDemo } from './seed.js';

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, role: u.role, title: u.title || '', active: u.active !== false };

export async function handle(request, { store, env = {}, cfg }) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return null;
  const path = url.pathname.slice(4);
  const method = request.method;
  let body = {};
  if (!['GET', 'HEAD'].includes(method)) { try { body = await request.json(); } catch { body = {}; } }

  try {
    await ensureSeed(store, cfg, env);
    const users = await store.list('users');
    const me = await currentUser(request, { store, env, users });
    // The client IP is used only in memory to slow down key guessing; it is never stored.
    const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
    const ctx = { store, env, cfg, body, users, me, ip, lang: request.headers.get('x-lang') === 'en' ? 'en' : 'tr', url };

    // ── Bootstrap
    if (path === '/bootstrap' && method === 'GET') {
      return json({
        clientName: cfg.clientName,
        config: { landingTitle: cfg.landingTitle, demoMode: cfg.demoMode, defaultLanguage: cfg.defaultLanguage, defaultTheme: cfg.defaultTheme },
        companies: cfg.companies,
        sectors: cfg.sectors || [],
        violations: VIOLATIONS,
        me: publicUser(me),
        // Demo picker only in demo mode; never in a client deployment.
        demoUsers: cfg.demoMode ? users.filter((u) => u.active !== false).map(publicUser) : [],
        team: me ? users.map(publicUser) : [],
      });
    }

    // ── Sign-in
    if (path === '/auth/login' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      if (await checkLock(store, email)) return json({ error: 'locked' }, 429);
      const u = users.find((x) => (x.email || '').toLowerCase() === email && x.active !== false);
      if (!u || !(await verifyPassword(String(body.password || ''), u.passwordHash))) { await recordFail(store, email); return json({ error: 'invalid' }, 401); }
      await clearFails(store, email);
      const token = await startSession(store, u.id, 'speakup');
      await appendAudit(store, { userId: u.id, userName: u.name, action: 'auth.login' });
      return json({ ok: true }, 200, { 'set-cookie': sessionCookie(token, request) });
    }
    if (path === '/auth/demo' && method === 'POST') {
      if (!cfg.demoMode) return json({ error: 'Forbidden' }, 403);
      const u = users.find((x) => x.id === body.userId && x.active !== false);
      if (!u) return json({ error: 'invalid' }, 404);
      const token = await startSession(store, u.id, 'speakup');
      await appendAudit(store, { userId: u.id, userName: u.name, action: 'auth.demo' });
      return json({ ok: true }, 200, { 'set-cookie': sessionCookie(token, request) });
    }
    if (path === '/auth/logout' && method === 'POST') {
      const token = readCookie(request, 'ch_session');
      if (token) await store.del('sessions', token);
      return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', request, 0) });
    }

    // ── Public reporting (no sign-in)
    if (path.startsWith('/public/')) {
      const r = await handleSpeakupPublic(ctx, path, method);
      if (r) return json(r.data, r.status || 200);
      return json({ error: 'not_found' }, 404);
    }

    // Everything below needs a signed-in compliance user.
    if (!me) return json({ error: 'unauthorized' }, 401);

    if (path.startsWith('/cases') || path.startsWith('/files/') || path === '/reports') {
      if (!can(me, 'cases') && !can(me, 'boardcases')) return json({ error: 'Forbidden' }, 403);
      const r = await handleCases(ctx, path, method);
      if (r) return json(r.data, r.status || 200);
      return json({ error: 'not_found' }, 404);
    }

    if (path === '/me/password' && method === 'PUT') {
      const u = users.find((x) => x.id === me.id);
      if (!(await verifyPassword(String(body.current || ''), u.passwordHash))) return json({ error: 'invalid' }, 400);
      if (String(body.password || '').length < 8) return json({ error: 'password_short' }, 400);
      await store.put('users', u.id, { ...u, passwordHash: await hashPassword(String(body.password)) });
      await appendAudit(store, { userId: me.id, userName: me.name, action: 'user.password' });
      return json({ ok: true });
    }

    // ── Admin (Uyum Sorumlusu)
    if (path.startsWith('/admin/')) {
      if (!can(me, 'admin')) return json({ error: 'Forbidden' }, 403);
      if (path === '/admin/users' && method === 'GET') return json({ users: users.map(publicUser) });
      if (path === '/admin/users' && method === 'POST') {
        const email = String(body.email || '').trim().toLowerCase();
        const name = String(body.name || '').trim().slice(0, 120);
        if (!name || !/^[^@\s]+@[^@\s]+$/.test(email) || !ROLES.includes(body.role)) return json({ error: 'missing' }, 400);
        if (users.some((u) => (u.email || '').toLowerCase() === email)) return json({ error: 'email_taken' }, 400);
        if (String(body.password || '').length < 8) return json({ error: 'password_short' }, 400);
        const id = 'u' + Date.now().toString(36);
        await store.put('users', id, { id, name, email, role: body.role, title: String(body.title || '').slice(0, 120), active: true, passwordHash: await hashPassword(String(body.password)) });
        await appendAudit(store, { userId: me.id, userName: me.name, action: 'user.add', detail: `${name} · ${body.role}` });
        return json({ ok: true, id });
      }
      const m = path.match(/^\/admin\/users\/([\w-]+)$/);
      if (m && method === 'PUT') {
        const u = users.find((x) => x.id === m[1]);
        if (!u) return json({ error: 'not_found' }, 404);
        // The protected-channel recipient's account is out of the compliance team's reach (cz-update-2/3).
        if (can(u, 'boardcases')) return json({ error: 'board_locked' }, 403);
        const upd = { ...u };
        if (typeof body.active === 'boolean') {
          // At least one active Uyum Sorumlusu must stay.
          if (!body.active && u.role === 'cco' && users.filter((x) => x.role === 'cco' && x.active !== false).length <= 1) return json({ error: 'last_cco' }, 400);
          upd.active = body.active;
        }
        if (body.role && ROLES.includes(body.role)) {
          if (u.role === 'cco' && body.role !== 'cco' && users.filter((x) => x.role === 'cco' && x.active !== false).length <= 1) return json({ error: 'last_cco' }, 400);
          upd.role = body.role;
        }
        if (body.password) {
          if (String(body.password).length < 8) return json({ error: 'password_short' }, 400);
          upd.passwordHash = await hashPassword(String(body.password));
        }
        await store.put('users', u.id, upd);
        await appendAudit(store, { userId: me.id, userName: me.name, action: 'user.update', detail: `${u.name}${body.role ? ' · ' + body.role : ''}${typeof body.active === 'boolean' ? ' · ' + (body.active ? 'aktif' : 'pasif') : ''}${body.password ? ' · şifre' : ''}` });
        return json({ ok: true });
      }
      if (path === '/admin/audit' && method === 'GET') {
        const list = (await store.list('audit')).filter((r) => r.seq).sort((a, b) => b.seq - a.seq).slice(0, 500);
        return json({ audit: list, chain: await verifyChain(store) });
      }
      if (path === '/admin/reset-demo' && method === 'POST') {
        if (!cfg.demoMode) return json({ error: 'Forbidden' }, 403);
        await resetDemo(store, cfg);
        return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', request, 0) });
      }
    }

    return json({ error: 'not_found' }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: String(e?.message || e) }, 500);
  }
}
