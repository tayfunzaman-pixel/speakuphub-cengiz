// Shared state and helpers for all views (taken from ComplyHub II, trimmed).
import { DICT } from './i18n.js';
import { can } from './roles.js';

const ls = {
  get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} },
};

export const state = {
  boot: null,
  me: null,
  lang: ls.get('ch2.lang', null),
  theme: ls.get('ch2.theme', null),
};
export const store = ls;

// ── i18n
export function t(key, vars = {}) {
  const s = DICT[state.lang]?.[key] ?? DICT.tr[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
export const L = (o) => (o && typeof o === 'object' ? o[state.lang] || o.tr || o.en || '' : o ?? '');

// ── API
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'content-type': 'application/json', 'x-lang': state.lang },
    credentials: 'same-origin',
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/auth/') && !path.startsWith('/public/')) window.dispatchEvent(new Event('ch-signed-out'));
  if (!res.ok) {
    const e = new Error(ERR[data.error] ? t(ERR[data.error]) : data.error || res.statusText);
    e.status = res.status;
    e.code = data.error;
    e.left = data.left;
    throw e;
  }
  return data;
}

// ── formatting
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(state.lang === 'en' ? 'en-US' : 'tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(state.lang === 'en' ? 'en-US' : 'tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
export const today = () => new Date().toISOString().slice(0, 10);
export const initials = (n = '') => n.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();
export const userById = (id) => state.boot?.team.find((u) => u.id === id);
export const userName = (id) => userById(id)?.name || t('common.unassigned');
export const canDo = (perm) => can(state.me, perm);
// cz-update-5: group companies by sector (client.config.js sectors), in config order; companies without a known sector go last.
export const companyGroups = () => {
  const cs = state.boot?.companies || [], secs = state.boot?.sectors || [];
  const groups = secs.map((id) => ({ id, items: cs.filter((c) => c.sector === id) })).filter((g) => g.items.length);
  const rest = cs.filter((c) => !secs.includes(c.sector));
  return rest.length ? [...groups, { id: 'other', items: rest }] : groups;
};
// <option>s grouped by sector for staff-side selects, plus "not sure / more than one".
export const companyOptions = (sel) => companyGroups().map((g) => `<optgroup label="${esc(t('su.sec.' + g.id))}">${g.items.map((c) => `<option value="${c.id}" ${sel === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('')
  + `<option value="unsure" ${sel === 'unsure' ? 'selected' : ''}>${t('su.co.unsure')}</option>`;
export const companyName = (id) => (id === 'unsure' ? t('su.co.unsure') : state.boot?.companies.find((c) => c.id === id)?.name || id || '—');
// First name for greetings, skipping titles such as "Av." or "Prof. Dr.".
export const firstName = (n) => { const w = String(n || '').split(/\s+/).filter(Boolean); return w.find((x) => !x.endsWith('.')) || w[0] || ''; };
const ERR = { Forbidden: 'err.forbidden', invalid: 'err.invalid', locked: 'err.locked', password_short: 'err.password_short', missing: 'err.missing', unauthorized: 'err.unauthorized', read_first: 'cs.e.read_first', urgency_floor: 'cs.e.urgency_floor', classify_first: 'cs.e.classify_first', reason_short: 'cs.e.reason_short', email_taken: 'us.e.email_taken', last_cco: 'us.e.last_cco', board_locked: 'us.e.board_locked', channel: 'in.e.channel', description: 'in.e.description', name: 'in.e.name', appeal_same: 'cs.e.appeal_same', appeal_short: 'su.e.appeal_short', appeal_window: 'su.e.appeal_window', appeal_used: 'su.e.appeal_used' };
// Light markdown for AI text: **bold**, _italic_, lists, paragraphs.
export function md(text = '') {
  const lines = esc(text).split('\n');
  let html = '', list = null, table = null;
  const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)_(.+?)_(?=\s|$|[.,;:])/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const cells = (l) => l.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  const flushTable = () => {
    if (!table) return;
    const [head, ...body] = table;
    html += `<div class="md-table"><table class="t"><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    table = null;
  };
  const close = () => { if (list) { html += `</${list}>`; list = null; } flushTable(); };
  for (const raw of lines) {
    const l = raw.trim();
    let m;
    if (/^\|.*\|$/.test(l)) {
      if (list) { html += `</${list}>`; list = null; }
      if (/^\|[\s:|-]+\|$/.test(l)) continue; // separator row
      (table ||= []).push(cells(l));
      continue;
    }
    flushTable();
    if ((m = l.match(/^[-•*]\s+(.*)/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(m[1])}</li>`; }
    else if ((m = l.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += `<li>${inline(m[1])}</li>`; }
    else if (!l) { close(); }
    else if ((m = l.match(/^#{1,4}\s+(.*)/))) { close(); html += `<p><b>${inline(m[1])}</b></p>`; }
    else { close(); html += `<p>${inline(l)}</p>`; }
  }
  close();
  return html;
}

// ── UI primitives
export function toast(msg, err = false) {
  let box = document.querySelector('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = 'toast' + (err ? ' err' : '');
  el.innerHTML = `${icon(err ? 'alert' : 'check')}<span>${esc(msg)}</span>`;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}
export const fail = (e) => toast(e?.message || t('common.error'), true);

export function openPanel(html, { kind = 'modal', wide = false, onMount } = {}) {
  closePanel();
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  const box = document.createElement('div');
  box.className = kind + (wide ? ' wide' : '');
  box.innerHTML = html;
  scrim.onclick = closePanel;
  document.body.append(scrim, box);
  box.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closePanel));
  document.addEventListener('keydown', escClose);
  onMount?.(box);
  return box;
}
function escClose(e) { if (e.key === 'Escape') closePanel(); }
export function closePanel() {
  document.querySelectorAll('.scrim, .modal, .drawer').forEach((n) => n.remove());
  document.removeEventListener('keydown', escClose);
}

export function empty(iconName, title, sub = '', action = '') {
  return `<div class="empty"><div class="big">${icon(iconName, 'l')}</div><h3>${esc(title)}</h3><p class="muted">${esc(sub)}</p>${action}</div>`;
}

// ── Icons (simple stroke icons)
const P = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  tasks: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="m8 12 2.5 2.5L16 9"/><path d="M8 2v4M16 2v4"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68 1.65 1.65 0 0 0 10 3.17V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  landmark: '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l9 5H3z"/>',
  bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
  factory: '<path d="M2 20V8l6 4V8l6 4V4h8v16z"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  right: '<path d="m9 18 6-6-6-6"/>', left: '<path d="m15 18-6-6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  print: '<path d="M6 9V2h12v7"/><rect x="6" y="14" width="12" height="8"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  scale: '<path d="M12 3v18M5 21h14M3 8l4-5 4 5a4 4 0 0 1-8 0zM13 8l4-5 4 5a4 4 0 0 1-8 0z"/>',
  gavel: '<path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10"/><path d="m16 16 6-6M8 8l6-6M9 7l8 8M21 11l-8-8"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2z"/>',
  gauge: '<path d="M3.5 18a9.5 9.5 0 1 1 17 0"/><path d="m12 14 4.5-4.5"/><circle cx="12" cy="14" r="1.4"/>', // ch-update-145
};
export function icon(name, size = '') {
  return `<svg class="i ${size}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || P.grid}</svg>`;
}

// Two-step confirmation inside the page. Browser confirm() dialogs are silently refused by some
// embedded browsers, which made buttons look dead; the first click arms the button, the second acts.
export function twoStep(btn, question, action) {
  if (!btn) return;
  const label = btn.innerHTML;
  let timer = null;
  btn.addEventListener('click', async (e) => {
    if (!btn.dataset.armed) {
      btn.dataset.armed = '1';
      btn.innerHTML = esc(question) + ' · ' + esc(t('common.clickAgain'));
      timer = setTimeout(() => { delete btn.dataset.armed; btn.innerHTML = label; }, 6000);
      return;
    }
    clearTimeout(timer); delete btn.dataset.armed; btn.innerHTML = label;
    await action(e);
  });
}

// ch-update-136 (Tayfun 21.11.2026 14:30): every score tile (.card.stat) is clickable and takes you to its section.
// data-go="#/page" opens a page, data-tab="x" opens a tab of the view, data-scroll="selector" scrolls to a part;
// without any of them the tile scrolls to the section right below the tiles. Tiles with their own handler
// (data-kpi, data-stat) are left alone.
export function flashTo(target) {
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  target.classList.add('flash'); setTimeout(() => target.classList.remove('flash'), 1400);
}
if (typeof document !== 'undefined' && !window.__chStatGo) {
  window.__chStatGo = true;
  document.addEventListener('click', (e) => {
    const c = e.target.closest('.card.stat');
    if (!c || 'kpi' in c.dataset || 'stat' in c.dataset || e.target.closest('a, button, input, select, textarea')) return;
    const view = c.closest('.view-box') || document;
    if (c.dataset.go) { location.hash = c.dataset.go; return; }
    if (c.dataset.tab) {
      view.querySelector(`[data-tab="${c.dataset.tab}"]`)?.click();
      setTimeout(() => flashTo(view.querySelector(c.dataset.scroll || '[data-body]') || view.querySelector('.tabs, .seg')), 60);
      return;
    }
    let target = c.dataset.scroll ? view.querySelector(c.dataset.scroll) : null;
    if (!target) { let n = c.parentElement?.nextElementSibling; while (n && (n.offsetHeight === 0 || n.classList.contains('well'))) n = n.nextElementSibling; target = n; }
    flashTo(target);
  });
}
