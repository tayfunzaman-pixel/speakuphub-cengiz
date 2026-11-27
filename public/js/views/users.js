// Users of the holding compliance team (Uyum Sorumlusu only).
import { state, t, api, esc, icon, toast, fail, twoStep } from '../core.js';
import { ROLES, can } from '../roles.js';

export async function render(el) {
  const { users } = await api('/admin/users');
  el.innerHTML = `
    <div class="page-head"><h1 class="page-title"><span class="l1">${t('us.title')}</span></h1><p class="page-desc">${t('us.sub')}</p><div class="well tiny mt-s">${icon('lock', 's')} ${t('us.boardNote')}</div></div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>${t('us.name')}</th><th>${t('us.email')}</th><th>${t('us.role')}</th><th>${t('common.status')}</th><th></th></tr></thead><tbody>
      ${users.map((u) => `<tr data-u="${u.id}"><td><b class="small">${esc(u.name)}</b><div class="tiny muted">${esc(u.title)}</div></td><td class="small">${esc(u.email)}</td>
        <td>${can(u, 'boardcases') ? `<span class="small">${t('role.' + u.role)}</span>` : `<select data-role>${ROLES.map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${t('role.' + r)}</option>`).join('')}</select>`}</td>
        <td><span class="chip ${u.active ? 'ok' : 'gray'}">${t(u.active ? 'us.active' : 'us.inactive')}</span></td>
        <td class="row" style="justify-content:flex-end">${can(u, 'boardcases') ? `<span class="tiny faint">${icon('lock', 's')}</span>` : `<button class="btn sm accent" data-pw>${t('us.resetPw')}</button>${u.id === state.me.id ? '' : `<button class="btn sm accent" data-act>${t(u.active ? 'us.deactivate' : 'us.activate')}</button>`}`}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="card mt"><h3>${t('us.add')}</h3>
      <form class="grid g2 mt-s" data-add>
        <label class="field"><span>${t('us.name')} *</span><input name="name" required></label>
        <label class="field"><span>${t('us.email')} *</span><input name="email" type="email" required></label>
        <label class="field"><span>${t('us.title2')}</span><input name="title"></label>
        <label class="field"><span>${t('us.role')} *</span><select name="role">${ROLES.map((r) => `<option value="${r}" ${r === 'co' ? 'selected' : ''}>${t('role.' + r)}</option>`).join('')}</select></label>
        <label class="field"><span>${t('us.password')} *</span><input name="password" type="password" minlength="8" required autocomplete="new-password"></label>
        <div class="row" style="align-items:flex-end"><button class="btn primary" type="submit">${icon('plus', 's')}${t('us.add')}</button></div>
      </form></div>`;
  const reload = () => render(el);
  const put = async (id, body) => { try { await api('/admin/users/' + id, { method: 'PUT', body }); toast(t('common.saved')); } catch (e) { fail(e); } reload(); };
  el.querySelectorAll('tr[data-u]').forEach((tr) => {
    const id = tr.dataset.u, u = users.find((x) => x.id === id);
    if (can(u, 'boardcases')) return; // the protected-channel recipient's account is locked here
    tr.querySelector('[data-role]').onchange = (e) => put(id, { role: e.target.value });
    const act = tr.querySelector('[data-act]');
    if (act) twoStep(act, t(u.active ? 'us.deactivate' : 'us.activate'), () => put(id, { active: !u.active }));
    tr.querySelector('[data-pw]').onclick = (e) => {
      const td = e.target.closest('td');
      td.innerHTML = `<input type="password" data-newpw placeholder="${esc(t('us.newPw'))}" minlength="8" autocomplete="new-password" style="max-width:220px"><button class="btn sm primary" data-savepw>${t('common.save')}</button>`;
      td.querySelector('[data-savepw]').onclick = () => put(id, { password: td.querySelector('[data-newpw]').value });
    };
  });
  el.querySelector('[data-add]').onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/admin/users', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); toast(t('common.saved')); reload(); } catch (x) { fail(x); }
  };
}
