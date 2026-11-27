// Case page: the report as written on the left (never editable), the work on the right.
import { state, t, api, esc, icon, fmtDate, fmtDateTime, toast, fail, twoStep, companyName, companyOptions, userName, L } from '../core.js';
import { urgChip, slaChip, statusChip, typeName, routeChip } from './cases.js';
import { LEVELS, levelOf, levelRank } from '../violations.js';
import { can } from '../roles.js';

let tab = 'handle';

async function download(id) {
  try {
    const f = await api('/files/' + id);
    const bytes = Uint8Array.from(atob(f.data), (ch) => ch.charCodeAt(0));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: f.type || 'application/octet-stream' }));
    a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { fail(e); }
}
async function readFile(input) {
  const f = input.files[0];
  if (!f) return null;
  if (f.size > 10 * 1024 * 1024) { toast(t('su.tooBig', { n: f.name }), true); return null; }
  const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(f); });
  return { name: f.name, type: f.type, data };
}

export async function render(el, params) {
  const id = params.get('id');
  const { case: c, messages, notes, files, trail } = await api('/cases/' + encodeURIComponent(id));
  const read = (c.readBy || []).some((r) => r.userId === state.me.id);
  const closed = c.status === 'closed';
  const yn = (v, p) => (v ? t(p + v) : '');
  const field = (label, val) => (val ? `<div class="small mt-s"><span class="muted">${esc(label)}:</span> ${esc(val)}</div>` : '');
  const fileRow = (f) => `<div class="tiny mt-s">${icon('file', 's')} <a href="#" data-file="${f.id}">${esc(f.name)}</a> <span class="faint">· ${Math.max(1, Math.round(f.size / 1024))} KB · ${t('cs.from.' + f.from)} · ${esc(f.hash.slice(0, 10))}…</span></div>`;
  // Who may own this case: protected → Board recipient; sealed → Uyum Sorumlusu; otherwise the compliance team.
  // Who may own this case: the same people who may see it (protected → Hukuk Müşaviri; sealed → Etik ve Uyum
  // Yöneticisi and Hukuk Müşaviri; otherwise the whole team), never someone named in the report.
  const perm = c.protected ? 'boardcases' : c.sealed ? 'sealed' : 'cases';
  const team = state.boot.team.filter((u) => u.active && can(u, perm) && !(c.excluded || []).includes(u.id));

  const reporterBlock = c.privacy === 'anonymous' ? `<div class="well tiny mt-s">${icon('lock', 's')} ${t('cs.anon')}</div>`
    : c.reporter === '•••' ? `<div class="well tiny mt-s">${icon('lock', 's')} ${t('cs.reporterHidden')}</div>`
      : field(t('cs.reporter'), [c.reporter, c.contact].filter(Boolean).join(' · '));

  const left = `<div class="card">
      <div class="row"><h3 class="grow">${t('cs.original')}</h3>${c.demo ? `<span class="chip gray">${t('cd.demo')}</span>` : ''}</div>
      <p class="tiny muted">${t('cs.originalSub')}</p>
      ${c.protected ? `<div class="well small mt-s" style="border-left:4px solid var(--crit)">${icon('lock', 's')} ${t('cs.protNote')}</div>` : c.sealed ? `<div class="well small mt-s" style="border-left:4px solid var(--hi)">${icon('lock', 's')} ${t('cs.sealedNote')}</div>` : ''}
      ${c.kind === 'retaliation' ? `<div class="well small mt-s" style="border-left:4px solid var(--crit)">${icon('shield', 's')} ${t('cs.retalOf', { id: c.originalCase })}</div>` : ''}
      ${c.retaliationCase ? `<div class="well small mt-s" style="border-left:4px solid var(--crit)">${icon('shield', 's')} ${t('cs.retalLinked', { id: c.retaliationCase })}</div>` : ''}
      ${field(t('cs.f.received'), fmtDateTime(c.receivedAt))}
      ${c.channel ? field(t('cs.channel'), t('ch.' + c.channel)) + field(t('cs.receivedOn'), fmtDate(c.receivedOn)) + field(t('cs.intakeBy'), c.intakeBy?.name || '') : ''}
      ${field(t('cs.f.privacy'), t('priv.' + c.privacy))}
      ${reporterBlock}
      ${field(t('cs.f.relation'), yn(c.relation, 'su.rel.'))}
      ${field(t('cs.companyReported'), companyName(c.company))}
      ${field(t('su.f.location'), c.location)}
      ${field(t('su.f.date'), c.incidentDate)}
      ${field(t('su.f.involved'), c.involved)}
      ${field(t('su.f.time'), yn(c.incidentTime, 'su.time.'))}
      ${field(t('su.f.supervisor'), yn(c.supervisor, 'su.yn.'))}
      ${field(t('su.f.supRole'), yn(c.supervisorRole, 'su.role.'))}
      ${field(t('su.f.supInv'), yn(c.supervisorInvolvement, 'su.inv.'))}
      ${field(t('su.f.aboutFunction'), yn(c.aboutFunction, 'su.yn.'))}
      ${field(t('su.f.ongoing'), yn(c.ongoing, 'su.ong.'))}
      ${field(t('su.f.affected'), yn(c.affected, 'su.aff.'))}
      ${field(t('su.r.adverse'), yn(c.adverse, 'su.adv.'))}
      ${field(t('su.r.start'), c.adverseStart)}
      ${field(t('su.r.responsible'), c.responsible)}
      <div class="doc well mt">${esc(c.summary)}</div>
      <h4 class="mt">${t('cs.files')}</h4>
      ${files.length ? files.map(fileRow).join('') : `<p class="tiny muted">${t('cs.noFiles')}</p>`}
      <div class="mt">${read ? `<span class="chip ok">${icon('check', 's')} ${t('cs.readBtn')}</span>` : `<button class="btn primary" data-read>${icon('check', 's')}${t('cs.readBtn')}</button><p class="tiny muted mt-s">${t('cs.readNeed')}</p>`}</div>
      ${(c.readBy || []).length ? `<p class="tiny muted mt-s">${t('cs.readBy')}: ${c.readBy.map((r) => `${esc(r.name)} (${fmtDateTime(r.at)})`).join(', ')}</p>` : ''}
      <p class="tiny faint mt-s mono">SHA-256 ${esc(c.verbatim?.hash || '')}</p>
    </div>`;

  const floor = c.violation ? levelOf(c.violation) : 'low';
  const groups = ['critical', 'high', 'medium', 'low'];
  const handle = closed ? `
      <div class="card"><h3>${t('cs.close')}</h3>
        <p class="small">${t('cs.closed', { d: fmtDate(c.closedAt), by: esc(c.closedBy || '') })}</p>
        <p class="small mt-s"><b>${t('cs.outcome')}:</b> ${t('out.' + c.outcome)}</p>
        <p class="small mt-s"><b>${t('cs.type')}:</b> ${esc(typeName(c.violation))}</p>
        <div class="well small mt-s"><b>${t('cs.closedReason')}:</b><div class="doc">${esc(c.closeReason || '')}</div></div></div>` : `
      <div class="card"><h3>${t('cs.class')}</h3>
        <label class="field mt-s"><span>${t('cs.type')}</span><select data-k="violation" ${read ? '' : 'disabled'}><option value="">${t('cd.unclassified')}</option>
          ${groups.map((g) => `<optgroup label="${esc(t('urg.' + g))}">${state.boot.violations.filter((v) => v.level === g).map((v) => `<option value="${v.id}" ${c.violation === v.id ? 'selected' : ''}>${esc(L(v))}</option>`).join('')}</optgroup>`).join('')}</select>
          <span class="tiny faint">${t('cs.typeHelp')}</span></label>
        <div class="grid g2">
          <label class="field"><span>${t('cs.urgency')}</span><select data-k="urgency" ${read ? '' : 'disabled'}>${LEVELS.slice().reverse().map((l) => `<option value="${l}" ${c.urgency === l ? 'selected' : ''} ${levelRank(l) < levelRank(floor) ? 'disabled' : ''}>${t('urg.' + l)}</option>`).join('')}</select></label>
          <label class="field"><span>${t('cs.company')}</span><select data-k="company" ${read ? '' : 'disabled'}>${companyOptions(c.companyNow)}</select></label>
          <label class="field"><span>${t('cs.owner')}</span><select data-k="assignee" ${read ? '' : 'disabled'}><option value="">${t('common.unassigned')}</option>${team.map((u) => `<option value="${u.id}" ${c.assignee === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label>
          <label class="field"><span>${t('cs.stage')}</span><select data-k="status" ${read ? '' : 'disabled'}>${['assessing', 'investigating'].map((s) => `<option value="${s}" ${c.status === s ? 'selected' : ''}>${t('sc.st.' + s)}</option>`).join('')}${c.status === 'received' ? `<option value="received" selected disabled>${t('sc.st.received')}</option>` : ''}</select></label>
        </div>
        <div class="row mt-s"><div class="spacer"></div><button class="btn primary" data-save ${read ? '' : 'disabled'}>${t('cs.save')}</button></div>
      </div>
      <div class="card mt"><h3>${t('cs.ack')}</h3>
        ${c.ackDate ? `<p class="small">${icon('check', 's')} ${t('cs.ackDone', { d: fmtDateTime(c.ackDate) })}</p>` : `
          <p class="small ${['ackLate', 'ackSoon'].includes(c.sla.state) ? 'overdue' : 'muted'}">${t('cs.ackDue', { d: fmtDate(c.sla.ackDue) })}</p>
          <label class="field mt-s"><span>${t('cs.ackText')}</span><textarea data-acktext rows="3">${esc(t('cs.ackDefault'))}</textarea></label>
          <div class="row mt-s"><div class="spacer"></div><button class="btn primary" data-ack>${icon('send', 's')}${t('cs.ackSend')}</button></div>`}
      </div>
      <div class="card mt"><h3>${t('cs.deadlines')}</h3>
        <div class="grid g3 mt-s">
          <div class="well small"><b>${t('cs.dl.review')}</b><div>${c.sla.reviewDue ? fmtDateTime(c.sla.reviewDue) : '—'}</div></div>
          <div class="well small"><b>${t('cs.dl.ack')}</b><div>${fmtDate(c.sla.ackDue)}</div></div>
          <div class="well small"><b>${t('cs.dl.feedback')}</b><div>${fmtDate(c.sla.feedbackDue)}</div></div>
        </div>
      </div>
      <div class="card mt"><h3>${t('cs.close')}</h3><p class="tiny muted">${t('cs.closeSub')}</p>
        <label class="field mt-s"><span>${t('cs.outcome')}</span><select data-outcome>${['substantiated', 'partly', 'unsubstantiated', 'notCompliance', 'insufficient'].map((o) => `<option value="${o}">${t('out.' + o)}</option>`).join('')}</select></label>
        <label class="field mt-s"><span>${t('cs.reason')}</span><textarea data-reason rows="3"></textarea></label>
        <label class="field mt-s"><span>${t('cs.toReporter')}</span><textarea data-toreporter rows="3" placeholder="${esc(t('cs.toReporterPh'))}"></textarea></label>
        <div class="row mt-s"><div class="spacer"></div><button class="btn" data-close ${read ? '' : 'disabled'}>${icon('lock', 's')}${t('cs.closeBtn')}</button></div>
      </div>`;

  const msgs = `<div class="card">
      <div class="list">${messages.map((m) => `<div class="item small" style="${m.from === 'reporter' ? 'margin-right:40px' : 'margin-left:40px;border-left:3px solid var(--accent)'}"><span class="grow">
        <b>${t('cs.from.' + m.from)}</b>${m.appeal ? ` <span class="chip hi">${t('cs.appealMsg')}</span>` : ''}${m.from === 'team' && m.byName ? ` <span class="tiny faint">(${esc(m.byName)})</span>` : ''} · <span class="tiny muted">${fmtDateTime(m.at)}</span>
        <div class="mt-s" style="white-space:pre-wrap">${esc(m.text)}</div>${(m.files || []).map(fileRow).join('')}</span></div>`).join('') || `<p class="small muted">${t('cs.noMsg')}</p>`}</div>
      ${closed ? '' : `<label class="field mt"><span>${t('su.c.write')}</span><textarea data-msg rows="3" placeholder="${esc(t('cs.msgPh'))}"></textarea></label>
        <p class="tiny muted">${t('cs.msgWarn')}</p>
        <div class="row mt-s"><div class="spacer"></div><button class="btn primary" data-send>${icon('send', 's')}${t('cs.msgSend')}</button></div>`}
    </div>`;

  const notesTab = `<div class="card">
      <div class="list">${notes.map((n) => `<div class="item small"><span class="grow"><b>${esc(n.id)}</b> · ${esc(n.byName)} · <span class="tiny muted">${fmtDateTime(n.at)}</span><div class="mt-s" style="white-space:pre-wrap">${esc(n.text)}</div></span></div>`).join('') || `<p class="small muted">${t('cs.noNotes')}</p>`}</div>
      ${closed ? '' : `<label class="field mt"><span>${t('cs.noteAdd')}</span><textarea data-note rows="3" placeholder="${esc(t('cs.notePh'))}"></textarea></label>
        <div class="row mt-s"><label class="btn sm accent">${icon('download', 's')}${t('cs.addEvidence')}<input type="file" data-evidence hidden></label><div class="spacer"></div><button class="btn primary" data-addnote>${t('cs.noteAdd')}</button></div>`}
    </div>`;

  const trailTab = `<div class="card tbl-wrap">${trail.length ? `<table class="t"><thead><tr><th>${t('au.when')}</th><th>${t('au.who')}</th><th>${t('au.what')}</th><th>${t('au.detail')}</th></tr></thead><tbody>
      ${trail.map((r) => `<tr><td class="tiny">${fmtDateTime(r.at)}</td><td class="small">${esc(r.userName || '—')}</td><td class="small mono">${esc(r.action)}</td><td class="tiny">${esc(r.detail)}</td></tr>`).join('')}</tbody></table>` : `<p class="small muted">${t('cs.trailEmpty')}</p>`}</div>`;

  const prev = c.prevClosure;
  const appealBox = c.appeal ? `<div class="card mb" style="border-left:4px solid var(--hi)">
      <h3>${icon('scale', 's')} ${t('cs.appealTitle')}</h3>
      <p class="small mt-s">${t('cs.appealPrev', { o: prev?.outcome ? t('out.' + prev.outcome) : '—', by: esc(prev?.closedBy || ''), d: fmtDate(prev?.closedAt) })}</p>
      ${c.appeal.decidedAt ? `<p class="small mt-s">${icon('check', 's')} ${t('cs.appealDecided', { d: fmtDate(c.appeal.decidedAt), by: esc(c.appeal.decidedBy || '') })}</p>`
        : `<p class="small mt-s ${c.sla.state === 'appealLate' ? 'overdue' : ''}">${t('cs.appealDue', { d: fmtDate(c.sla.appealDue) })}</p><p class="tiny muted mt-s">${t('cs.appealRule')}</p>`}
      ${prev?.closeReason ? `<details class="small mt-s"><summary>${t('cs.prevReason')}</summary><div class="doc well mt-s">${esc(prev.closeReason)}</div></details>` : ''}
    </div>` : '';
  const tabs = { handle: appealBox + handle, messages: msgs, notes: notesTab, trail: trailTab };
  el.innerHTML = `
    <div class="row mb"><a class="small muted" href="#/cases">${t('cs.back')}</a></div>
    <div class="row wrap mb" style="gap:8px">
      <h1 class="page-title" style="margin:0"><span class="l1">${esc(c.id)}</span></h1>
      ${routeChip(c)} ${statusChip(c.status)} ${urgChip(c.urgency)} ${slaChip(c.sla)} <span class="chip gray">${esc(companyName(c.companyNow))}</span>
      <div class="spacer"></div><button class="btn sm accent" data-verify>${icon('shield', 's')}${t('cs.verify')}</button>
    </div>
    <div class="case-grid">
      ${left}
      <div><div class="tabs">${Object.keys(tabs).map((k) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${t('cs.tab.' + k)}${k === 'messages' && messages.length ? ` (${messages.length})` : ''}${k === 'notes' && notes.length ? ` (${notes.length})` : ''}</button>`).join('')}</div>
        <div data-body>${tabs[tab]}</div></div>
    </div>`;

  const reload = () => render(el, params);
  const run = async (fn, msg = t('cs.saved')) => { try { await fn(); if (msg) toast(msg); reload(); } catch (e) { fail(e); } };
  el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; reload(); }));
  el.querySelectorAll('[data-file]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); download(a.dataset.file); }));
  el.querySelector('[data-read]')?.addEventListener('click', () => run(() => api(`/cases/${c.id}/read`, { method: 'POST', body: {} }), ''));
  el.querySelector('[data-verify]').onclick = async () => {
    try {
      const v = await api(`/cases/${c.id}/verify`);
      if (v.reportOk && !v.badFiles.length) toast(t('cs.verifyOk', { n: v.files })); else toast(t('cs.verifyBad', { f: v.badFiles.join(', ') }), true);
    } catch (e) { fail(e); }
  };
  // Choosing a type lifts the urgency to the type's level at least.
  el.querySelector('[data-k=violation]')?.addEventListener('change', (e) => {
    const fl = e.target.value ? levelOf(e.target.value) : 'low';
    const u = el.querySelector('[data-k=urgency]');
    [...u.options].forEach((o) => (o.disabled = levelRank(o.value) < levelRank(fl)));
    if (levelRank(u.value) < levelRank(fl)) u.value = fl;
  });
  el.querySelector('[data-save]')?.addEventListener('click', () => {
    const body = {};
    el.querySelectorAll('[data-k]').forEach((s) => { if (!s.disabled && !(s.dataset.k === 'status' && s.value === 'received')) body[s.dataset.k] = s.value; });
    run(() => api('/cases/' + c.id, { method: 'PUT', body }));
  });
  el.querySelector('[data-ack]')?.addEventListener('click', () => run(() => api(`/cases/${c.id}/ack`, { method: 'POST', body: { text: el.querySelector('[data-acktext]').value } })));
  twoStep(el.querySelector('[data-close]'), t('cs.closeConfirm'), () => run(() => api(`/cases/${c.id}/close`, { method: 'POST', body: {
    outcome: el.querySelector('[data-outcome]').value, reason: el.querySelector('[data-reason]').value, toReporter: el.querySelector('[data-toreporter]').value } })));
  el.querySelector('[data-send]')?.addEventListener('click', () => {
    const text = el.querySelector('[data-msg]').value.trim(); if (!text) return;
    run(() => api(`/cases/${c.id}/message`, { method: 'POST', body: { text } }), t('su.c.sent'));
  });
  el.querySelector('[data-addnote]')?.addEventListener('click', () => {
    const text = el.querySelector('[data-note]').value.trim(); if (!text) return;
    run(() => api(`/cases/${c.id}/note`, { method: 'POST', body: { text } }));
  });
  el.querySelector('[data-evidence]')?.addEventListener('change', async (e) => {
    const file = await readFile(e.target); if (!file) return;
    run(() => api(`/cases/${c.id}/file`, { method: 'POST', body: { file } }));
  });
}
