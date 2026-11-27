// Reports: how the speak-up channel is working, for lender monitoring and annual reporting (cz-update-4).
// Rows come from /reports without names, contacts or report text, and only for cases this user may see.
import { state, t, api, esc, icon, companyName, canDo } from '../core.js';

const P = { period: 'year', from: '', to: '' };

export async function render(el) {
  const { rows } = await api('/reports');
  const today = new Date().toISOString().slice(0, 10);

  function range() {
    const y = today.slice(0, 4);
    if (P.period === 'year') return [y + '-01-01', today];
    if (P.period === '12m') { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return [d.toISOString().slice(0, 10), today]; }
    if (P.period === 'custom') return [P.from || '0000-01-01', P.to || today];
    return ['0000-01-01', '9999-12-31'];
  }

  function draw() {
    const [from, to] = range();
    const list = rows.filter((r) => r.received >= from && r.received <= to);
    const closed = list.filter((r) => r.status === 'closed');
    const acked = list.filter((r) => r.ackDays !== null);
    const avg = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '—');
    const pct = (n, d) => (d ? Math.round((n / d) * 100) + '%' : '—');
    const tiles = [
      [t('rp.k.total'), list.length], [t('rp.k.closed'), closed.length],
      [t('rp.k.ack'), pct(acked.filter((r) => r.ackDays <= 7).length, list.length)],
      [t('rp.k.ackAvg'), avg(acked.map((r) => r.ackDays))], [t('rp.k.closeAvg'), avg(closed.map((r) => r.closeDays).filter((x) => x !== null))],
      [t('rp.k.late'), list.filter((r) => r.status !== 'closed' && r.late).length],
      [t('rp.k.retal'), list.filter((r) => r.retaliation).length], [t('rp.k.appeal'), list.filter((r) => r.appeal).length],
    ];
    const count = (arr, key, label) => {
      const m = new Map();
      arr.forEach((r) => { const k = typeof key === 'function' ? key(r) : r[key]; m.set(k, (m.get(k) || 0) + 1); });
      return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => [label(k), n]);
    };
    const block = (title, data, total) => `<div class="card"><h3>${esc(title)}</h3>
      ${data.length ? `<div class="mt-s">${data.map(([label, n]) => `<div class="rp-row"><span class="small">${esc(label)}</span><span class="rp-bar"><i style="width:${Math.max(3, Math.round((n / Math.max(...data.map((d) => d[1]))) * 100))}%"></i></span><b class="small">${n}</b><span class="tiny muted">${pct(n, total)}</span></div>`).join('')}</div>` : `<p class="small muted">—</p>`}</div>`;
    const months = count(list, (r) => r.received.slice(0, 7), (k) => k).sort((a, b) => a[0].localeCompare(b[0]));

    el.innerHTML = `
      <div class="page-head"><span class="kicker" lang="en"><span class="acc" data-hub="speakup">SpeakUp</span>Hub</span>
        <h1 class="page-title"><span class="l1">${t('rp.title')}</span></h1><p class="page-desc">${t('rp.sub')}</p></div>
      <div class="card mb no-print"><div class="row wrap" style="gap:10px;align-items:flex-end">
        <label class="field" style="margin:0"><span>${t('rp.period')}</span><select data-p>${['year', '12m', 'all', 'custom'].map((p) => `<option value="${p}" ${P.period === p ? 'selected' : ''}>${t('rp.p.' + p)}</option>`).join('')}</select></label>
        ${P.period === 'custom' ? `<label class="field" style="margin:0"><span>${t('rp.from')}</span><input type="date" data-from value="${esc(P.from)}"></label><label class="field" style="margin:0"><span>${t('rp.to')}</span><input type="date" data-to value="${esc(P.to)}"></label>` : ''}
        <div class="spacer"></div>
        <button class="btn sm accent" data-csv>${icon('download', 's')}${t('rp.csv')}</button>
        <button class="btn sm accent" data-print>${icon('print', 's')}${t('rp.print')}</button>
      </div><p class="tiny muted mt-s">${esc(from === '0000-01-01' ? '' : from)} – ${esc(to === '9999-12-31' ? '' : to)}${canDo('boardcases') ? '' : ' · ' + t('rp.noteProt')}</p></div>
      <div class="grid g4 mb">${tiles.map(([label, v]) => `<div class="card stat"><b>${esc(String(v))}</b><span>${esc(label)}</span></div>`).join('')}</div>
      ${list.length ? `<div class="grid g2">
        ${block(t('rp.by.company'), count(list, 'company', companyName), list.length)}
        ${block(t('rp.by.group'), count(list, 'group', (k) => t('grp.' + (k || 'none'))), list.length)}
        ${block(t('rp.by.channel'), count(list, 'channel', (k) => t('ch.' + k)), list.length)}
        ${block(t('rp.by.relation'), count(list, 'relation', (k) => (k ? t('su.rel.' + k) : t('rel.none'))), list.length)}
        ${block(t('rp.by.privacy'), count(list, 'privacy', (k) => t('priv.' + k)), list.length)}
        ${block(t('rp.by.outcome'), count(closed, 'outcome', (k) => t('out.' + k)), closed.length)}
        ${block(t('rp.by.month'), months, list.length)}
      </div>` : `<div class="card"><p class="muted small">${t('rp.none')}</p></div>`}`;

    el.querySelector('[data-p]').onchange = (e) => { P.period = e.target.value; draw(); };
    el.querySelector('[data-from]')?.addEventListener('change', (e) => { P.from = e.target.value; draw(); });
    el.querySelector('[data-to]')?.addEventListener('change', (e) => { P.to = e.target.value; draw(); });
    el.querySelector('[data-print]').onclick = () => window.print();
    el.querySelector('[data-csv]').onclick = () => {
      const cols = ['id', 'received', 'company', 'channel', 'relation', 'privacy', 'kind', 'violation', 'group', 'urgency', 'status', 'outcome', 'ackDays', 'closeDays', 'late', 'route', 'appeal'];
      const cell = (v) => { const x = v === null || v === undefined ? '' : String(v); return /[",;\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
      const csv = '﻿' + [cols.join(';'), ...list.map((r) => cols.map((c) => cell(c === 'company' ? companyName(r.company) : r[c])).join(';'))].join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = `speakuphub-rapor-${from === '0000-01-01' ? 'tum' : from}-${to === '9999-12-31' ? today : to}.csv`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
  }
  draw();
}
