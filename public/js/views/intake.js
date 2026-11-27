// Record a report that reached the company through another channel (phone, in person, e-mail, letter, report box,
// a manager or HR). Same routing rules as the public page; the reporter can get a tracking key (cz-update-4).
import { state, t, api, esc, icon, toast, fail, companyOptions } from '../core.js';

const CHANNELS = ['phone', 'inperson', 'email', 'letter', 'box', 'manager', 'hr', 'other'];
const RELATIONS = ['employee', 'contractor', 'supplier', 'community', 'other'];
const SUP_ROLES = ['direct', 'senior', 'clevel', 'hr', 'board', 'external'];

export async function render(el) {
  const today = new Date().toISOString().slice(0, 10);
  const opts = (list, prefix, empty = true) => `${empty ? '<option value="">—</option>' : ''}${list.map((v) => `<option value="${v}">${t(prefix + v)}</option>`).join('')}`;
  el.innerHTML = `
    <div class="row mb"><a class="small muted" href="#/cases">${t('cs.back')}</a></div>
    <div class="page-head"><span class="kicker" lang="en"><span class="acc" data-hub="speakup">SpeakUp</span>Hub</span>
      <h1 class="page-title"><span class="l1">${t('in.title')}</span></h1><p class="page-desc">${t('in.sub')}</p></div>
    <form class="card" data-form style="max-width:860px">
      <div class="grid g2">
        <label class="field"><span>${t('in.channel')} *</span><select name="channel" required>${opts(CHANNELS, 'ch.')}</select></label>
        <label class="field"><span>${t('in.receivedOn')}</span><input type="date" name="receivedOn" value="${today}" max="${today}"></label>
        <label class="field"><span>${t('cs.company')}</span><select name="company">${companyOptions('unsure')}</select></label>
        <label class="field"><span>${t('cs.f.relation')}</span><select name="relation">${opts(RELATIONS, 'su.rel.')}</select></label>
        <label class="field"><span>${t('in.privacy')}</span><select name="privacy">${['anonymous', 'confidential', 'named'].map((p) => `<option value="${p}">${t('priv.' + p)}</option>`).join('')}</select></label>
        <div></div>
        <label class="field" data-who hidden><span>${t('in.name')} *</span><input name="name" autocomplete="off"></label>
        <label class="field" data-who hidden><span>${t('in.contact')}</span><input name="contact" autocomplete="off"></label>
        <label class="field"><span>${t('su.f.location')}</span><input name="location"></label>
        <label class="field"><span>${t('su.f.date')}</span><input type="date" name="incidentDate" max="${today}"></label>
        <label class="field"><span>${t('su.f.involved')}</span><input name="involved" maxlength="1000"></label>
        <div></div>
        <label class="field"><span>${t('in.supRole')}</span><select name="supervisorRole">${opts(SUP_ROLES, 'su.role.')}</select></label>
        <label class="field"><span>${t('in.aboutFunction')}</span><select name="aboutFunction">${opts(['no', 'yes', 'unsure'], 'su.yn.', false)}</select></label>
      </div>
      <label class="field mt"><span>${t('in.desc')} *</span><textarea name="description" rows="7" required></textarea><span class="tiny faint">${t('in.descHelp')}</span></label>
      <div class="row mt"><div class="spacer"></div><button class="btn primary" type="submit">${icon('check', 's')}${t('in.save')}</button></div>
    </form>
    <div data-result></div>`;

  const form = el.querySelector('[data-form]');
  form.privacy.onchange = () => el.querySelectorAll('[data-who]').forEach((x) => (x.hidden = form.privacy.value === 'anonymous'));
  form.onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(form).entries());
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const r = await api('/cases/intake', { method: 'POST', body });
      const note = !r.id ? t(r.route === 'protected' ? 'in.routeProtected' : 'in.routeHidden') : r.route === 'sealed' ? t('in.routeSealed') : '';
      form.remove();
      el.querySelector('[data-result]').innerHTML = `<div class="card" style="max-width:860px">
        <h3>${icon('check', 's')} ${t('in.done')}${r.id ? ` · ${esc(r.id)}` : ''}</h3>
        ${note ? `<div class="well small mt-s">${icon('lock', 's')} ${esc(note)}</div>` : ''}
        <p class="small mt">${t('in.keyNote')}</p>
        <div class="well mt-s" style="text-align:center"><b class="mono" style="font-size:20px;letter-spacing:.06em;color:var(--accent);word-break:break-all">${esc(r.key)}</b></div>
        <div class="row mt"><a class="btn" href="#/intake" data-again>${t('in.another')}</a><div class="spacer"></div>${r.id ? `<a class="btn primary" href="#/case?id=${encodeURIComponent(r.id)}">${t('in.open')}</a>` : ''}</div></div>`;
      el.querySelector('[data-again]').onclick = (ev) => { ev.preventDefault(); render(el); };
      toast(t('in.done'));
    } catch (err) { btn.disabled = false; fail(err); }
  };
}
