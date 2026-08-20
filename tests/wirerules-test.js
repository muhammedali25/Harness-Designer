/* Kablo tipi tutarlılık kuralları testi (DOM'suz)
 *
 * Kapsam: core/wirerules.js
 *   · her kablo tipi için geçerli / geçersiz birleşimler
 *   · katalogdan (data/cables.js) gelen kabloda kilitli alanlar
 *   · büküm grubu türetmesiyle (v2.7.0) çelişmeme
 *   · bozuk / eksik veride çökmeme
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');

const sandbox = {
  console,
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const load = (rel) => {
  const src = fs.readFileSync(path.join(R, rel), 'utf8');
  vm.runInContext(src, sandbox, { filename: rel });
};

['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js',
  'data/wirespec.js', 'data/cables.js', 'core/wirerules.js'].forEach(load);

const { HSchema, HCables, HWireRules } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, msg) {
  if (a !== b) throw new Error((msg || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a));
}
function ok(v, msg) { if (!v) throw new Error(msg || 'false bekleniyordu true'); }
function has(list, fn, msg) { if (!list.some(fn)) throw new Error(msg || 'aranan kayıt yok'); }
function no(list, fn, msg) { if (list.some(fn)) throw new Error(msg || 'olmaması gereken kayıt var'); }

/* Türkçe metin denetimi: gerekçeler Türkçe olmalı. */
function trText(s, msg) {
  ok(typeof s === 'string' && s.trim().length > 10, (msg || '') + ' metin boş');
}

/* --- Küçük kurulum yardımcıları --- */
function base() {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4 });
  return { s, j1, j2 };
}
function wire(s, j1, j2, i, opts) {
  return HSchema.addWire(s, Object.assign({
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[i].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[i].id }
  }, opts || {}));
}
function issuesOf(state, w, field) {
  return HWireRules.validate(state, w).issues.filter((i) => !field || i.field === field);
}

/* ================================================================== */
console.log('\n=== Kural tablosu ===');

t('kural tablosu HSchema.CABLE_TYPES ile birebir örtüşüyor', () => {
  const problems = HWireRules.checkAgainstSchema();
  eq(problems.length, 0, problems.join(' | '));
});

t('her tip için kural kaydı var ve Türkçe açıklaması dolu', () => {
  HSchema.CABLE_TYPES.forEach((ct) => {
    const r = HWireRules.typeRule(ct.id);
    ok(r, ct.id + ' için kural yok');
    trText(r.note, ct.id + ' açıklaması:');
    ok(r.conductors >= 1, ct.id + ' iletken sayısı geçersiz');
  });
});

t('elle seçilebilen tipler yalnızca TEK iletkenli olanlar', () => {
  const sel = HWireRules.selectableTypes().map((r) => r.id).sort();
  eq(sel.join(','), ['coax', 'shielded-single', 'single'].sort().join(','));
  HWireRules.selectableTypes().forEach((r) => eq(r.conductors, 1, r.id + ':'));
});

t('describe Türkçe ve iletken sayısını içeriyor', () => {
  const d = HWireRules.describe('stp');
  trText(d, 'stp açıklaması:');
  ok(d.indexOf('2 iletken') >= 0, 'iletken sayısı yok: ' + d);
  ok(d.indexOf('ekranlı') >= 0, 'ekran bilgisi yok: ' + d);
});

/* ================================================================== */
console.log('\n=== Tek damara çok iletkenli tip verilemez (asıl şikâyet) ===');

t('bağımsız damarda bükümlü çift seçeneği KİLİTLİ ve gerekçesi var', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  const opts = HWireRules.typeOptions(s, w);
  const tp = opts.find((o) => o.id === 'twisted-pair');
  eq(tp.allowed, false);
  trText(tp.reason, 'gerekçe:');
  ok(tp.reason.indexOf('Bükümlü Çift Yap') >= 0, 'doğru yol gösterilmemiş: ' + tp.reason);
});

t('tüm çok iletkenli tipler bağımsız damarda kilitli, tek iletkenliler açık', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  HWireRules.typeOptions(s, w).forEach((o) => {
    const r = HWireRules.typeRule(o.id);
    eq(o.allowed, r.conductors === 1, o.id + ' izin durumu:');
  });
});

t('applyType çok iletkenli tipi REDDEDER ve veriyi değiştirmez', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  const res = HWireRules.applyType(s, w, 'twisted-pair');
  eq(res.ok, false);
  eq(w.cableType, 'single', 'tip değişti:');
  trText(res.reason, 'red gerekçesi:');
});

t('validate: bağımsız damarda bükümlü çift HATA üretir', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'twisted-pair' });
  const v = HWireRules.validate(s, w);
  eq(v.ok, false);
  has(v.issues, (i) => i.field === 'cableType' && i.severity === 'error', 'tip hatası yok');
});

t('ribbon / multicore / ekranlı üçlü de tek damara verilemez', () => {
  ['ribbon', 'multicore', 'shielded-multicore', 'twisted-triple', 'shielded-triple', 'stp']
    .forEach((id) => {
      const { s, j1, j2 } = base();
      const w = wire(s, j1, j2, 0, { cableType: id });
      eq(HWireRules.validate(s, w).ok, false, id + ' geçerli sayıldı:');
      eq(HWireRules.isTypeAllowed(s, w, id), false, id + ' seçilebilir görünüyor:');
    });
});

t('tek iletkenli tipler arasında geçiş serbest', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single', color: { base: 'RD', stripe: '' } });
  ['shielded-single', 'coax', 'single'].forEach((id) => {
    const res = HWireRules.applyType(s, w, id);
    eq(res.ok, true, id + ' reddedildi: ' + res.reason);
    eq(w.cableType, id);
  });
});

/* ================================================================== */
console.log('\n=== Ekran türetmesi ===');

t('ekranlı tek damarda ekran bayrağı TÜRETİLİR', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  eq(HWireRules.fieldState(s, w, 'shielded').value, false);
  HWireRules.applyType(s, w, 'shielded-single');
  eq(w.shielded, true, 'ekran açılmadı:');
  eq(HWireRules.fieldState(s, w, 'shielded').mode, 'derived');
});

t('ekran alanı hiçbir zaman elle düzenlenebilir değil', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  eq(HWireRules.fieldState(s, w, 'shielded').mode, 'derived');
  eq(HWireRules.fieldState(s, w, 'twisted').mode, 'derived');
});

t('ekransız kabloda elle konmuş ekran işareti HATA, normalize temizler', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single', shielded: true });
  has(issuesOf(s, w, 'shielded'), (i) => i.severity === 'error', 'ekran hatası yok');
  const res = HWireRules.normalize(s, w);
  eq(w.shielded, false, 'ekran temizlenmedi:');
  has(res.changes, (c) => c.field === 'shielded', 'değişiklik raporlanmadı');
  eq(issuesOf(s, w, 'shielded').length, 0);
});

t('ortak ekranlı grup üyeliği ekranı türetir', () => {
  const { s, j1, j2 } = base();
  const a = wire(s, j1, j2, 0, { cableType: 'single' });
  const b = wire(s, j1, j2, 1, { cableType: 'single' });
  HSchema.addWireGroup(s, { type: 'shielded-group', wireIds: [a.id, b.id] });
  eq(HWireRules.fieldState(s, a, 'shielded').value, true, 'grup ekranı türetilmedi:');
  HWireRules.normalize(s, a);
  eq(a.shielded, true);
  /* Tip hâlâ "Tek Damar" — ekran grubun, damarın değil; bu ÇELİŞKİ DEĞİLDİR. */
  eq(a.cableType, 'single');
  eq(HWireRules.validate(s, a).ok, true, HWireRules.validate(s, a).issues.map((i) => i.tr).join(' | '));
});

t('koaksiyelde ekran kaldırılamaz (eş tip yok)', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'coax' });
  const sw = HWireRules.shieldToggleTarget(s, w);
  eq(sw.ok, false);
  eq(sw.typeId, null);
  trText(sw.reason, 'gerekçe:');
});

t('tek damar <-> ekranlı tek damar geçişi tanımlı', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  eq(HWireRules.shieldToggleTarget(s, w).typeId, 'shielded-single');
  HWireRules.applyType(s, w, 'shielded-single');
  eq(HWireRules.shieldToggleTarget(s, w).typeId, 'single');
});

t('koaksiyelde renk alanı DIŞ KILIF anlamında ipucu taşır', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'coax', color: { base: 'BK', stripe: '' } });
  const st = HWireRules.fieldState(s, w, 'color');
  eq(st.mode, 'edit');
  ok(st.hint.indexOf('KILIF') >= 0, 'kılıf ipucu yok: ' + st.hint);
});

/* ================================================================== */
console.log('\n=== Ekran sonlandırma ve kılıf ===');

t('ekransız damarda ekran sonlandırma alanı GİZLİ', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  eq(HWireRules.fieldState(s, w, 'shieldTermination').mode, 'hidden');
});

t('ekranlı damarda ekran sonlandırma alanı açık ve zorunlu', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'shielded-single' });
  const st = HWireRules.fieldState(s, w, 'shieldTermination');
  eq(st.mode, 'edit');
  eq(st.required, true);
  has(issuesOf(s, w, 'shieldTermination'), (i) => i.severity === 'warn', 'boş sonlandırma uyarısı yok');
});

t('ekransız damarda dolu kalmış ekran sonlandırma uyarılır ve temizlenir', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'shielded-single', shieldTermination: 'J1 gövdesi' });
  HWireRules.applyType(s, w, 'single');
  eq(w.shieldTermination, '', 'ekran sonlandırma temizlenmedi:');
  eq(w.shielded, false);
});

t('EMI ekran örgüsü kılıfı ekransız damarda uyarı üretir', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single', sleeveType: 'emi-braid' });
  has(issuesOf(s, w, 'sleeveType'), (i) => i.severity === 'warn', 'EMI uyarısı yok');
  HWireRules.applyType(s, w, 'shielded-single');
  eq(issuesOf(s, w, 'sleeveType').length, 0, 'ekranlı yapılınca uyarı kalkmadı');
});

/* ================================================================== */
console.log('\n=== Büküm: v2.7.0 türetmesiyle çelişmeme ===');

t('büküm grubu kurulunca damar bükümlü sayılır', () => {
  const { s, j1, j2 } = base();
  const a = wire(s, j1, j2, 0, { cableType: 'single' });
  const b = wire(s, j1, j2, 1, { cableType: 'single' });
  eq(HWireRules.fieldState(s, a, 'twisted').value, false);
  HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [a.id, b.id], twistPerMeter: '12 tur/m' });
  eq(HWireRules.fieldState(s, a, 'twisted').value, true);
  eq(a.twisted, true, 'HSchema türetmesi çalışmadı:');
});

t('normalize, HSchema.refreshWireTwist ile AYNI sonucu verir (çelişmez)', () => {
  const { s, j1, j2 } = base();
  const a = wire(s, j1, j2, 0, { cableType: 'single' });
  const b = wire(s, j1, j2, 1, { cableType: 'single' });
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [a.id, b.id], twistPerMeter: '10 tur/m' });
  /* Kural katmanı çalıştıktan sonra şema türetmesi tekrar koşturulur: fark olmamalı. */
  HWireRules.normalize(s, a);
  const afterRules = { twisted: a.twisted, tpm: a.twistPerMeter };
  HSchema.refreshWireTwist(s, a.id);
  eq(a.twisted, afterRules.twisted, 'büküm bayrağı sapmış:');
  eq(a.twistPerMeter, afterRules.tpm, 'büküm adımı sapmış:');
  /* Ters yönde de aynı: şema türetmesinden sonra kural katmanı hiçbir şey değiştirmez. */
  eq(HWireRules.normalize(s, a).changes.filter((c) => c.field === 'twisted' || c.field === 'twistPerMeter').length, 0);
  HSchema.removeWireGroup(s, g.id);
  eq(a.twisted, false);
  eq(HWireRules.normalize(s, a).changes.filter((c) => c.field === 'twisted').length, 0);
});

t('kablo tipi seçmek wire.twisted DEĞİŞTİRMEZ (büküm gruptan gelir)', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  HWireRules.applyType(s, w, 'shielded-single');
  eq(w.twisted, false, 'tip seçimi bükümü açtı:');
});

t('bükümsüz damarda büküm adımı ANLAMSIZ: gizlenir ve temizlenir', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single', twistPerMeter: '12 tur/m' });
  eq(HWireRules.fieldState(s, w, 'twistPerMeter').mode, 'hidden');
  has(issuesOf(s, w, 'twistPerMeter'), (i) => i.severity === 'warn', 'anlamsız büküm adımı uyarısı yok');
  HWireRules.normalize(s, w);
  eq(w.twistPerMeter, '');
});

t('bükümlü damarda büküm adımı GRUP düzeyinden türetilir', () => {
  const { s, j1, j2 } = base();
  const a = wire(s, j1, j2, 0, { cableType: 'single' });
  const b = wire(s, j1, j2, 1, { cableType: 'single' });
  HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [a.id, b.id], twistPerMeter: '14 tur/m' });
  const st = HWireRules.fieldState(s, a, 'twistPerMeter');
  eq(st.mode, 'derived');
  eq(st.value, '14 tur/m');
});

t('eski projeden gelen büküm işareti (grupsuz) UYARI, hata değil', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single', twisted: true });
  const v = HWireRules.validate(s, w);
  eq(v.ok, true, 'hata sayıldı: ' + v.issues.map((i) => i.tr).join(' | '));
  has(v.issues, (i) => i.field === 'twisted' && i.severity === 'warn', 'yönlendirme uyarısı yok');
  has(v.issues, (i) => i.field === 'twisted' && i.fix.indexOf('Bükümlü Çift Yap') >= 0, 'doğru yol gösterilmemiş');
});

/* ================================================================== */
console.log('\n=== Katalogdan gelen kabloda kilitli alanlar ===');

function catalogSetup(entryId) {
  const { s, j1, j2 } = base();
  const cab = HCables.createCable(s, entryId || 'cat6-utp', {});
  const cond = cab.conductors.filter((c) => !c.isShield)[0];
  const w = wire(s, j1, j2, 0, { cableId: cab.id, conductorId: cond.id, cableType: cab.type });
  return { s, cab, cond, w };
}

t('katalog kablosuna bağlı damarda TİP kilitli ve kablo kaydından gelir', () => {
  const { s, cab, w } = catalogSetup('cat6-utp');
  const st = HWireRules.fieldState(s, w, 'cableType');
  eq(st.mode, 'derived');
  eq(st.value, cab.type);
  eq(st.source, cab.refDes);
  /* Yalnızca kablonun kendi tipi seçilebilir görünür */
  HWireRules.typeOptions(s, w).forEach((o) => eq(o.allowed, o.id === cab.type, o.id + ':'));
});

t('katalog kablosuna bağlı damarda AWG ve RENK kilitli', () => {
  const { s, cond, w } = catalogSetup('cat6-utp');
  eq(HWireRules.fieldState(s, w, 'awg').mode, 'derived');
  eq(HWireRules.fieldState(s, w, 'awg').value, cond.awg);
  eq(HWireRules.fieldState(s, w, 'color').mode, 'derived');
  eq(HWireRules.fieldState(s, w, 'color').value.base, cond.color.base);
});

t('katalog kablosuna bağlı damarda sipariş alanları kilitli', () => {
  const { s, cab, w } = catalogSetup('cat6-utp');
  eq(HWireRules.fieldState(s, w, 'partNumber').mode, 'derived');
  eq(HWireRules.fieldState(s, w, 'partNumber').source, cab.refDes);
  eq(HWireRules.fieldState(s, w, 'ehsimStockNo').mode, 'derived');
});

t('katalog kablosuna bağlı damarda tip değiştirilemez', () => {
  const { s, w } = catalogSetup('cat6-utp');
  const res = HWireRules.applyType(s, w, 'single');
  eq(res.ok, false);
  trText(res.reason, 'gerekçe:');
  const sw = HWireRules.shieldToggleTarget(s, w);
  eq(sw.ok, false, 'kabloya bağlı damarda ekran anahtarı açık kalmış');
});

t('normalize, elle ezilmiş renk/kesiti katalog damarına geri çeker', () => {
  const { s, cond, w } = catalogSetup('cat6-utp');
  w.awg = '10';
  w.color = { base: 'RD', stripe: '' };
  const res = HWireRules.normalize(s, w);
  eq(w.awg, cond.awg, 'kesit geri çekilmedi:');
  eq(w.color.base, cond.color.base, 'renk geri çekilmedi:');
  has(res.changes, (c) => c.field === 'awg');
  has(res.changes, (c) => c.field === 'color');
});

t('kabloya bağlı ama damarı seçilmemiş bağlantı HATA verir', () => {
  const { s, j1, j2 } = base();
  const cab = HCables.createCable(s, 'cat6-utp', {});
  const w = wire(s, j1, j2, 0, { cableId: cab.id, cableType: cab.type });
  has(issuesOf(s, w, 'conductorId'), (i) => i.severity === 'error', 'damar seçimi hatası yok');
  eq(HWireRules.fieldState(s, w, 'conductorId').required, true);
});

t('kablo kaydıyla çelişen tip önbelleği hata verir ve düzeltilir', () => {
  const { s, cab, w } = catalogSetup('cat6-utp');
  w.cableType = 'single';
  has(issuesOf(s, w, 'cableType'), (i) => i.severity === 'error', 'çelişki bildirilmedi');
  HWireRules.normalize(s, w);
  eq(w.cableType, cab.type);
});

t('ekranlı katalog kablosunda damar ekranlı sayılır', () => {
  const { s, w } = catalogSetup('cat6-ftp');
  eq(HWireRules.fieldState(s, w, 'shielded').value, true);
  HWireRules.normalize(s, w);
  eq(w.shielded, true);
});

t('ekran (drenaj) damarına bağlı bağlantıda kesit uyarısı üretilmez', () => {
  const { s, j1, j2 } = base();
  const cab = HCables.createCable(s, 'cat6-ftp', {});
  const sh = cab.conductors.find((c) => c.isShield);
  const w = wire(s, j1, j2, 0, { cableId: cab.id, conductorId: sh.id, cableType: cab.type });
  eq(issuesOf(s, w, 'awg').length, 0, 'ekran telinde kesit uyarısı çıktı');
  eq(HWireRules.fieldState(s, w, 'shielded').value, true);
});

t('kablodan ayrılan damarda damar seçimi temizlenir', () => {
  const { s, w } = catalogSetup('cat6-utp');
  w.cableId = null;
  has(issuesOf(s, w, 'conductorId'), (i) => i.severity === 'warn', 'artık damar seçimi uyarısı yok');
  HWireRules.normalize(s, w);
  eq(w.conductorId, null);
});

/* ================================================================== */
console.log('\n=== Uzunluk ve takım ===');

t('aynı kabloya bağlı birden çok damarda uzunluk "bağlı" işaretlenir', () => {
  const { s, j1, j2 } = base();
  const cab = HCables.createCable(s, 'cat6-utp', {});
  const c = cab.conductors.filter((x) => !x.isShield);
  const a = wire(s, j1, j2, 0, { cableId: cab.id, conductorId: c[0].id, cableType: cab.type });
  eq(HWireRules.fieldState(s, a, 'lengthMm').linked, false, 'tek damarda bağlı görünüyor');
  wire(s, j1, j2, 1, { cableId: cab.id, conductorId: c[1].id, cableType: cab.type });
  eq(HWireRules.fieldState(s, a, 'lengthMm').linked, true, 'takım uzunluğu bağlı değil');
});

/* ================================================================== */
console.log('\n=== Bozuk / eksik veride çökmeme ===');

t('validate(null) ve validate(state, null) çökmez', () => {
  eq(HWireRules.validate(null, null).ok, false);
  eq(HWireRules.validate(HSchema.createEmpty(), null).ok, false);
  eq(HWireRules.validate(null, {}).issues.length > 0, true);
});

t('boş nesne damarda kural katmanı çalışır', () => {
  const r = HWireRules.validate({}, {});
  ok(Array.isArray(r.issues));
  has(r.issues, (i) => i.field === 'cableType', 'bilinmeyen tip bildirilmedi');
});

t('eksik dizili state (cables/wireGroups/wires yok) çökmez', () => {
  const w = { id: 'w1', cableType: 'single', cableId: 'olmayan', color: { base: 'RD' }, awg: '22' };
  const st = {};
  ok(HWireRules.context(st, w));
  ok(HWireRules.validate(st, w).issues.length >= 0);
  ok(HWireRules.fieldStates(st, w).cableType);
  ok(HWireRules.normalize(st, w).changes.length >= 0);
  eq(HWireRules.validateAll(st).length, 0);
});

t('bozuk wireGroups kaydı (wireIds dizi değil) çökmez', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'single' });
  s.wireGroups.push({ id: 'g_bozuk', type: 'twisted-pair', wireIds: null });
  s.wireGroups.push(null);
  eq(HWireRules.context(s, w).twisted, false);
  ok(HWireRules.validate(s, w).issues.length >= 0);
});

t('bilinmeyen kablo tipi hata verir ve normalize tek damara çeker', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'uydurma-tip' });
  has(issuesOf(s, w, 'cableType'), (i) => i.severity === 'error', 'bilinmeyen tip hatası yok');
  HWireRules.normalize(s, w);
  eq(w.cableType, HWireRules.DEFAULT_TYPE);
});

t('fieldState bilinmeyen alan için güvenli varsayılan döner', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, {});
  eq(HWireRules.fieldState(s, w, 'boyle_bir_alan_yok').mode, 'edit');
});

/* ================================================================== */
console.log('\n=== Geriye dönük uyum: açılışta veri değişmez ===');

t('validate / validateAll veriyi DEĞİŞTİRMEZ', () => {
  const { s, j1, j2 } = base();
  /* Bilerek geçersiz birleşimler (eski projeden gelmiş gibi) */
  wire(s, j1, j2, 0, { cableType: 'twisted-pair', shielded: true, twistPerMeter: '9 tur/m' });
  wire(s, j1, j2, 1, { cableType: 'single', twisted: true, shieldTermination: 'J1' });
  const before = JSON.stringify(s);
  const rep = HWireRules.validateAll(s);
  eq(JSON.stringify(s), before, 'validateAll veriyi değiştirdi');
  eq(rep.length, 2, 'iki damar da bildirilmeliydi');
  rep.forEach((r) => ok(r.issues.length > 0));
});

t('validateAll yalnızca sorunlu damarları listeler', () => {
  const { s, j1, j2 } = base();
  wire(s, j1, j2, 0, { cableType: 'single', awg: '22', color: { base: 'RD', stripe: '' } });
  eq(HWireRules.validateAll(s).length, 0, 'temiz damar sorunlu listelendi');
  wire(s, j1, j2, 1, { cableType: 'ribbon', awg: '22', color: { base: 'BU', stripe: '' } });
  eq(HWireRules.validateAll(s).length, 1);
});

t('normalize yalnızca verilen damarı etkiler', () => {
  const { s, j1, j2 } = base();
  const a = wire(s, j1, j2, 0, { cableType: 'single', shielded: true });
  const b = wire(s, j1, j2, 1, { cableType: 'single', shielded: true });
  HWireRules.normalize(s, a);
  eq(a.shielded, false);
  eq(b.shielded, true, 'komşu damar da değişti');
});

t('tüm uyarı ve gerekçe metinleri Türkçe ve dolu', () => {
  const { s, j1, j2 } = base();
  const w = wire(s, j1, j2, 0, { cableType: 'twisted-pair', shielded: true, twistPerMeter: '9', sleeveType: 'emi-braid' });
  const v = HWireRules.validate(s, w);
  ok(v.issues.length >= 3, 'beklenen sayıda uyarı yok: ' + v.issues.length);
  v.issues.forEach((i) => {
    trText(i.tr, i.field + ' açıklaması:');
    ok(i.fieldTr && i.fieldTr.length > 1, i.field + ' alan adı yok');
    ok(['error', 'warn', 'info'].indexOf(i.severity) >= 0, i.field + ' önem derecesi geçersiz');
  });
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
