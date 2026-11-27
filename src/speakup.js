// SpeakUpHub, simplified for Cengiz Holding.
// Public side: report a concern, report retaliation, follow up with the key (anonymous two-way messages, files).
// Compliance side: one central holding case desk. Each case: the report as written (fingerprinted, never edited),
// classification, acknowledgement, messages to the reporter, internal notes, evidence, closing with a reason.
// No AI anywhere in this version.
// Two separate routes (cz-update-2, simplified from ComplyHub II):
//  sealed    – about top management or the Board: only users with 'sealed' (Etik ve Uyum Yöneticisi, Hukuk Müşaviri).
//  protected – about the Etik ve Uyum Yöneticisi or the compliance team (the reporter says so, or a compliance team
//              member's full name appears in the report): numbered KK-001…, seen only by the recipient ('boardcases',
//              the Hukuk Müşaviri since cz-update-3).
// cz-update-3: anyone on the staff whose full name appears in a report is excluded from that case (`excluded`).
//              The compliance team gets no list, count, badge or detail; the audit trail holds only neutral entries,
//              the case's own log is kept apart in `protectedLog`.
// cz-update-4 (EBRD/IFC gaps): reports received through other channels are recorded by staff (`channel`, POST
//   /cases/intake); the reporter can appeal the outcome once within 30 days (/public/speakup/appeal), a different person
//   decides the appeal where possible; /reports gives anonymised rows for the reports page.
import { sha256, sha256Bytes, canonical, appendAudit, fileHash } from './evidence.js';
import { can } from '../public/js/roles.js';
import { VIOLATION, LEVEL_HOURS, LEVELS, levelOf, levelRank } from '../public/js/violations.js';

const now = () => new Date().toISOString();
const H = 3600e3;
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
const rnd = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPH[b % 32]).join('');
const newKey = (p) => `${p}-${new Date().getFullYear()}-${rnd(4)}-${rnd(4)}-${rnd(4)}`;
const keyHash = (k) => sha256('speakup:' + String(k || '').trim().toUpperCase());
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const pick = (v, list, def = '') => (list.includes(v) ? v : def);

const SEALED_ROLES = ['clevel', 'board'];
export const STATUSES = ['received', 'assessing', 'investigating', 'closed'];
export const OUTCOMES = ['substantiated', 'partly', 'unsubstantiated', 'notCompliance', 'insufficient'];
const RELATIONS = ['employee', 'contractor', 'supplier', 'community', 'other'];
const TIMES = ['early', 'morning', 'afternoon', 'evening', 'offhours', 'unsure'];
const SUP_ROLES = ['direct', 'senior', 'clevel', 'hr', 'board', 'external'];
const INVOLVE = ['instructed', 'subject', 'witnessed', 'ignored', 'silenced', 'other'];
export const CHANNELS = ['phone', 'inperson', 'email', 'letter', 'box', 'manager', 'hr', 'other'];
const APPEAL_DAYS = 30;
const ADVERSE = ['dismissal', 'demotion', 'pay', 'shifts', 'threats', 'exclusion', 'reputation', 'other'];

// The report as the reporter wrote it. Fingerprinted at receipt; never changed afterwards.
export const VERBATIM_FIELDS = ['kind', 'privacy', 'relation', 'company', 'summary', 'incidentDate', 'incidentTime', 'location', 'supervisor', 'supervisorRole',
  'supervisorInvolvement', 'aboutFunction', 'ongoing', 'affected', 'adverse', 'adverseStart', 'responsible', 'originalCase', 'reporter', 'contact'];
const verbatimOf = (c) => ({ ...Object.fromEntries(VERBATIM_FIELDS.map((k) => [k, c[k] ?? ''])), ...(c.channel ? { channel: c.channel, receivedOn: c.receivedOn || '' } : {}), ...('involved' in c ? { involved: c.involved || '' } : {}) });
export const verbatimHash = (c) => sha256(canonical({ case: c.id, ...verbatimOf(c) }));

// Deadlines: acknowledgement 7 days, feedback 3 months, first review by urgency (24 h / 48 h / 7 days / 30 days).
export function deadlines(c) {
  const t0 = Date.parse(c.receivedOn ? c.receivedOn + 'T00:00:00Z' : c.receivedAt);
  const fb = new Date(t0); fb.setMonth(fb.getMonth() + 3);
  const h = LEVEL_HOURS[c.urgency];
  return { ackDue: new Date(t0 + 7 * 24 * H).toISOString(), feedbackDue: fb.toISOString(), reviewDue: h ? new Date(t0 + h * H).toISOString() : null };
}
export function slaState(c) {
  const d = deadlines(c), n = Date.now();
  if (c.status === 'closed') return { state: 'closed', ...d };
  // A reopened case under appeal: decision due within 30 days of the appeal.
  if (c.appeal && !c.appeal.decidedAt) {
    const appealDue = new Date(Date.parse(c.appeal.at) + APPEAL_DAYS * 24 * H).toISOString();
    return { state: n > Date.parse(appealDue) ? 'appealLate' : 'appeal', ...d, appealDue };
  }
  if (d.reviewDue && !c.classifiedAt && n > Date.parse(d.reviewDue)) return { state: 'reviewLate', ...d };
  if (!c.ackDate && n > Date.parse(d.ackDue)) return { state: 'ackLate', ...d };
  if (n > Date.parse(d.feedbackDue)) return { state: 'feedbackLate', ...d };
  if (!c.ackDate && n > Date.parse(d.ackDue) - 2 * 24 * H) return { state: 'ackSoon', ...d };
  return { state: 'ok', ...d };
}

// In-memory throttle for key guessing. Nothing about the caller is stored or logged.
const tries = new Map();
function throttled(ip) {
  const k = ip || 'all', t = Date.now();
  const e = (tries.get(k) || []).filter((x) => t - x < 15 * 60e3);
  tries.set(k, e);
  return e.length >= 20;
}
const failTry = (ip) => { const k = ip || 'all'; tries.set(k, [...(tries.get(k) || []), Date.now()]); };

async function nextCaseId(store, prefix = 'WB') {
  const key = prefix === 'WB' ? 'caseSeq' : 'caseSeq' + prefix;
  const m = (await store.get('meta', key)) || { id: key, n: 0 };
  m.n += 1;
  await store.put('meta', key, m);
  return prefix + '-' + String(m.n).padStart(3, '0');
}

// Who may see a case.
export const canSee = (me, c) => !(c.excluded || []).includes(me.id)
  && (c.protected ? can(me, 'boardcases') : c.sealed ? can(me, 'sealed') : can(me, 'cases'));
// Who may own a case.
const mayOwn = (u, c) => u.active !== false && canSee(u, c);

// A report is protected when the reporter says it is about the compliance function, or when the full name of an
// active compliance team member appears in it (plain text match, no AI).
const lc = (v) => String(v || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ');
function namedStaff(text, users) {
  const tx = lc(text);
  return users.filter((u) => u.active !== false && lc(u.name).trim().split(' ').length >= 2 && tx.includes(lc(u.name).trim()));
}

// Case events: ordinary cases go to the audit trail as usual; protected cases leave only a neutral entry there and
// keep their own log, which only the Board recipient reads.
export async function logCase(store, c, { userId = null, userName = 'SpeakUpHub', action, detail = '', ref = null }) {
  if (!c.protected) return appendAudit(store, { userId, userName, action, detail, ref });
  const at = now();
  const id = 'PL-' + rnd(12);
  await store.put('protectedLog', id, { id, case: c.id, at, userName, action, detail });
  return appendAudit(store, { userName: 'Korumalı kanal', action: 'protected.event', ref: await sha256(canonical({ id, case: c.id, action, at })) });
}
const stamp = (c, key) => ({ ...c, timeline: [...(c.timeline || []).filter((x) => x.key !== key), { key, at: now() }], updatedAt: now() });

async function saveFiles(store, caseId, files, from) {
  const out = [];
  for (const f of (Array.isArray(files) ? files : [])) {
    const data = String(f?.data || '');
    const size = Math.round((data.length * 3) / 4);
    if (!data || size > 10 * 1024 * 1024) continue;
    const id = 'F-' + rnd(10);
    const hash = await sha256Bytes(data);
    await store.put('caseFiles', id, { id, case: caseId, from, name: clip(f.name, 120) || 'dosya', type: clip(f.type, 80), size, hash, alg: 'sha256-file', data, at: now() });
    out.push({ id, name: clip(f.name, 120) || 'dosya', size, hash, from });
  }
  return out;
}

async function findByKey(store, key) {
  const h = await keyHash(key);
  return (await store.list('cases')).find((c) => c.keyHash === h) || null;
}

// What the reporter sees: stages and dates, messages, nothing about who handles the case.
async function reporterView(store, c) {
  const msgs = (await store.list('caseMessages')).filter((m) => m.case === c.id).sort((a, b) => a.at.localeCompare(b.at))
    .map((m) => ({ from: m.from, text: m.text, at: m.at, files: (m.files || []).map((f) => ({ name: f.name })) }));
  const d = deadlines(c);
  return { kind: c.kind, status: c.status, received: c.receivedAt.slice(0, 10), acknowledged: c.ackDate ? c.ackDate.slice(0, 10) : null,
    ackDue: d.ackDue.slice(0, 10), feedbackDue: d.feedbackDue.slice(0, 10), retaliationLinked: Boolean(c.retaliationCase), messages: msgs,
    timeline: (c.timeline || []).map((x) => ({ key: x.key, at: x.at.slice(0, 10) })),
    appealUntil: c.status === 'closed' && !c.appeal && c.closedAt ? new Date(Date.parse(c.closedAt) + APPEAL_DAYS * 24 * H).toISOString().slice(0, 10) : null,
    appealed: c.appeal ? c.appeal.at.slice(0, 10) : null, appealDecided: c.appeal?.decidedAt ? c.appeal.decidedAt.slice(0, 10) : null };
}

// Builds, fingerprints and stores a new case. Used by the public page and by staff recording a report that came in
// through another channel (phone, in person, e-mail, letter, box, manager, HR).
async function newCase(ctx, { body, kind, privacy, description, original = null, channel = '', receivedOn = '', intakeBy = null }) {
  const { store, cfg, users } = ctx;
  const companyIds = cfg.companies.map((x) => x.id);
  const aboutFunction = pick(body.aboutFunction, ['yes', 'no', 'unsure'], '');
  const supRole = pick(body.supervisorRole, SUP_ROLES, '');
  const named = namedStaff([body.description, body.location, body.responsible, body.involved].map((x) => clip(x, 8000)).join(' '), users);
  const excluded = [...new Set([...named.map((u) => u.id), ...(original?.excluded || [])])];
  const isProt = aboutFunction === 'yes' || Boolean(original?.protected) || named.some((u) => ['cco', 'co'].includes(u.role));
  const isSealed = !isProt && (SEALED_ROLES.includes(supRole) || Boolean(original?.sealed));
  const id = await nextCaseId(store, isProt ? 'KK' : 'WB');
  const key = newKey(kind === 'retaliation' ? 'RT' : 'WB');
  const at = now();
  let c = {
    id, kind, privacy, receivedAt: at, updatedAt: at, ...(channel ? { channel, receivedOn, intakeBy } : {}),
    relation: pick(body.relation, RELATIONS, ''),
    company: pick(body.company, [...companyIds, 'unsure'], original?.company || 'unsure'),
    incidentDate: clip(body.incidentDate, 10), incidentTime: pick(body.incidentTime, TIMES, ''),
    location: clip(body.location, 200), involved: clip(body.involved, 1000), summary: description,
    supervisor: pick(body.supervisor, ['yes', 'no', 'unsure'], ''), supervisorRole: supRole, aboutFunction,
    supervisorInvolvement: pick(body.supervisorInvolvement, INVOLVE, ''),
    ongoing: pick(body.ongoing, ['yes', 'no', 'unsure', 'once', 'ongoing', 'repeated'], ''), affected: pick(body.affected, ['one', 'few', 'many', 'unsure'], ''),
    adverse: kind === 'retaliation' ? pick(body.adverse, ADVERSE, 'other') : '', adverseStart: kind === 'retaliation' ? clip(body.adverseStart, 10) : '',
    responsible: kind === 'retaliation' ? clip(body.responsible, 300) : '', originalCase: original?.id || '',
    reporter: privacy === 'anonymous' ? '' : clip(body.name, 120), contact: privacy === 'anonymous' ? '' : clip(body.contact, 160),
    // Retaliation starts as Yüksek; everything else waits for the compliance team's classification (Orta until then).
    violation: kind === 'retaliation' ? 'v18' : '', urgency: kind === 'retaliation' ? 'high' : 'medium',
    status: 'received', ackDate: '', assignee: '', readBy: [], keyHash: await keyHash(key), files: [], timeline: [{ key: 'received', at }],
    ...(isProt ? { protected: true } : {}), ...(isSealed ? { sealed: true } : {}), ...(excluded.length ? { excluded } : {}),
  };
  c.files = await saveFiles(store, id, body.files, channel ? 'team' : 'reporter');
  c.verbatim = { hash: await verbatimHash(c), at, alg: 'sha256-canonical' };
  await store.put('cases', id, c);
  if (original) await store.put('cases', original.id, { ...original, retaliationCase: id, updatedAt: at });
  await logCase(store, c, { userId: intakeBy?.id || null, userName: intakeBy?.name || 'SpeakUpHub', action: channel ? 'speakup.intake' : kind === 'retaliation' ? 'speakup.retaliation' : 'speakup.received', detail: `${id} · ${channel ? 'kanal ' + channel + ' · ' : ''}${{ anonymous: 'anonim', confidential: 'gizli', named: 'kimlikli' }[privacy]}${c.sealed ? ' · mühürlü' : ''}`, ref: c.verbatim.hash });
  return { c, key };
}

// ── Public routes ──────────────────────────────────────────────────────
export async function handleSpeakupPublic(ctx, path, method) {
  const { store, body, cfg, ip, users } = ctx;

  if (path === '/public/speakup/info' && method === 'GET') {
    return { data: { client: cfg.clientName, companies: cfg.companies } };
  }

  if (path === '/public/speakup' && method === 'POST') {
    const kind = body.kind === 'retaliation' ? 'retaliation' : 'concern';
    const privacy = pick(body.privacy, ['anonymous', 'confidential', 'named'], 'anonymous');
    const description = clip(body.description, 8000);
    if (description.length < (kind === 'retaliation' ? 1 : 20)) return { status: 400, data: { error: 'description' } };
    if (privacy !== 'anonymous' && !clip(body.name, 120)) return { status: 400, data: { error: 'name' } };
    if (body.goodFaith !== true) return { status: 400, data: { error: 'goodFaith' } };
    let original = null;
    if (kind === 'retaliation') {
      if (throttled(ip)) return { status: 429, data: { error: 'throttled' } };
      original = await findByKey(store, body.originalKey);
      if (!original) { failTry(ip); return { status: 404, data: { error: 'original_not_found' } }; }
    }
    const { c, key } = await newCase(ctx, { body, kind, privacy, description, original });
    const d = deadlines(c);
    return { data: { key, ackDue: d.ackDue.slice(0, 10), feedbackDue: d.feedbackDue.slice(0, 10) } };
  }

  if (path === '/public/speakup/open' && method === 'POST') {
    if (throttled(ip)) return { status: 429, data: { error: 'throttled' } };
    const c = await findByKey(store, body.key);
    if (!c) { failTry(ip); return { status: 404, data: { error: 'not_found' } }; }
    return { data: await reporterView(store, c) };
  }

  // One file per request, so a report can carry any number of documents. Authorised by the key.
  if (path === '/public/speakup/file' && method === 'POST') {
    if (throttled(ip)) return { status: 429, data: { error: 'throttled' } };
    const c = await findByKey(store, body.key);
    if (!c) { failTry(ip); return { status: 404, data: { error: 'not_found' } }; }
    if (c.status === 'closed') return { status: 400, data: { error: 'closed' } };
    let msg = null;
    if (body.message) {
      msg = await store.get('caseMessages', String(body.message));
      if (!msg || msg.case !== c.id || msg.from !== 'reporter') return { status: 404, data: { error: 'message' } };
    }
    const [f] = await saveFiles(store, c.id, [body.file], 'reporter');
    if (!f) return { status: 400, data: { error: 'file' } };
    if (msg) await store.put('caseMessages', msg.id, { ...msg, files: [...(msg.files || []), f] });
    else await store.put('cases', c.id, { ...c, files: [...(c.files || []), f], updatedAt: now() });
    await logCase(store, c, { action: 'speakup.file', detail: `${c.id} · ${f.name}`, ref: f.hash });
    return { data: { file: f } };
  }

  // Appeal: once, within 30 days of closing. The case reopens; a different person decides where possible.
  if (path === '/public/speakup/appeal' && method === 'POST') {
    if (throttled(ip)) return { status: 429, data: { error: 'throttled' } };
    const c = await findByKey(store, body.key);
    if (!c) { failTry(ip); return { status: 404, data: { error: 'not_found' } }; }
    if (c.status !== 'closed') return { status: 400, data: { error: 'not_closed' } };
    if (c.appeal) return { status: 400, data: { error: 'appeal_used' } };
    if (!c.closedAt || Date.now() > Date.parse(c.closedAt) + APPEAL_DAYS * 24 * H) return { status: 400, data: { error: 'appeal_window' } };
    const text = clip(body.text, 4000);
    if (text.length < 20) return { status: 400, data: { error: 'appeal_short' } };
    const at = now();
    const m = { id: 'M-' + rnd(10), case: c.id, from: 'reporter', appeal: true, text, files: [], at };
    m.hash = await sha256(canonical(m));
    await store.put('caseMessages', m.id, m);
    const { outcome, closeReason, closedAt, closedBy, closedById, ...rest } = c;
    const upd = stamp({ ...rest, status: 'assessing', appeal: { at, messageId: m.id, hash: m.hash },
      prevClosure: { outcome, closeReason, closedAt, closedBy, closedById: closedById || '' }, lastReporterMsgAt: at, unreadReporter: true }, 'appealed');
    await store.put('cases', c.id, upd);
    await logCase(store, upd, { action: 'speakup.appeal', detail: `${c.id} · itiraz`, ref: m.hash });
    return { data: await reporterView(store, upd) };
  }

  if (path === '/public/speakup/message' && method === 'POST') {
    if (throttled(ip)) return { status: 429, data: { error: 'throttled' } };
    const c = await findByKey(store, body.key);
    if (!c) { failTry(ip); return { status: 404, data: { error: 'not_found' } }; }
    if (c.status === 'closed') return { status: 400, data: { error: 'closed' } };
    const text = clip(body.text, 4000);
    if (!text && !(Number(body.filesToFollow) > 0)) return { status: 400, data: { error: 'empty' } };
    const at = now();
    const m = { id: 'M-' + rnd(10), case: c.id, from: 'reporter', text, files: [], at };
    m.hash = await sha256(canonical(m));
    await store.put('caseMessages', m.id, m);
    await store.put('cases', c.id, { ...c, lastReporterMsgAt: at, unreadReporter: true, updatedAt: at });
    await logCase(store, c, { action: 'speakup.reporterMessage', detail: c.id, ref: m.hash });
    return { data: { ...(await reporterView(store, c)), messageId: m.id } };
  }
  return null;
}

// ── Case desk (holding compliance team) ───────────────────────────────
// Confidential reports: only the Uyum Sorumlusu sees the reporter's name and contact.
// In the protected channel the Board recipient takes the Uyum Sorumlusu's place.
const showReporter = (me, c) => c.privacy === 'named' || (c.privacy === 'confidential' && can(me, c.protected ? 'boardcases' : 'admin'));
const deskView = (me, c) => {
  const { keyHash: _k, ...rest } = c;
  const out = showReporter(me, c) ? rest : { ...rest, reporter: c.reporter ? '•••' : '', contact: c.contact ? '•••' : '' };
  return { ...out, companyNow: c.companyFixed || c.company, sla: slaState(c) };
};

export async function handleCases(ctx, path, method) {
  const { store, body, me, users } = ctx;

  if (path === '/cases' && method === 'GET') {
    const list = (await store.list('cases')).filter((c) => canSee(me, c)).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    return { data: { cases: list.map((c) => { const v = deskView(me, c); delete v.summary; return { ...v, excerpt: c.summary.slice(0, 160) }; }) } };
  }

  // A report received through another channel, recorded by a team member. Same routing rules as the public page.
  if (path === '/cases/intake' && method === 'POST') {
    const channel = pick(body.channel, CHANNELS, '');
    if (!channel) return { status: 400, data: { error: 'channel' } };
    const privacy = pick(body.privacy, ['anonymous', 'confidential', 'named'], 'anonymous');
    const description = clip(body.description, 8000);
    if (description.length < 20) return { status: 400, data: { error: 'description' } };
    if (privacy !== 'anonymous' && !clip(body.name, 120)) return { status: 400, data: { error: 'name' } };
    const today = now().slice(0, 10);
    const receivedOn = /^\d{4}-\d{2}-\d{2}$/.test(String(body.receivedOn || '')) && body.receivedOn <= today ? body.receivedOn : today;
    const { c, key } = await newCase(ctx, { body, kind: 'concern', privacy, description, channel, receivedOn, intakeBy: { id: me.id, name: me.name } });
    const visible = canSee(me, c);
    return { data: { key, id: visible ? c.id : null, route: c.protected ? 'protected' : c.sealed ? 'sealed' : '' } };
  }

  // Rows for the reports page: no names, contacts or report text; only cases this user may see.
  if (path === '/reports' && method === 'GET') {
    const days = (a, b) => (a && b ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / (24 * H) * 10) / 10) : null);
    const rows = (await store.list('cases')).filter((c) => canSee(me, c)).map((c) => {
      const start = c.receivedOn ? c.receivedOn + 'T00:00:00Z' : c.receivedAt;
      return { id: c.id, received: start.slice(0, 10), company: c.companyFixed || c.company, channel: c.channel || 'web', relation: c.relation || '',
        privacy: c.privacy, kind: c.kind, violation: c.violation || '', group: VIOLATION[c.violation]?.group || '', urgency: c.urgency, status: c.status,
        outcome: c.outcome || '', ackDays: days(start, c.ackDate), closeDays: c.status === 'closed' ? days(start, c.closedAt) : null,
        late: ['ackLate', 'reviewLate', 'feedbackLate', 'appealLate'].includes(slaState(c).state), route: c.protected ? 'protected' : c.sealed ? 'sealed' : '',
        appeal: c.appeal ? (c.appeal.decidedAt ? 'decided' : 'open') : '', retaliation: c.kind === 'retaliation' };
    }).sort((a, b) => a.received.localeCompare(b.received));
    await appendAudit(store, { userId: me.id, userName: me.name, action: 'reports.view', detail: `${rows.length} kayıt` });
    return { data: { rows } };
  }

  const fm = path.match(/^\/files\/([\w-]+)$/);
  if (fm && method === 'GET') {
    const f = await store.get('caseFiles', fm[1]);
    const fc = f && (await store.get('cases', f.case));
    if (!f || !fc || !canSee(me, fc)) return { status: 404, data: { error: 'not_found' } };
    await logCase(store, fc, { userId: me.id, userName: me.name, action: 'case.fileOpen', detail: `${f.case} · ${f.name}`, ref: f.hash });
    return { data: { name: f.name, type: f.type, data: f.data } };
  }

  const m = path.match(/^\/cases\/([\w-]+)(?:\/(\w+))?$/);
  if (!m) return null;
  const c = await store.get('cases', m[1]);
  if (!c || !canSee(me, c)) return { status: 404, data: { error: 'not_found' } }; // never reveals that a case exists
  const act = m[2] || '';
  const audit = (action, detail, ref = null) => logCase(store, c, { userId: me.id, userName: me.name, action, detail, ref });

  if (!act && method === 'GET') {
    const messages = (await store.list('caseMessages')).filter((x) => x.case === c.id).sort((a, b) => a.at.localeCompare(b.at));
    const notes = (await store.list('caseNotes')).filter((x) => x.case === c.id).sort((a, b) => a.at.localeCompare(b.at));
    const files = (await store.list('caseFiles')).filter((x) => x.case === c.id).map(({ data, ...f }) => f).sort((a, b) => a.at.localeCompare(b.at));
    const trail = c.protected
      ? (await store.list('protectedLog')).filter((r) => r.case === c.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100)
      : (await store.list('audit')).filter((r) => String(r.detail || '').startsWith(c.id)).sort((a, b) => b.seq - a.seq).slice(0, 100);
    if (c.unreadReporter) await store.put('cases', c.id, { ...c, unreadReporter: false });
    return { data: { case: deskView(me, c), messages, notes, files, trail } };
  }

  // "I read the original": logged per person. Classification and closing need it.
  if (act === 'read' && method === 'POST') {
    let upd = c;
    if (!(c.readBy || []).some((r) => r.userId === me.id)) upd = { ...upd, readBy: [...(c.readBy || []), { userId: me.id, name: me.name, at: now() }] };
    if (upd.status === 'received') upd = stamp({ ...upd, status: 'assessing' }, 'assessing');
    await store.put('cases', c.id, upd);
    await audit('case.read', c.id, c.verbatim?.hash);
    return { data: { ok: true } };
  }
  const hasRead = (c.readBy || []).some((r) => r.userId === me.id);
  if (c.status === 'closed' && act !== 'verify') return { status: 400, data: { error: 'closed' } };

  // Classification: type, urgency (never below the type's level), company correction, owner, stage.
  if (!act && method === 'PUT') {
    if (!hasRead) return { status: 400, data: { error: 'read_first' } };
    const upd = { ...c };
    const changes = [];
    if (body.violation !== undefined) {
      if (body.violation && !VIOLATION[body.violation]) return { status: 400, data: { error: 'invalid' } };
      if (body.violation !== c.violation) { upd.violation = body.violation; changes.push('tür ' + (body.violation || '—')); }
      if (body.violation && !upd.classifiedAt) upd.classifiedAt = now();
    }
    if (body.urgency !== undefined) {
      if (!LEVELS.includes(body.urgency)) return { status: 400, data: { error: 'invalid' } };
      const floor = upd.violation ? levelOf(upd.violation) : 'low';
      if (levelRank(body.urgency) < levelRank(floor)) return { status: 400, data: { error: 'urgency_floor' } };
      if (body.urgency !== c.urgency) { upd.urgency = body.urgency; changes.push('aciliyet ' + body.urgency); }
    } else if (upd.violation && levelRank(upd.urgency) < levelRank(levelOf(upd.violation))) {
      upd.urgency = levelOf(upd.violation); changes.push('aciliyet ' + upd.urgency);
    }
    // The company the reporter chose stays in the report as written; a correction is kept beside it.
    if (body.company !== undefined && body.company !== (c.companyFixed || c.company)) {
      if (![...ctx.cfg.companies.map((x) => x.id), 'unsure'].includes(body.company)) return { status: 400, data: { error: 'invalid' } };
      upd.companyFixed = body.company === c.company ? '' : body.company; changes.push('şirket ' + body.company);
    }
    if (body.assignee !== undefined && body.assignee !== c.assignee) {
      if (body.assignee && !users.some((u) => u.id === body.assignee && mayOwn(u, c))) return { status: 400, data: { error: 'invalid' } };
      upd.assignee = body.assignee; changes.push('sorumlu ' + (users.find((u) => u.id === body.assignee)?.name || '—'));
    }
    let out = upd;
    if (body.status && body.status !== c.status) {
      if (!['assessing', 'investigating'].includes(body.status)) return { status: 400, data: { error: 'invalid' } };
      out = stamp({ ...upd, status: body.status }, body.status); changes.push('aşama ' + body.status);
    }
    if (!changes.length) return { data: { ok: true } };
    await store.put('cases', c.id, { ...out, updatedAt: now() });
    await audit('case.update', `${c.id} · ${changes.join(', ')}`);
    return { data: { ok: true } };
  }

  const post = async (from, text, files = []) => {
    const msg = { id: 'M-' + rnd(10), case: c.id, from, text, files, at: now(), by: me.id, byName: me.name };
    msg.hash = await sha256(canonical({ ...msg }));
    await store.put('caseMessages', msg.id, msg);
    return msg;
  };

  // Acknowledgement to the reporter (due within 7 days): a standard message plus the date.
  if (act === 'ack' && method === 'POST') {
    if (c.ackDate) return { status: 400, data: { error: 'already' } };
    const text = clip(body.text, 4000) || (ctx.lang === 'en'
      ? 'Your report has been received and is being reviewed by the compliance team. We may ask you questions here; please check back with your key. — Compliance Team'
      : 'Bildiriminiz alındı ve uyum birimi tarafından değerlendiriliyor. Size buradan soru sorabiliriz; lütfen anahtarınızla ara ara kontrol edin. — Uyum Ekibi');
    await post('team', text);
    let upd = stamp({ ...c, ackDate: now() }, 'acknowledged');
    if (upd.status === 'received') upd = stamp({ ...upd, status: 'assessing' }, 'assessing');
    await store.put('cases', c.id, upd);
    await audit('case.ack', c.id);
    return { data: { ok: true } };
  }

  if (act === 'message' && method === 'POST') {
    const text = clip(body.text, 4000);
    if (!text) return { status: 400, data: { error: 'empty' } };
    const msg = await post('team', text);
    await store.put('cases', c.id, { ...c, lastTeamMsgAt: msg.at, updatedAt: msg.at });
    await audit('case.message', c.id, msg.hash);
    return { data: { ok: true } };
  }

  // Internal notes: numbered, fingerprinted, never edited or deleted. Not visible to the reporter.
  if (act === 'note' && method === 'POST') {
    const text = clip(body.text, 4000);
    if (!text) return { status: 400, data: { error: 'empty' } };
    const n = (await store.list('caseNotes')).filter((x) => x.case === c.id).length + 1;
    const note = { id: `${c.id}-N${String(n).padStart(2, '0')}`, case: c.id, text, by: me.id, byName: me.name, at: now() };
    note.hash = await sha256(canonical(note));
    await store.put('caseNotes', note.id, note);
    await audit('case.note', `${c.id} · ${note.id}`, note.hash);
    return { data: { ok: true, id: note.id } };
  }

  // Evidence added by the team (one file per request).
  if (act === 'file' && method === 'POST') {
    const [f] = await saveFiles(store, c.id, [body.file], 'team');
    if (!f) return { status: 400, data: { error: 'file' } };
    await audit('case.evidence', `${c.id} · ${f.name}`, f.hash);
    return { data: { ok: true, file: f } };
  }

  // Closing: an outcome, an internal reason and the message the reporter will read.
  if (act === 'close' && method === 'POST') {
    if (!hasRead) return { status: 400, data: { error: 'read_first' } };
    if (!OUTCOMES.includes(body.outcome)) return { status: 400, data: { error: 'invalid' } };
    const reason = clip(body.reason, 4000), toReporter = clip(body.toReporter, 4000);
    if (reason.length < 10 || toReporter.length < 10) return { status: 400, data: { error: 'reason_short' } };
    if (!c.violation) return { status: 400, data: { error: 'classify_first' } };
    let appeal = c.appeal;
    if (appeal && !appeal.decidedAt) {
      // The appeal goes to someone other than the person who closed the case, unless nobody else may see it.
      const prev = c.prevClosure || {};
      const isPrev = (u) => (prev.closedById ? u.id === prev.closedById : u.name === prev.closedBy);
      const others = users.filter((u) => mayOwn(u, c) && !isPrev(u));
      if (isPrev(me) && others.length) return { status: 403, data: { error: 'appeal_same' } };
      appeal = { ...appeal, decidedAt: now(), decidedBy: me.name, outcome: body.outcome };
    }
    await post('team', toReporter);
    const upd = stamp({ ...c, status: 'closed', outcome: body.outcome, closeReason: reason, closedAt: now(), closedBy: me.name, closedById: me.id, ...(appeal ? { appeal } : {}) }, 'closed');
    await store.put('cases', c.id, upd);
    await audit(c.appeal && !c.appeal.decidedAt ? 'case.appealDecided' : 'case.close', `${c.id} · ${body.outcome}`);
    return { data: { ok: true } };
  }

  // Integrity check: the report as written and every file against their fingerprints.
  if (act === 'verify' && method === 'GET') {
    const reportOk = c.verbatim ? (await verbatimHash(c)) === c.verbatim.hash : false;
    const files = (await store.list('caseFiles')).filter((x) => x.case === c.id);
    const bad = [];
    for (const f of files) if ((await fileHash(f)) !== f.hash) bad.push(f.name);
    await audit('case.verify', `${c.id} · ${reportOk && !bad.length ? 'ok' : 'FAIL'}`);
    return { data: { reportOk, files: files.length, badFiles: bad } };
  }

  return null;
}
