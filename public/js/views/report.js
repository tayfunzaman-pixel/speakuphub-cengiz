// SpeakUpHub public page (no sign-in), adapted from ComplyHub II for Cengiz Holding.
// Report a concern · report retaliation · follow up with your key. The reporter names the group company.
// No AI on this side: the reporter's trust in anonymity comes first. Guidance is a plain
// "before you report" notice. Images are re-encoded here, before upload, to remove metadata.
import { state, t, api, esc, icon, fail, toast, companyName, companyGroups } from '../core.js';

const S = { view: 'home', step: 0, data: {}, files: [], key: '', caseView: null, info: {} };
const STAGE = (k) => t(k === 'acknowledged' ? 'su.st.acknowledged' : 'sc.st.' + k);
const TIMES = ['early', 'morning', 'afternoon', 'evening', 'offhours', 'unsure'];
const ROLES = ['direct', 'senior', 'clevel', 'hr', 'board', 'external'];
const INVOLVE = ['instructed', 'subject', 'witnessed', 'ignored', 'silenced', 'other'];
const ADVERSE = ['dismissal', 'demotion', 'pay', 'shifts', 'threats', 'exclusion', 'reputation', 'other'];

// cz-update-2: reports about the compliance function go to the Board-designated recipient (protected channel).
const aboutBlock = (d) => `<label class="field mt"><span>${t('su.f.aboutFunction')}</span>${radios('aboutFunction', ['yes', 'no', 'unsure'], d.aboutFunction, 'su.yn.')}<span class="tiny faint">${t('su.f.aboutFunctionHelp')}</span></label>
      ${d.aboutFunction === 'yes' ? `<div class="well tiny">${icon('lock', 's')} ${t('su.protNote')}</div>` : ''}`;
// cz-update-5: company as buttons grouped by sector, vertical separator between sectors (stacked with a line on phones). cz-update-6: no "not sure" button; one company per row, equal size.
const coChip = (id, name, val) => `<label class="chip ${val === id ? 'ok' : 'gray'}" style="cursor:pointer;padding:8px 12px;"><input type="radio" name="company" value="${id}" ${val === id ? 'checked' : ''} hidden>${esc(name)}</label>`;
const companyPicker = (val) => { const gs = companyGroups(); return `<div class="co-groups" style="--co-n:${gs.length}">${gs.map((g) => `<div class="co-group"><div class="co-sec">${esc(t('su.sec.' + g.id))}</div><div class="co-chips">${g.items.map((c) => coChip(c.id, c.name, val)).join('')}</div></div>`).join('')}</div>`; };
const radios = (name, opts, val, prefix) => `<div class="row" style="flex-wrap:wrap;gap:8px">${opts.map((o) => `<label class="chip ${val === o ? 'ok' : 'gray'}" style="cursor:pointer;padding:8px 12px"><input type="radio" name="${name}" value="${o}" ${val === o ? 'checked' : ''} hidden>${t(prefix + o)}</label>`).join('')}</div>`;

// Strip metadata from photos by drawing them on a canvas and exporting a new file.
async function cleanImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = 2400, k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.88).split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}
async function uploadFiles(key, files, message, btn) {
  const failed = [];
  for (let i = 0; i < files.length; i++) {
    if (btn) btn.textContent = t('su.uploading', { i: i + 1, n: files.length });
    try { await api('/public/speakup/file', { method: 'POST', body: { key, message, file: files[i] } }); } catch { failed.push(files[i].name); }
  }
  if (failed.length) toast(t('su.uploadFail', { n: failed.join(', ') }), true);
  return failed;
}
async function readFiles(input) {
  const out = [];
  for (const f of [...input.files]) {
    if (f.size > 10 * 1024 * 1024) { toast(t('su.tooBig', { n: f.name }), true); continue; }
    const cleaned = await cleanImage(f);
    const data = cleaned || await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(f); });
    out.push({ name: cleaned ? f.name.replace(/\.\w+$/, '') + '.jpg' : f.name, type: cleaned ? 'image/jpeg' : f.type, data, cleaned: Boolean(cleaned) });
  }
  return out;
}

export async function render(el) {
  const shell = (inner) => `<div class="card" style="max-width:860px;margin:0 auto">
      <span class="kicker">${t('su.kicker')}</span>${inner}
      <p class="tiny faint mt">${t('su.legal')}</p></div>`;
  const go = (view, extra = {}) => { Object.assign(S, { view, ...extra }); draw(); window.scrollTo(0, 0); };

  function draw() {
    if (S.view === 'home') return home();
    if (S.view === 'report' || S.view === 'retaliation') return form();
    if (S.view === 'done') return done();
    if (S.view === 'follow') return follow();
    if (S.view === 'case') return caseView();
  }

  // ── Home
  function home() {
    el.innerHTML = shell(`
      <h1 class="page-title"><span class="l1">${t('su.l1')}</span><span class="l2">${t('su.l2')}</span></h1>
      <p class="page-desc">${t('su.sub')}</p>
      <div class="grid g3 mt">
        <div class="user-card" data-go="report" style="display:block;cursor:pointer"><h3>${icon('send', 's')} ${t('su.h.report')}</h3><p class="small muted mt-s">${t('su.h.reportSub')}</p></div>
        <div class="user-card" data-go="retaliation" style="display:block;cursor:pointer"><h3>${icon('shield', 's')} ${t('su.h.retal')}</h3><p class="small muted mt-s">${t('su.h.retalSub')}</p></div>
        <div class="user-card" data-go="follow" style="display:block;cursor:pointer"><h3>${icon('search', 's')} ${t('su.h.follow')}</h3><p class="small muted mt-s">${t('su.h.followSub')}</p></div>
      </div>
      <div class="well small mt">${icon('alert', 's')} ${t('su.emergency')}</div>`);
    el.querySelectorAll('[data-go]').forEach((c) => (c.onclick = () => {
      const v = c.dataset.go;
      if (v === 'follow') return go('follow');
      notice(() => go(v, { step: 0, data: { privacy: 'anonymous' }, files: [] }));
    }));
  }

  // ── "Before you report" notice (and the optional video)
  function notice(next) {
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:1000;padding:20px';
    box.innerHTML = `<div class="card" style="max-width:640px;max-height:90vh;overflow:auto">
      <h2>${t('su.n.title')}</h2>
      <ul class="small mt" style="padding-left:18px;line-height:1.6">${[1, 2, 3, 4, 5, 6, 7].map((i) => `<li class="mt-s">${t('su.n.' + i)}</li>`).join('')}</ul>
      <label class="row small mt" style="gap:8px"><input type="checkbox" data-ok> ${t('su.n.read')}</label>
      <div class="row mt"><button class="btn" data-cancel>${t('common.cancel')}</button><div class="spacer"></div><button class="btn primary" data-go disabled>${t('su.n.continue')}</button></div></div>`;
    document.body.appendChild(box);
    const ok = box.querySelector('[data-ok]'), gob = box.querySelector('[data-go]');
    ok.onchange = () => (gob.disabled = !ok.checked);
    box.querySelector('[data-cancel]').onclick = () => box.remove();
    gob.onclick = () => { box.remove(); next(); };
  }

  // ── Report form (3 steps); retaliation uses the same shell with its own questions
  function form() {
    const retal = S.view === 'retaliation';
    const d = S.data;
    const steps = retal ? [t('su.s.verify'), t('su.s.privacy'), t('su.s.retal')] : [t('su.s.privacy'), t('su.s.details'), t('su.s.review')];
    const bar = `<div class="row mt" style="gap:6px">${steps.map((s, i) => `<span class="chip ${i === S.step ? 'ok' : i < S.step ? 'gray' : ''}">${i + 1}. ${esc(s)}</span>`).join('')}</div>`;
    let body = '';
    const privacyBlock = `
      ${retal ? '' : `<label class="field mt"><span>${t('su.f.relation')}</span>${radios('relation', ['employee', 'contractor', 'supplier', 'community', 'other'], d.relation, 'su.rel.')}</label>`}
      <div class="mt"><b class="small">${t('su.f.privacy')}</b>
        <div class="grid g3 mt-s">${['anonymous', 'confidential', 'named'].map((p) => `<label class="user-card" style="display:block;cursor:pointer;${d.privacy === p ? 'outline:2px solid var(--accent)' : ''}"><input type="radio" name="privacy" value="${p}" ${d.privacy === p ? 'checked' : ''} hidden><b>${t('su.p.' + p)}</b><p class="tiny muted mt-s">${t('su.p.' + p + 'Sub')}</p></label>`).join('')}</div></div>
      ${d.privacy === 'anonymous' ? `<div class="well tiny mt">${t('su.p.anonNote')}</div>` : `<div class="grid g2 mt">
        <label class="field"><span>${t('su.f.name')} *</span><input type="text" name="name" value="${esc(d.name || '')}"></label>
        <label class="field"><span>${t('su.f.contact')}</span><input type="text" name="contact" value="${esc(d.contact || '')}" placeholder="${esc(t('su.f.contactPh'))}"></label></div>
        <p class="tiny muted">${t(d.privacy === 'confidential' ? 'su.p.confNote' : 'su.p.namedNote')}</p>`}`;

    if (!retal && S.step === 0) body = privacyBlock;
    if (retal && S.step === 0) body = `<p class="small mt">${t('su.r.intro')}</p>
      <ul class="small" style="padding-left:18px">${ADVERSE.filter((a) => a !== 'other').map((a) => `<li>${t('su.adv.' + a)}</li>`).join('')}</ul>
      <label class="field mt"><span>${t('su.r.key')} *</span><input type="text" name="originalKey" value="${esc(d.originalKey || '')}" placeholder="WB-2026-XXXX-XXXX-XXXX" style="font-family:monospace;text-transform:uppercase"></label>
      <p class="tiny muted">${t('su.r.noKey')}</p>`;
    if (retal && S.step === 1) body = privacyBlock;
    if (!retal && S.step === 1) body = `
      <div class="field mt"><span>${t('su.f.company')} *</span>${companyPicker(d.company)}</div>
      <div class="emergency-box mt" role="alert">${icon('alert', 's')}<span>${t('su.emergency')}</span></div>
      <label class="field mt"><span>${t('su.q.facility')}</span><input type="text" name="location" maxlength="200" value="${esc(d.location || '')}" placeholder="${esc(t('su.f.locationPh'))}"></label>
      <div class="grid g2 mt g-end">
        <label class="field"><span>${t('su.q.when')}</span><input type="date" name="incidentDate" value="${esc(d.incidentDate || '')}"></label>
        <label class="field"><span>${t('su.f.time')}</span><select name="incidentTime"><option value="">—</option>${TIMES.map((x) => `<option value="${x}" ${d.incidentTime === x ? 'selected' : ''}>${t('su.time.' + x)}</option>`).join('')}</select></label>
      </div>
      <label class="field mt"><span>${t('su.q.ongoing')}</span>${radios('ongoing', ['yes', 'no', 'unsure'], d.ongoing, 'su.ong.')}</label>
      <label class="field mt"><span>${t('su.q.involved')}</span><textarea name="involved" rows="3" maxlength="1000" placeholder="${esc(t('su.q.involvedPh'))}">${esc(d.involved || '')}</textarea><span class="tiny faint">${t('su.q.involvedHelp')}</span></label>
      <label class="field mt"><span>${t('su.q.desc')} *</span><textarea name="description" rows="8">${esc(d.description || '')}</textarea><b class="small mt-s" style="display:block">${t('su.q.descHelp')}</b><span class="tiny faint" data-count>${(d.description || '').length} / 8000</span></label>
      <label class="field mt"><span>${t('su.f.supervisor')}</span>${radios('supervisor', ['yes', 'no', 'unsure'], d.supervisor, 'su.yn.')}</label>
      ${d.supervisor === 'yes' ? `<div class="grid g2"><label class="field"><span>${t('su.f.supRole')}</span><select name="supervisorRole"><option value="">—</option>${ROLES.map((x) => `<option value="${x}" ${d.supervisorRole === x ? 'selected' : ''}>${t('su.role.' + x)}</option>`).join('')}</select></label>
        <label class="field"><span>${t('su.f.supInv')}</span><select name="supervisorInvolvement"><option value="">—</option>${INVOLVE.map((x) => `<option value="${x}" ${d.supervisorInvolvement === x ? 'selected' : ''}>${t('su.inv.' + x)}</option>`).join('')}</select></label></div>
        ${['clevel', 'board'].includes(d.supervisorRole) && d.aboutFunction !== 'yes' ? `<div class="well tiny">${icon('lock', 's')} ${t('su.sealedNote')}</div>` : ''}` : ''}
      ${aboutBlock(d)}
      <label class="field mt"><span>${t('su.f.affected')}</span>${radios('affected', ['one', 'few', 'many', 'unsure'], d.affected, 'su.aff.')}</label>
      ${filesBlock()}`;
    if (retal && S.step === 2) body = `
      <div class="grid g2 mt">
        <label class="field"><span>${t('su.r.adverse')} *</span><select name="adverse">${ADVERSE.map((x) => `<option value="${x}" ${d.adverse === x ? 'selected' : ''}>${t('su.adv.' + x)}</option>`).join('')}</select></label>
        <label class="field"><span>${t('su.r.start')}</span><input type="date" name="adverseStart" value="${esc(d.adverseStart || '')}"></label>
      </div>
      <label class="field mt"><span>${t('su.r.desc')} *</span><textarea name="description" rows="6">${esc(d.description || '')}</textarea></label>
      <label class="field mt"><span>${t('su.r.responsible')}</span><input type="text" name="responsible" value="${esc(d.responsible || '')}"></label>
      ${aboutBlock(d)}
      <label class="field mt"><span>${t('su.f.ongoing')}</span>${radios('ongoing', ['yes', 'no', 'unsure'], d.ongoing, 'su.ong.')}</label>
      ${filesBlock()}
      ${goodFaith()}`;
    if (!retal && S.step === 2) body = `
      <p class="small muted mt">${t('su.review')}</p>
      <div class="well small mt" style="white-space:pre-wrap">${esc(summaryText())}</div>
      ${S.files.length ? `<div class="tiny mt-s">${S.files.map((f) => `${icon('file', 's')} ${esc(f.name)}${f.cleaned ? ` · ${t('su.cleaned')}` : ''}`).join('<br>')}</div>` : ''}
      ${goodFaith()}`;

    el.innerHTML = shell(`<h1 class="page-title"><span class="l1">${t(retal ? 'su.h.retal' : 'su.h.report')}</span></h1>${bar}<form data-form>${body}
      <div class="row mt"><button class="btn" type="button" data-back>${S.step ? t('common.back') : t('common.cancel')}</button><div class="spacer"></div>
      <button class="btn primary" type="submit">${S.step === 2 ? `${t('su.send')} ${icon('send', 's')}` : t('su.next')}</button></div></form>`);

    const formEl = el.querySelector('[data-form]');
    const read = () => { for (const [k, v] of new FormData(formEl)) if (k !== 'files') d[k] = v; };
    formEl.querySelectorAll('input[type=radio]').forEach((r) => (r.onchange = () => { read(); form(); }));
    formEl.querySelector('[name=supervisorRole]')?.addEventListener('change', () => { read(); form(); });
    const ta = formEl.querySelector('[name=description]'), cnt = formEl.querySelector('[data-count]');
    if (ta && cnt) ta.oninput = () => (cnt.textContent = `${ta.value.length} / 8000`);
    formEl.querySelector('[name=files]')?.addEventListener('change', async (e) => { read(); S.files = [...S.files, ...(await readFiles(e.target))]; form(); });
    formEl.querySelectorAll('[data-rmfile]').forEach((b) => (b.onclick = () => { read(); S.files.splice(Number(b.dataset.rmfile), 1); form(); }));
    el.querySelector('[data-back]').onclick = () => { read(); if (S.step) { S.step--; form(); } else go('home'); };
    formEl.onsubmit = async (e) => {
      e.preventDefault(); read();
      const need = (cond, msg) => { if (!cond) { toast(t(msg), true); return false; } return true; };
      const privOk = () => need(d.privacy === 'anonymous' || String(d.name || '').trim(), 'su.e.name');
      if (!retal && S.step === 0 && !privOk()) return;
      if (retal && S.step === 0 && !need(/^WB-\d{4}-/i.test(String(d.originalKey || '').trim()), 'su.e.key')) return;
      if (retal && S.step === 1 && !privOk()) return;
      if (!retal && S.step === 1 && !need(d.company, 'su.e.company')) return;
      if (!retal && S.step === 1 && !need(String(d.description || '').trim().length >= 20, 'su.e.desc')) return;
      if (S.step < 2) { S.step++; form(); window.scrollTo(0, 0); return; }
      if (retal && !need(String(d.description || '').trim(), 'su.e.desc')) return;
      if (!need(formEl.querySelector('[name=goodFaith]')?.checked, 'su.e.goodFaith')) return;
      const btn = formEl.querySelector('[type=submit]'); btn.disabled = true;
      try {
        const r = await api('/public/speakup', { method: 'POST', body: { ...d, kind: retal ? 'retaliation' : 'concern', originalKey: String(d.originalKey || '').trim().toUpperCase(), goodFaith: true, files: [] } });
        if (S.files.length) await uploadFiles(r.key, S.files, null, btn);
        go('done', { key: r.key, result: r, data: {}, files: [] });
      } catch (err) { btn.disabled = false; err.status === 404 || /original/.test(err.message) ? toast(t('su.e.keyNotFound'), true) : fail(err); }
    };
  }
  const filesBlock = () => `<div class="mt"><b class="small">${t('su.f.files')}</b><div class="tiny muted">${t('su.f.filesSub')}</div>
    <label class="btn sm mt-s">${icon('download', 's')}${t('su.f.addFile')}<input type="file" name="files" multiple hidden accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.txt,.mp4,.m4a"></label>
    ${S.files.map((f, i) => `<div class="tiny mt-s">${icon('file', 's')} ${esc(f.name)}${f.cleaned ? ` · <span class="ok">${t('su.cleaned')}</span>` : ''} <a href="#" data-rmfile="${i}">✕</a></div>`).join('')}</div>`;
  const goodFaith = () => `<label class="row small mt" style="gap:10px;align-items:flex-start"><input type="checkbox" name="goodFaith" style="margin-top:3px"><span>${t('su.goodFaith')}</span></label>`;
  function summaryText() {
    const d = S.data, L = (k, v) => (v ? `${t(k)}: ${v}\n` : '');
    return L('su.f.privacy', t('su.p.' + d.privacy)) + L('su.f.relation', d.relation && t('su.rel.' + d.relation)) + L('su.f.company', d.company && companyName(d.company)) + L('su.f.date', d.incidentDate) + L('su.f.time', d.incidentTime && t('su.time.' + d.incidentTime))
      + L('su.f.location', d.location) + L('su.f.supervisor', d.supervisor && t('su.yn.' + d.supervisor)) + L('su.f.supRole', d.supervisorRole && t('su.role.' + d.supervisorRole))
      + L('su.f.aboutFunction', d.aboutFunction && t('su.yn.' + d.aboutFunction))
      + L('su.f.ongoing', d.ongoing && t('su.ong.' + d.ongoing)) + L('su.f.involved', d.involved) + L('su.f.affected', d.affected && t('su.aff.' + d.affected)) + '\n' + (d.description || '');
  }

  // ── After submitting: the key, shown once
  function done() {
    el.innerHTML = shell(`
      <h1 class="page-title"><span class="l1">${t('su.d.title')}</span></h1>
      <p class="small">${t('su.d.keyIntro')}</p>
      <div class="well mt" style="text-align:center"><b class="mono" data-key style="font-size:24px;letter-spacing:.08em;color:var(--accent);word-break:break-all">${esc(S.key)}</b>
        <div class="row mt-s" style="justify-content:center;gap:8px"><button class="btn sm" data-copy>${t('su.d.copy')}</button></div></div>
      <ul class="small mt" style="padding-left:18px;line-height:1.6"><li>${t('su.d.k1')}</li><li>${t('su.d.k2', { a: S.result?.ackDue || '', f: S.result?.feedbackDue || '' })}</li><li>${t('su.d.k3')}</li></ul>
      <label class="row small mt" style="gap:8px"><input type="checkbox" data-saved> ${t('su.d.saved')}</label>
      <div class="row mt"><div class="spacer"></div><button class="btn primary" data-home disabled>${t('su.d.finish')}</button></div>`);
    el.querySelector('[data-copy]').onclick = async () => { try { await navigator.clipboard.writeText(S.key); toast(t('su.d.copied')); } catch { toast(t('su.d.copyFail'), true); } };
    const sv = el.querySelector('[data-saved]'), hb = el.querySelector('[data-home]');
    sv.onchange = () => (hb.disabled = !sv.checked);
    hb.onclick = () => go('home', { key: '' });
  }

  // ── Follow up with the key
  function follow() {
    el.innerHTML = shell(`
      <h1 class="page-title"><span class="l1">${t('su.h.follow')}</span></h1>
      <p class="small muted">${t('su.f.followSub')}</p>
      <div class="row mt" style="gap:8px"><input type="text" data-k placeholder="WB-2026-XXXX-XXXX-XXXX" style="font-family:monospace;text-transform:uppercase;flex:1"><button class="btn primary" data-open>${t('su.open')}</button></div>
      <details class="mt small"><summary>${t('su.lost')}</summary><p class="mt-s">${t('su.lostText')}</p></details>
      <div class="row mt"><button class="btn" data-back>${t('common.back')}</button></div>`);
    el.querySelector('[data-back]').onclick = () => go('home');
    const open = async () => {
      const key = el.querySelector('[data-k]').value.trim().toUpperCase();
      try { S.caseView = await api('/public/speakup/open', { method: 'POST', body: { key } }); S.key = key; go('case'); }
      catch (e) { toast(t(e.status === 429 ? 'su.e.throttled' : 'su.e.keyNotFound'), true); }
    };
    el.querySelector('[data-open]').onclick = open;
    el.querySelector('[data-k]').onkeydown = (e) => { if (e.key === 'Enter') open(); };
  }

  function caseView() {
    const c = S.caseView;
    const steps = ['received', 'assessing', 'investigating', 'closed'];
    const at = steps.indexOf(c.status);
    el.innerHTML = shell(`
      <div class="row"><h1 class="page-title grow"><span class="l1">${t('su.c.title')}</span></h1><button class="btn sm" data-logout>${t('su.c.close')}</button></div>
      ${c.retaliationLinked ? `<div class="well small" style="border-left:4px solid var(--crit)">${icon('shield', 's')} ${t('su.c.retal')}</div>` : ''}
      <div class="row mt" style="gap:6px;flex-wrap:wrap">${steps.map((s, i) => `<span class="chip ${i <= at ? 'ok' : 'gray'}">${t('sc.st.' + s)}</span>`).join('<span class="faint">→</span>')}</div>
      ${(c.timeline || []).length ? `<div class="row mt-s" style="gap:6px;flex-wrap:wrap">${c.timeline.map((x) => `<span class="chip gray">${icon('check', 's')} ${STAGE(x.key)} · ${esc(x.at)}</span>`).join('')}</div>` : ''}
      <div class="grid g3 mt">
        <div class="well small"><b>${t('su.c.received')}</b><div>${esc(c.received)}</div></div>
        <div class="well small"><b>${t('su.c.ack')}</b><div>${c.acknowledged ? esc(c.acknowledged) : `${t('su.c.until')} ${esc(c.ackDue)}`}</div></div>
        <div class="well small"><b>${t('su.c.feedback')}</b><div>${t('su.c.until')} ${esc(c.feedbackDue)}</div></div>
      </div>
      <h3 class="mt">${t('su.c.messages')}</h3>
      <div class="list mt-s">${c.messages.map((m) => `<div class="item small" style="${m.from === 'reporter' ? 'margin-left:40px' : 'margin-right:40px;border-left:3px solid var(--accent)'}"><span class="grow"><b>${t(m.from === 'reporter' ? 'su.c.you' : 'su.c.team')}</b> · <span class="tiny muted">${esc(m.at.slice(0, 16).replace('T', ' '))}</span><div class="mt-s" style="white-space:pre-wrap">${esc(m.text)}</div>${(m.files || []).map((f) => `<div class="tiny">${icon('file', 's')} ${esc(f.name)}</div>`).join('')}</span></div>`).join('') || `<p class="small muted">${t('su.c.noMsg')}</p>`}</div>
      ${c.appealed ? `<div class="well small mt" style="border-left:4px solid var(--hi)">${c.appealDecided ? t('su.c.appealDone', { d: esc(c.appealDecided) }) : t('su.c.appealed', { d: esc(c.appealed) })}</div>` : ''}
      ${c.status === 'closed' ? `<div class="well small mt">${t('su.c.closed')}</div>
      ${c.appealUntil ? `<div class="card mt"><h3>${t('su.c.appealTitle')}</h3><p class="small muted">${t('su.c.appealSub', { d: esc(c.appealUntil) })}</p>
        <label class="field mt-s"><textarea data-appeal rows="4" placeholder="${esc(t('su.c.appealPh'))}"></textarea></label>
        <div class="row mt-s"><div class="spacer"></div><button class="btn primary" data-appealsend>${t('su.c.appealSend')}</button></div></div>` : ''}` : `
      <label class="field mt"><span>${t('su.c.write')}</span><textarea data-msg rows="3"></textarea></label>
      ${filesBlock()}
      <div class="row mt"><div class="spacer"></div><button class="btn primary" data-send>${t('su.c.send')}</button></div>`}
      <details class="mt small"><summary><b>${t('su.c.rights')}</b></summary><ul class="mt-s" style="padding-left:18px;line-height:1.6">${[1, 2, 3, 4, 5].map((i) => `<li>${t('su.rights.' + i)}</li>`).join('')}<li>${t('su.c.otherRoutes')}</li></ul></details>
      <details class="mt small"><summary><b>${t('su.c.nonret')}</b></summary><p class="mt-s">${t('su.nonret')}</p><button class="btn sm mt-s" data-retal>${t('su.h.retal')}</button></details>`);
    el.querySelector('[data-logout]').onclick = () => go('home', { key: '', caseView: null, files: [] });
    el.querySelector('[name=files]')?.addEventListener('change', async (e) => { S.files = [...S.files, ...(await readFiles(e.target))]; caseView(); });
    el.querySelectorAll('[data-rmfile]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); S.files.splice(Number(b.dataset.rmfile), 1); caseView(); }));
    el.querySelector('[data-retal]').onclick = () => notice(() => go('retaliation', { step: 1, data: { privacy: 'anonymous', originalKey: S.key }, files: [] }));
    el.querySelector('[data-appealsend]')?.addEventListener('click', async (e) => {
      const text = el.querySelector('[data-appeal]').value.trim();
      if (text.length < 20) { toast(t('su.e.appeal_short'), true); return; }
      const b = e.currentTarget; b.disabled = true;
      try { S.caseView = await api('/public/speakup/appeal', { method: 'POST', body: { key: S.key, text } }); toast(t('su.c.appealSent')); caseView(); }
      catch (err) { b.disabled = false; fail(err); }
    });
    el.querySelector('[data-send]')?.addEventListener('click', async (e) => {
      const text = el.querySelector('[data-msg]').value.trim();
      if (!text && !S.files.length) return;
      const sendBtn = e.currentTarget; sendBtn.disabled = true;
      try {
        const r = await api('/public/speakup/message', { method: 'POST', body: { key: S.key, text, files: [], filesToFollow: S.files.length } });
        if (S.files.length) { await uploadFiles(S.key, S.files, r.messageId, sendBtn); S.caseView = await api('/public/speakup/open', { method: 'POST', body: { key: S.key } }); }
        else S.caseView = r;
        S.files = []; toast(t('su.c.sent')); caseView();
      }
      catch (err) { fail(err); }
    });
  }

  draw();
}
