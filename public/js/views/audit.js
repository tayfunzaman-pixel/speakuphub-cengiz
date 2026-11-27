// Audit trail with hash-chain check (Uyum Sorumlusu only). Demo reset in demo mode.
import { state, t, api, esc, icon, fmtDateTime, fail, twoStep } from '../core.js';

export async function render(el) {
  const { audit, chain } = await api('/admin/audit');
  el.innerHTML = `
    <div class="page-head"><h1 class="page-title"><span class="l1">${t('au.title')}</span></h1><p class="page-desc">${t('au.sub')}</p></div>
    <div class="row mb"><span class="chip ${chain.ok ? 'ok' : 'crit'}">${icon(chain.ok ? 'check' : 'alert', 's')} ${chain.ok ? t('au.ok', { n: chain.count }) : t('au.broken', { n: chain.brokenAt })}</span>
      <div class="spacer"></div>${state.boot.config.demoMode ? `<button class="btn sm accent" data-reset>${icon('refresh', 's')}${t('au.reset')}</button>` : ''}</div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>#</th><th>${t('au.when')}</th><th>${t('au.who')}</th><th>${t('au.what')}</th><th>${t('au.detail')}</th></tr></thead><tbody>
      ${audit.map((r) => `<tr><td class="tiny faint">${r.seq}</td><td class="tiny">${fmtDateTime(r.at)}</td><td class="small">${esc(r.userName || '—')}</td><td class="small mono">${esc(r.action)}</td><td class="tiny">${esc(r.detail)}</td></tr>`).join('')}
    </tbody></table></div>`;
  twoStep(el.querySelector('[data-reset]'), t('au.resetQ'), async () => {
    try { await api('/admin/reset-demo', { method: 'POST' }); location.hash = '#/login'; location.reload(); } catch (e) { fail(e); }
  });
}
