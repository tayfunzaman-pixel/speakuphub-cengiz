// First-run data. Demo mode: the two users (password demo1234) and a few fictional (KURGUSAL) cases.
// Client mode (demoMode: false): the Etik ve Uyum Yöneticisi from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME and the
// Hukuk Müşaviri from LEGAL_EMAIL / LEGAL_PASSWORD / LEGAL_NAME (the Users page can never create or change that account,
// because it receives the protected channel).
import { hashPassword } from './auth.js';
import { sha256, canonical, appendAudit } from './evidence.js';
import { verbatimHash, logCase } from './speakup.js';

// cz-update-3 (Tayfun 24.11.2026): only two users.
const DEMO_USERS = [
  { id: 'u-cco', name: 'Burçe Demirdağ', email: 'burce.demirdag@demo.cengiz', role: 'cco', title: 'Etik ve Uyum Yöneticisi' },
  { id: 'u-legal', name: 'Jane Doe', email: 'jane.doe@demo.cengiz', role: 'legal', title: 'Hukuk Müşaviri' },
];

// Demo follow-up keys (printed in the README so the reporter side can be tried).
const DEMO_CASES = [
  { key: 'WB-2026-DEMO-KEYA-AAAA', days: 9, company: 'insaat', relation: 'contractor', privacy: 'anonymous', location: 'Şantiye, beton döküm alanı', ongoing: 'repeated', affected: 'many',
    summary: 'KURGUSAL DEMO KAYDI. Taşeron firmanın işçilerine iki aydır maaş ödenmediğini ve bazılarının sigortasız çalıştırıldığını biliyorum. Şantiye şefi konuyu biliyor ama kimseye söylememizi istedi. Puantaj kayıtları ile bordrolar birbirini tutmuyor.',
    supervisor: 'yes', supervisorRole: 'direct', supervisorInvolvement: 'silenced', violation: 'v24', urgency: 'medium', status: 'assessing', ack: true, read: ['u-cco'] },
  { key: 'WB-2026-DEMO-KEYB-BBBB', days: 3, company: 'toptan', relation: 'employee', privacy: 'confidential', reporter: 'KURGUSAL Kişi', contact: 'kurgusal@ornek.com', location: 'Genel müdürlük, ticaret masası', ongoing: 'ongoing', affected: 'unsure',
    summary: 'KURGUSAL DEMO KAYDI. Gün öncesi piyasasında bazı tekliflerin, başka bir şirketin çalışanıyla telefonda konuşulduktan sonra değiştirildiğini fark ettim. Konuşmalarda fiyat seviyelerinden söz edildiğini duydum.',
    supervisor: 'unsure', violation: '', urgency: 'medium', status: 'received' },
  { key: 'WB-2026-DEMO-KEYC-CCCC', days: 1, company: 'cayeli', relation: 'community', privacy: 'anonymous', location: 'Tesis çevresi, dere yatağı', ongoing: 'ongoing', affected: 'many',
    summary: 'KURGUSAL DEMO KAYDI. Son iki gündür tesisin altındaki derenin renginin değiştiğini ve balıkların öldüğünü görüyoruz. Gece saatlerinde bir borudan dereye su verildiğini gördüm. Fotoğrafını çektim.',
    violation: '', urgency: 'medium', status: 'received' },
  { key: 'WB-2026-DEMO-KEYD-DDDD', days: 40, company: 'etibakir', relation: 'employee', privacy: 'named', reporter: 'KURGUSAL Çalışan', contact: '0555 000 00 00', location: 'Satın alma birimi', ongoing: 'once', affected: 'one',
    summary: 'KURGUSAL DEMO KAYDI. Bir tedarikçi, ihaleyi kazanmaları hâlinde satın alma birimindeki bir yöneticiye tatil ayarlayacaklarını söyledi. Bunu bana bir toplantı sonrası anlattılar.',
    supervisor: 'no', violation: 'v07', urgency: 'high', status: 'closed', ack: true, read: ['u-cco'], outcome: 'partly' },
  // Sealed: about top management → only the Uyum Sorumlusu.
  { key: 'WB-2026-DEMO-KEYE-EEEE', days: 2, company: 'enerji', relation: 'employee', privacy: 'anonymous', location: 'Genel müdürlük', ongoing: 'repeated', affected: 'unsure',
    summary: 'KURGUSAL DEMO KAYDI. Genel müdür yardımcısının, yakınının sahibi olduğu bir firmaya teklif almadan danışmanlık işleri verdirdiğini biliyorum. Ödemeler her ay aynı tutarda yapılıyor.',
    supervisor: 'yes', supervisorRole: 'clevel', supervisorInvolvement: 'subject', violation: '', urgency: 'medium', status: 'received', sealed: true },
  // Protected: about the compliance team → only the Board recipient, numbered KK-.
  { key: 'WB-2026-DEMO-KEYF-FFFF', days: 4, company: 'holding', relation: 'employee', privacy: 'anonymous', location: 'Holding, uyum birimi', ongoing: 'once', affected: 'one', aboutFunction: 'yes',
    summary: 'KURGUSAL DEMO KAYDI. Geçen ay yaptığım bir bildirimin içeriğinin, uyum biriminden biri tarafından bildirdiğim yöneticiye anlatıldığını düşünüyorum. Yönetici ertesi gün konuyu bana açtı.',
    violation: '', urgency: 'medium', status: 'received', protected: true },
];

export async function ensureSeed(store, cfg, env = {}) {
  const meta = await store.get('meta', 'seed');
  if (meta) return;
  if (cfg.demoMode) {
    await seedDemo(store);
  } else {
    const email = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
    const pass = String(env.ADMIN_PASSWORD || '');
    if (!email || pass.length < 8) return; // nothing to sign in with yet; README explains the two settings
    await store.put('users', 'u-cco', { id: 'u-cco', name: String(env.ADMIN_NAME || 'Etik ve Uyum Yöneticisi').slice(0, 120), email, role: 'cco', title: 'Etik ve Uyum Yöneticisi', active: true, passwordHash: await hashPassword(pass) });
    const lEmail = String(env.LEGAL_EMAIL || '').trim().toLowerCase(), lPass = String(env.LEGAL_PASSWORD || '');
    if (lEmail && lPass.length >= 8 && lEmail !== email) {
      await store.put('users', 'u-legal', { id: 'u-legal', name: String(env.LEGAL_NAME || 'Hukuk Müşaviri').slice(0, 120), email: lEmail, role: 'legal', title: 'Hukuk Müşaviri', active: true, passwordHash: await hashPassword(lPass) });
    }
  }
  await store.put('meta', 'seed', { id: 'seed', at: new Date().toISOString(), demo: Boolean(cfg.demoMode) });
}

async function seedDemo(store) {
  const pw = await hashPassword('demo1234');
  for (const u of DEMO_USERS) await store.put('users', u.id, { ...u, active: true, passwordHash: pw });
  let n = 0, k = 0;
  for (const d of DEMO_CASES) {
    const id = d.protected ? 'KK-' + String(++k).padStart(3, '0') : 'WB-' + String(++n).padStart(3, '0');
    const received = new Date(Date.now() - d.days * 86400e3).toISOString();
    const later = (h) => new Date(Date.parse(received) + h * 3600e3).toISOString();
    const c = {
      id, kind: 'concern', privacy: d.privacy, receivedAt: received, updatedAt: received, relation: d.relation, company: d.company,
      incidentDate: received.slice(0, 10), incidentTime: '', location: d.location, summary: d.summary,
      supervisor: d.supervisor || '', supervisorRole: d.supervisorRole || '', aboutFunction: d.aboutFunction || '', supervisorInvolvement: d.supervisorInvolvement || '',
      ongoing: d.ongoing || '', affected: d.affected || '', adverse: '', adverseStart: '', responsible: '', originalCase: '',
      reporter: d.reporter || '', contact: d.contact || '', violation: d.violation, urgency: d.urgency, status: d.status, ackDate: d.ack ? later(30) : '',
      assignee: d.read?.[0] || '', readBy: (d.read || []).map((uid) => ({ userId: uid, name: DEMO_USERS.find((u) => u.id === uid).name, at: later(20) })),
      keyHash: await sha256('speakup:' + d.key), files: [], demo: true,
      ...(d.protected ? { protected: true } : {}), ...(d.sealed ? { sealed: true } : {}),
      timeline: [{ key: 'received', at: received }, ...(d.ack ? [{ key: 'acknowledged', at: later(30) }] : []), ...(d.status !== 'received' ? [{ key: 'assessing', at: later(20) }] : []), ...(d.status === 'closed' ? [{ key: 'closed', at: later(24 * 30) }] : [])],
      ...(d.violation ? { classifiedAt: later(22) } : {}),
      ...(d.status === 'closed' ? { outcome: d.outcome, closeReason: 'KURGUSAL: Görüşmeler ve e-posta kayıtları teklifin yapıldığını doğruladı; kabul edildiğine dair delil bulunmadı. Tedarikçi uyarıldı, yöneticiye eğitim verildi.', closedAt: later(24 * 30), closedBy: 'Burçe Demirdağ' } : {}),
    };
    c.verbatim = { hash: await verbatimHash(c), at: received, alg: 'sha256-canonical' };
    await store.put('cases', id, c);
    if (d.ack) {
      const m = { id: 'M-DEMO' + n, case: id, from: 'team', text: 'Bildiriminiz alındı ve uyum birimi tarafından değerlendiriliyor. Size buradan soru sorabiliriz; lütfen anahtarınızla ara ara kontrol edin. — Uyum Ekibi', files: [], at: later(30), by: d.read?.[0], byName: 'Uyum Ekibi' };
      m.hash = await sha256(canonical(m));
      await store.put('caseMessages', m.id, m);
    }
    await logCase(store, c, { action: 'speakup.received', detail: `${id} · demo`, ref: c.verbatim.hash });
  }
  await store.put('meta', 'caseSeq', { id: 'caseSeq', n });
  await store.put('meta', 'caseSeqKK', { id: 'caseSeqKK', n: k });
}

export async function resetDemo(store, cfg) {
  await store.clear();
  await ensureSeed(store, cfg);
}
