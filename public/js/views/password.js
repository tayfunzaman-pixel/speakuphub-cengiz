// Change my password.
import { t, api, toast, fail } from '../core.js';

export async function render(el) {
  el.innerHTML = `
    <div class="page-head"><h1 class="page-title"><span class="l1">${t('pw.title')}</span></h1></div>
    <div class="card" style="max-width:480px"><form class="stack" data-pw>
      <label class="field"><span>${t('pw.current')}</span><input type="password" name="current" required autocomplete="current-password"></label>
      <label class="field"><span>${t('pw.new')}</span><input type="password" name="password" minlength="8" required autocomplete="new-password"></label>
      <div class="row"><button class="btn primary" type="submit">${t('common.save')}</button></div>
    </form></div>`;
  el.querySelector('[data-pw]').onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/me/password', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); toast(t('pw.done')); e.target.reset(); } catch (x) { fail(x); }
  };
}
