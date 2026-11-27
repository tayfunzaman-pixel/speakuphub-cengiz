// CENGİZ SpeakUpHub shell: the public reporting page (home), staff sign-in, and the signed-in case desk.
import { state, store, t, api, esc, icon, initials, toast, fail, closePanel, L } from './core.js';
import { LOGO_SVG } from './logo.js';
import { can } from './roles.js';

document.documentElement.dataset.hub = 'speakup'; // plum accent everywhere
const applyTheme = () => (document.documentElement.dataset.theme = state.theme);
const root = () => document.getElementById('root');
const STAFF = ['cases', 'case', 'intake', 'reports', 'users', 'audit', 'password'];

const logo = () => `<a class="logo brand-logo" href="#/" title="SpeakUpHub"><span class="logo-svg">${LOGO_SVG}</span></a>`;
const brand = () => `<span class="brand-w" lang="en"><span class="acc" data-hub="speakup">SpeakUp</span>Hub</span>`;
const langSeg = () => `<div class="seg" title="${t('top.lang')}"><button data-lang="tr" class="${state.lang === 'tr' ? 'on' : ''}">TR</button><button data-lang="en" class="${state.lang === 'en' ? 'on' : ''}">EN</button></div>`;
const themeBtn = () => `<button class="btn icon" data-theme-toggle title="${t('top.theme')}">${icon(state.theme === 'dark' ? 'sun' : 'moon')}</button>`;
const foot = () => `<p class="foot">${esc(state.boot.clientName)} · ${brand()} · ${state.boot.config.demoMode ? `<span class="demo-tag">${t('app.demo')}</span> ` : ''}Compliance House</p>`;

function bindChrome(scope, rerender) {
  scope.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => {
    state.lang = b.dataset.lang; store.set('ch2.lang', state.lang); document.documentElement.lang = state.lang; rerender();
  }));
  scope.querySelectorAll('[data-theme-toggle]').forEach((b) => (b.onclick = () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark'; store.set('ch2.theme', state.theme); applyTheme();
    b.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon');
  }));
}

const parseHash = () => {
  const h = location.hash.replace(/^#\/?/, '');
  const [key, qs] = h.split('?');
  return { key: key || '', params: new URLSearchParams(qs || '') };
};

async function route() {
  closePanel();
  const { key, params } = parseHash();
  if (key === 'login') return state.me ? (location.hash = '#/cases') : renderSignIn();
  if (STAFF.includes(key)) {
    if (!state.me) { location.hash = '#/login'; return; }
    return renderStaff(key, params);
  }
  return renderPublic();
}

// ── Public reporting page (home). No sign-in, no AI.
async function renderPublic() {
  root().innerHTML = `<div class="login"><div class="panel" style="width:min(900px,100%)">
    <div class="row mb"><div class="spacer"></div>${langSeg()}${themeBtn()}</div>
    <div class="landing-head" style="text-align:center;margin-bottom:14px">
      <h1 class="client-logo" role="img" aria-label="${esc(state.boot.config.landingTitle)}"><img src="/img/cengiz-logo.png" alt="${esc(state.boot.config.landingTitle)}"><span class="client-logo-dark" aria-hidden="true"></span></h1>
      <div class="kicker" style="margin-top:4px">${brand()}</div></div>
    <div id="view"></div>
    <p class="foot"><a href="#/login">${icon('lock', 's')} ${t('su.staff')}</a> · ${esc(state.boot.clientName)} · ${brand()} · Compliance House</p>
  </div></div>`;
  bindChrome(root(), renderPublic);
  const mod = await import('./views/report.js');
  mod.render(document.getElementById('view'));
}

// ── Staff sign-in
function renderSignIn() {
  const demo = state.boot.config.demoMode && state.boot.demoUsers.length;
  root().innerHTML = `<div class="login"><div class="panel" style="width:min(${demo ? 960 : 520}px,100%)">
    <div class="row mb">${logo()}<div class="spacer"></div>${langSeg()}${themeBtn()}</div>
    <div class="grid ${demo ? 'g2' : ''}" style="align-items:start">
      <div class="card">
        <a class="small muted" href="#/">${t('login.toReport')}</a>
        <span class="kicker mt" style="display:block">${t('login.kicker')}</span>
        <h1 class="page-title"><span class="l1">${t('login.l1')}</span><span class="l2">${t('login.l2')}</span></h1>
        <p class="small muted">${t('login.sub2')}</p>
        <form class="stack mt" data-login>
          <label class="field"><span>${t('login.email')}</span><input type="email" name="email" autocomplete="username" required></label>
          <label class="field"><span>${t('login.password')}</span><input type="password" name="password" autocomplete="current-password" required></label>
          <div class="row"><button class="btn primary" type="submit">${t('login.signIn')} ${icon('right', 's')}</button></div>
          <div class="small overdue" data-err></div>
        </form>
      </div>
      ${demo ? `<div class="card"><div class="nav-label">${t('login.demo')}</div><p class="tiny muted">${t('login.demoSub')}</p>
        <div class="user-grid mt-s">${state.boot.demoUsers.map((u) => `
          <div class="user-card" data-user="${u.id}"><div class="avatar">${initials(u.name)}</div>
            <div class="grow"><b class="small">${esc(u.name)}</b><div class="tiny muted">${t('role.' + u.role)}</div></div></div>`).join('')}</div></div>` : ''}
    </div>
    ${foot()}
  </div></div>`;
  bindChrome(root(), renderSignIn);
  const err = (e) => (root().querySelector('[data-err]').textContent = e.message);
  root().querySelectorAll('[data-user]').forEach((el) => (el.onclick = async () => {
    try { await api('/auth/demo', { method: 'POST', body: { userId: el.dataset.user } }); await afterSignIn(); } catch (e) { err(e); }
  }));
  root().querySelector('[data-login]').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try { await api('/auth/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } }); await afterSignIn(); } catch (x) { err(x); }
  };
}

async function afterSignIn() {
  state.boot = await api('/bootstrap');
  state.me = state.boot.me;
  if (location.hash === '#/cases') route(); else location.hash = '#/cases';
}

async function signOut() {
  try { await api('/auth/logout', { method: 'POST' }); } catch {}
  state.me = null;
  state.boot = await api('/bootstrap');
  location.hash = '#/login';
}

// ── Signed-in shell
const NAV = [
  { key: 'cases', icon: 'inbox', label: 'nav.cases' },
  { key: 'reports', icon: 'chart', label: 'nav.reports' },
  { key: 'users', icon: 'users', label: 'nav.users', perm: 'admin' },
  { key: 'audit', icon: 'shield', label: 'nav.audit', perm: 'admin' },
  { key: 'password', icon: 'lock', label: 'nav.password' },
];

async function renderStaff(key, params) {
  const nav = NAV.filter((n) => !n.perm || can(state.me, n.perm));
  if (!nav.some((n) => n.key === key) && !['case', 'intake'].includes(key)) { location.hash = '#/cases'; return; }
  const active = ['case', 'intake'].includes(key) ? 'cases' : key;
  root().innerHTML = `
  <div class="app">
    <aside class="side">
      ${logo()}
      <nav class="side-nav">
        <div class="side-brand" lang="en"><span class="acc" data-hub="speakup">SpeakUp</span>Hub</div>
        <div class="side-sep"></div>
        ${nav.map((n) => `<a class="side-top${n.key === active ? ' active' : ''}" href="#/${n.key}">${icon(n.icon, 's')}<span>${t(n.label)}</span></a>`).join('')}
        <div class="side-sep"></div>
        <a class="side-top" href="#/" target="_blank" rel="noopener">${icon('send', 's')}<span>${t('nav.publicPage')}</span></a>
      </nav>
      <div class="side-foot">${state.boot.config.demoMode ? `<span class="demo-tag">${t('app.demo')}</span> ` : ''}${esc(state.boot.clientName)}<br>Compliance House</div>
    </aside>
    <main class="main">
      <div class="topbar">
        <div class="crumb grow"></div>
        ${langSeg()}${themeBtn()}
        <div class="user-chip" data-me>
          <div class="avatar">${initials(state.me.name)}</div>
          <div class="small" style="line-height:1.2"><b>${esc(state.me.name)}</b><div class="tiny muted">${t('role.' + state.me.role)}</div></div>
          ${icon('logout', 's')}
        </div>
      </div>
      <div id="view"></div>
      <p class="foot">${esc(state.boot.clientName)} · ${brand()} · ${state.boot.config.demoMode ? t('common.demoData') + ' · ' : ''}Compliance House</p>
    </main>
  </div>`;
  bindChrome(root().querySelector('.topbar'), () => renderStaff(key, params));
  root().querySelector('[data-me]').onclick = signOut;
  root().querySelector('[data-me]').title = t('login.signOut');
  const view = document.getElementById('view');
  view.innerHTML = `<p class="muted">${t('common.loading')}</p>`;
  try {
    const mod = await import(`./views/${key}.js`);
    await mod.render(view, params);
  } catch (e) { fail(e); }
}

// ── Start
window.addEventListener('ch-signed-out', () => { state.me = null; toast(t('err.unauthorized'), true); location.hash = '#/login'; });
window.addEventListener('hashchange', route);
(async () => {
  try { state.boot = await api('/bootstrap'); } catch (e) { root().innerHTML = `<p style="padding:40px">${esc(e.message)}</p>`; return; }
  state.me = state.boot.me;
  state.lang ||= state.boot.config.defaultLanguage || 'tr';
  state.theme ||= state.boot.config.defaultTheme || 'light';
  document.documentElement.lang = state.lang;
  applyTheme();
  route();
})();
export { L };
