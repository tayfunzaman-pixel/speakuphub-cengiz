// Group-wide violation types for Cengiz Holding (energy, electricity trading, power generation,
// construction, mining and metals). DRAFT: to be approved by Tayfun Zaman before client use.
//
// The reporter never chooses the type or the urgency. The compliance team picks the type on the
// case page; the urgency starts at the type's level and can be raised, never lowered below it.
// Levels: critical "Acil" 24 h, high "Yüksek" 48 h, medium "Orta" 7 days, low "Düşük" 30 days
// (first review). Acknowledgement to the reporter is due within 7 days at every level.

export const LEVELS = ['low', 'medium', 'high', 'critical'];
export const LEVEL_HOURS = { critical: 24, high: 48, medium: 168, low: 720 };

const V = (id, level, group, tr, en) => ({ id, level, group, tr, en });

export const VIOLATIONS = [
  // ── Acil (24 saat)
  V('v01', 'critical', 'safety', 'Can güvenliğini tehdit eden yakın tehlike (saha, ocak, tesis, şantiye)', 'Imminent danger to life (site, mine, plant, construction site)'),
  V('v02', 'critical', 'safety', 'İş kazasının veya ramak kala olayının gizlenmesi', 'Concealing a work accident or near miss'),
  V('v03', 'critical', 'harassment', 'Şiddet, tehdit veya silah', 'Violence, threats or weapons'),
  V('v04', 'critical', 'environment', 'Ciddi çevre kirliliği (kimyasal sızıntı, atık barajı, zehirli atık)', 'Serious pollution (chemical leak, tailings dam, toxic waste)'),
  V('v05', 'critical', 'integrity', 'Delillerin veya kayıtların yok edilmesi', 'Destroying evidence or records'),
  // ── Yüksek (48 saat)
  V('v06', 'high', 'bribery', 'Kamu görevlisine rüşvet veya menfaat sağlama', 'Bribery of or benefit to a public official'),
  V('v07', 'high', 'bribery', 'Özel sektörde rüşvet veya gizli komisyon', 'Private-sector bribery or kickbacks'),
  V('v08', 'high', 'bribery', 'Ruhsat, izin, ÇED veya resmî denetimde usulsüzlük', 'Irregularity in licences, permits, EIA or official inspections'),
  V('v09', 'high', 'fraud', 'Kayıtlarda, raporlarda veya ölçümlerde sahtecilik', 'Falsified records, reports or measurements'),
  V('v10', 'high', 'fraud', 'Vergi ihlali', 'Tax breach'),
  V('v11', 'high', 'fraud', 'Dolandırıcılık, zimmet veya örtülü ödeme', 'Fraud, embezzlement or hidden payments'),
  V('v12', 'high', 'procurement', 'İhaleye fesat veya satın almada usulsüzlük', 'Bid rigging or procurement irregularity'),
  V('v13', 'high', 'competition', 'Rekabet ihlali (fiyat anlaşması, pazar paylaşımı, ihale danışıklığı)', 'Competition breach (price fixing, market sharing, collusive tendering)'),
  V('v14', 'high', 'market', 'Enerji piyasasında manipülasyon veya içeriden bilginin kötüye kullanımı', 'Energy market manipulation or misuse of inside information'),
  V('v15', 'high', 'financial', 'Kara para aklama veya yaptırım ihlali', 'Money laundering or sanctions breach'),
  V('v16', 'high', 'harassment', 'Cinsel taciz', 'Sexual harassment'),
  V('v17', 'high', 'labor', 'Çocuk işçi veya zorla çalıştırma', 'Child labour or forced labour'),
  V('v18', 'high', 'integrity', 'Bildirimde bulunan kişiye misilleme', 'Retaliation against a reporter'),
  V('v19', 'high', 'data', 'Kişisel veri ihlali', 'Personal data breach'),
  // ── Orta (7 gün)
  V('v20', 'medium', 'conflict', 'Çıkar çatışması', 'Conflict of interest'),
  V('v21', 'medium', 'bribery', 'Hediye ve ağırlama kurallarının ihlali', 'Breach of gift and hospitality rules'),
  V('v22', 'medium', 'assets', 'Şirket varlıklarının kötüye kullanımı veya hırsızlık (yakıt, malzeme, ekipman)', 'Misuse or theft of company assets (fuel, materials, equipment)'),
  V('v23', 'medium', 'harassment', 'Mobbing veya ayrımcılık', 'Bullying or discrimination'),
  V('v24', 'medium', 'labor', 'Taşeron veya yüklenici çalışanlarının hak ihlali (ücret, SGK, çalışma süresi)', 'Breach of subcontractor workers’ rights (wages, social security, hours)'),
  V('v25', 'medium', 'safety', 'İSG kurallarına aykırılık (KKD, eğitim, izin sistemi)', 'Breach of OHS rules (PPE, training, permit-to-work)'),
  V('v26', 'medium', 'environment', 'Çevre izni şartlarına aykırılık (emisyon, deşarj, atık yönetimi)', 'Breach of environmental permit conditions (emissions, discharge, waste)'),
  V('v27', 'medium', 'community', 'Yerel halk veya arazi ile ilgili usulsüzlük (kamulaştırma, erişim, su kaynakları)', 'Irregularity affecting local communities or land (expropriation, access, water)'),
  V('v28', 'medium', 'data', 'Bilgi güvenliği ihlali', 'Information security breach'),
  // ── Düşük (30 gün)
  V('v29', 'low', 'policy', 'Şirket politikası veya prosedürüne diğer aykırılıklar', 'Other breaches of company policy or procedure'),
  V('v30', 'low', 'labor', 'Çalışma koşullarına ilişkin şikâyet', 'Complaint about working conditions'),
  V('v31', 'low', 'other', 'Diğer', 'Other'),
];

export const VIOLATION = Object.fromEntries(VIOLATIONS.map((v) => [v.id, v]));
export const levelOf = (id) => VIOLATION[id]?.level || 'low';
export const levelRank = (l) => LEVELS.indexOf(l);
