// Case desk: every report from every group company, for the holding compliance team.
import { state, t, api, esc, icon, fmtDate, userName, companyName, L, canDo } from '../core.js';

const F = { company: '', status: 'open', q: '', tile: '' };
export const urgChip = (u) => `<span class="chip ${{ critical: 'crit', high: 'hi', medium: 'warn', low: 'gray' }[u] || 'gray'}">${t('urgs.' + u)}</span>`;
export const slaChip = (s) => `<span class="chip ${{ ok: 'ok', ackSoon: 'warn', ackLate: 'crit', reviewLate: 'crit', feedbackLate: 'crit', appeal: 'hi', appealLate: 'crit', closed: 'gray' }[s.state]}">${t('sla.' + s.state)}</span>`;
export const statusChip = (s) => `<span class="chip ${s === 'closed' ? 'gray' : s === 'received' ? 'hi' : ''}">${t('sc.st.' + s)}</span>`;
export const routeChip = (c) => (c.protected ? `<span class="chip crit">${icon('lock', 's')} ${t('cd.protected')}</span>` : c.sealed ? `<span class="chip hi">${icon('lock', 's')} ${t('cd.sealed')}</span>` : '');
export const typeName = (id) => { const v = state.boot.violations.find((x) => x.id === id); return v ? L(v) : t('cd.unclassified'); };
const LATE = ['ackLate', 'reviewLate', 'feedbackLate', 'appealLate'];
const appealChip = (c) => (c.appeal && !c.appeal.decidedAt ? ` <span class="chip hi">${t('cd.appeal')}</span>` : '');
const chanChip = (c) => (c.channel ? ` <span class="chip gray">${t('ch.' + c.channel)}</span>` : '');

export async function render(el) {
  const { cases } = await api('/cases');
  const open = cases.filter((c) => c.status !== 'closed');
  const tiles = [
    ['open', t('cd.k.open'), open.length],
    ['new', t('cd.k.new'), cases.filter((c) => c.status === 'received').length],
    ['late', t('cd.k.late'), open.filter((c) => LATE.includes(c.sla.state)).length],
    ['msg', t('cd.k.msg'), open.filter((c) => c.unreadReporter).length],
  ];

  function draw() {
    let list = cases;
    if (F.tile === 'new') list = list.filter((c) => c.status === 'received');
    else if (F.tile === 'late') list = list.filter((c) => c.status !== 'closed' && LATE.includes(c.sla.state));
    else if (F.tile === 'msg') list = list.filter((c) => c.status !== 'closed' && c.unreadReporter);
    if (F.status === 'open') list = list.filter((c) => c.status !== 'closed');
    else if (F.status) list = list.filter((c) => c.status === F.status);
    if (F.company) list = list.filter((c) => c.companyNow === F.company);
    if (F.q) { const q = F.q.toLocaleLowerCase('tr'); list = list.filter((c) => `${c.id} ${c.excerpt} ${c.location}`.toLocaleLowerCase('tr').includes(q)); }

    el.innerHTML = `
      <div class="page-head"><span class="kicker" lang="en"><span class="acc" data-hub="speakup">SpeakUp</span>Hub</span>
        <h1 class="page-title"><span class="l1">${t('cd.title')}</span></h1><p class="page-desc">${t(canDo('boardcases') ? 'cd.subBoard' : 'cd.sub')}</p>
        <a class="btn sm accent mt-s" href="#/intake">${icon('plus', 's')}${t('cd.intakeBtn')}</a></div>
      <div class="grid g4 mb">${tiles.map(([k, label, n]) => `<div class="card stat${F.tile === k ? ' on' : ''}" data-stat="${k}"><b>${n}</b><span>${esc(label)}</span></div>`).join('')}</div>
      <div class="card">
        <div class="row wrap mb">
          <select data-f="company"><option value="">${t('cd.f.all')}</option>${state.boot.companies.map((c) => `<option value="${c.id}" ${F.company === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}<option value="unsure" ${F.company === 'unsure' ? 'selected' : ''}>${t('su.co.unsure')}</option></select>
          <select data-f="status"><option value="open" ${F.status === 'open' ? 'selected' : ''}>${t('cd.f.open')}</option><option value="" ${F.status === '' ? 'selected' : ''}>${t('cd.f.status')}</option>${['received', 'assessing', 'investigating', 'closed'].map((s) => `<option value="${s}" ${F.status === s ? 'selected' : ''}>${t('sc.st.' + s)}</option>`).join('')}</select>
          <input type="search" data-f="q" placeholder="${t('common.search')}" value="${esc(F.q)}" style="flex:1;min-width:160px">
        </div>
        ${list.length ? `<div class="tbl-wrap case-tbl"><table class="t"><thead><tr>
          <th>${t('cd.th.id')}</th><th class="hide-m">${t('cd.th.received')}</th><th>${t('cd.th.company')}</th><th class="hide-m">${t('cd.th.type')}</th><th>${t('cd.th.urgency')}</th><th class="hide-m">${t('cd.th.status')}</th><th class="hide-m">${t('cd.th.owner')}</th><th>${t('cd.th.sla')}</th></tr></thead><tbody>
          ${list.map((c) => `<tr class="click" data-id="${c.id}">
            <td><b>${esc(c.id)}</b> ${routeChip(c)}${appealChip(c)}${chanChip(c)}${c.kind === 'retaliation' ? ` <span class="chip crit">${t('cd.retal')}</span>` : ''}${c.demo ? ` <span class="chip gray">${t('cd.demo')}</span>` : ''}${c.unreadReporter ? ` <span class="chip hi">${icon('chat', 's')} ${t('cd.newMsg')}</span>` : ''}
              <div class="tiny muted" style="max-width:min(340px,52vw);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.excerpt)}</div></td>
            <td class="small hide-m">${fmtDate(c.receivedAt)}</td>
            <td class="small">${esc(companyName(c.companyNow))}</td>
            <td class="small hide-m">${c.violation ? esc(typeName(c.violation)) : `<span class="muted">${t('cd.unclassified')}</span>`}</td>
            <td>${urgChip(c.urgency)}</td><td class="hide-m">${statusChip(c.status)}</td>
            <td class="small hide-m">${c.assignee ? esc(userName(c.assignee)) : '<span class="faint">—</span>'}</td>
            <td>${slaChip(c.sla)}</td></tr>`).join('')}
          </tbody></table></div>
          <div class="m-list">${list.map((c) => `<div class="item m-case" data-id="${c.id}"><span class="grow">
            <div class="row wrap" style="gap:6px"><b>${esc(c.id)}</b>${routeChip(c)}${appealChip(c)}${urgChip(c.urgency)}${slaChip(c.sla)}${c.kind === 'retaliation' ? `<span class="chip crit">${t('cd.retal')}</span>` : ''}${c.unreadReporter ? `<span class="chip hi">${icon('chat', 's')}</span>` : ''}</div>
            <div class="small mt-s"><b>${esc(companyName(c.companyNow))}</b> · ${c.violation ? esc(typeName(c.violation)) : `<span class="muted">${t('cd.unclassified')}</span>`}</div>
            <div class="tiny muted mt-s">${fmtDate(c.receivedAt)} · ${t('sc.st.' + c.status)}${c.assignee ? ' · ' + esc(userName(c.assignee)) : ''}${c.demo ? ' · ' + t('cd.demo') : ''}</div>
            <div class="tiny faint mt-s" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.excerpt)}</div></span>${icon('right', 's')}</div>`).join('')}</div>` : `<p class="muted small">${t('cd.empty')}</p>`}
      </div>`;
    el.querySelectorAll('[data-stat]').forEach((b) => (b.onclick = () => { F.tile = F.tile === b.dataset.stat ? '' : b.dataset.stat; if (F.tile) F.status = F.tile === 'new' ? '' : 'open'; draw(); }));
    el.querySelectorAll('select[data-f]').forEach((s) => (s.onchange = () => { F[s.dataset.f] = s.value; draw(); }));
    const q = el.querySelector('[data-f=q]');
    q.oninput = () => { F.q = q.value; const pos = q.selectionStart; draw(); const n = el.querySelector('[data-f=q]'); n.focus(); n.setSelectionRange(pos, pos); };
    el.querySelectorAll('[data-id]').forEach((r) => (r.onclick = () => (location.hash = '#/case?id=' + r.dataset.id)));
  }
  draw();
}
