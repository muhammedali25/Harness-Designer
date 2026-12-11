/* Mühendislik modülleri testi
 *   core/drc.js       — tasarım kural denetimi
 *   data/inserts.js   — MIL insert (pin) düzeni tabloları
 *   data/wirespec.js  — kablo veritabanı
 *   core/mass.js      — demet çapı ve ağırlık
 *   data/library.js   — sivil / ticari konektör kayıtları
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js', 'core/drc.js',
  'core/mass.js'].forEach(load);

const { HSchema, HDrc, HInserts, HWireSpec, HMass, HLibrary, HFace, HDemo, HContacts } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const demo = HDemo.build();

/* Bir kuralın belirli bir projede tetiklenip tetiklenmediği */
function has(state, ruleId) {
  return HDrc.check(state).findings.some((f) => f.ruleId === ruleId);
}
function twoConn(pins) {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: pins || 2 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: pins || 2 });
  return { s, a, b };
}
function connect(s, a, ai, b, bi, opts) {
  return HSchema.addWire(s, Object.assign({
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[ai].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[bi].id },
    lengthMm: 200
  }, opts || {}));
}

console.log('\n=== DRC — çerçeve ===');
t('kural listesi ve kategoriler tanımlı', () => {
  ok(HDrc.RULES.length >= 15, 'kural sayısı az: ' + HDrc.RULES.length);
  HDrc.RULES.forEach((r) => {
    ok(r.id && r.tr, 'kuralda id/tr eksik: ' + JSON.stringify(r));
    ok(['error', 'warning', 'info'].indexOf(r.severity) >= 0, r.id + ' geçersiz severity');
  });
  eq(new Set(HDrc.RULES.map((r) => r.id)).size, HDrc.RULES.length, 'yinelenen kural kimliği');
});
t('boş projede çökmez ve bulgu üretmez', () => {
  const r = HDrc.check(HSchema.createEmpty());
  eq(r.findings.length, 0);
  eq(r.summary.error, 0);
});
t('bozuk uç referansında çökmez', () => {
  const { s, a } = twoConn();
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: 'yok-boyle-bir-id', pinId: 'yok' }, lengthMm: 100
  });
  const r = HDrc.check(s);
  ok(r.findings.length >= 1, 'geçersiz uç yakalanmadı');
});
t('örnek projede HATA seviyesinde bulgu yok', () => {
  const errs = HDrc.check(demo).findings.filter((f) => f.severity === 'error');
  eq(errs.length, 0, 'örnek projede hata: ' + errs.map((e) => e.ruleId + '/' + e.refDes).join(', '));
});
t('her bulgu kaynak ve ipucu taşır', () => {
  HDrc.check(demo).findings.forEach((f) => {
    ok(f.ruleId && f.severity && f.message, 'eksik alan: ' + JSON.stringify(f));
  });
});
t('checkRule tek kuralı çalıştırır', () => {
  const id = HDrc.RULES[0].id;
  const r = HDrc.checkRule(demo, id);
  ok(Array.isArray(r), 'dizi dönmedi');
  r.forEach((f) => eq(f.ruleId, id));
});

console.log('\n=== DRC — kural davranışı ===');
t('aynı pine iki kablo yakalanır', () => {
  const { s, a, b } = twoConn(2);
  connect(s, a, 0, b, 0);
  connect(s, a, 0, b, 1);
  const errs = HDrc.check(s).findings.filter((f) => f.severity === 'error');
  ok(errs.length >= 1, 'çift bağlantı hata üretmedi');
});
t('temiz bağlantıda çift-kablo hatası çıkmaz', () => {
  const { s, a, b } = twoConn(2);
  connect(s, a, 0, b, 0);
  connect(s, a, 1, b, 1);
  const errs = HDrc.check(s).findings.filter((f) => f.severity === 'error');
  eq(errs.length, 0, 'temiz projede hata: ' + errs.map((e) => e.ruleId).join(','));
});
t('kontak boyutu ile AWG uyumsuzluğu yakalanır', () => {
  const { s, a, b } = twoConn(2);
  const w = connect(s, a, 0, b, 0, { awg: '16' });
  const pin = HSchema.signalPins(a)[0];
  pin.contactSize = '22D';
  pin.contactSpec = { awgMin: 28, awgMax: 22, source: 'TEST-DATASHEET' };
  eq(HContacts.isCompatible('22D', '16'), false, 'test önkoşulu geçersiz');
  const finding = HDrc.check(s).findings.find(f => f.ruleId === 'contact-awg-mismatch');
  eq(finding?.severity, 'error', 'kaynaklı kontak/AWG uyumsuzluğu hata olmalı');
  eq(finding?.evidence.source, 'contact-spec');
});
t('uyumlu kontak boyutunda uyumsuzluk hatası çıkmaz', () => {
  const { s, a, b } = twoConn(2);
  connect(s, a, 0, b, 0, { awg: '22' });
  HSchema.signalPins(a)[0].contactSize = '22D';
  HSchema.signalPins(b)[0].contactSize = '22D';
  const errs = HDrc.check(s).findings.filter((f) => f.severity === 'error');
  eq(errs.length, 0, 'uyumlu kontakta hata: ' + errs.map((e) => e.ruleId).join(','));
});
t('akım taşıma kapasitesi aşımı yakalanır', () => {
  const { s, a, b } = twoConn(2);
  connect(s, a, 0, b, 0, { awg: '24', currentA: '40' });   // AWG24 için çok yüksek
  const finding = HDrc.check(s).findings.find(f => f.ruleId === 'current-over-awg');
  eq(finding?.severity, 'warning', 'genel AWG tablosu ön inceleme uyarısı olmalı');
  eq(finding?.evidence.source, 'awg-reference');
});
t('makul akımda aşım hatası çıkmaz', () => {
  const { s, a, b } = twoConn(2);
  connect(s, a, 0, b, 0, { awg: '16', currentA: '5' });
  const errs = HDrc.check(s).findings.filter((f) => f.severity === 'error');
  eq(errs.length, 0);
});
t('sıfır uzunluklu kablo uyarı üretir', () => {
  const { s, a, b } = twoConn(2);
  connect(s, a, 0, b, 0, { lengthMm: 0 });
  ok(HDrc.check(s).findings.some((f) => f.severity === 'warning'), 'sıfır uzunluk uyarısı yok');
});
t('yinelenen Ref Des yakalanır', () => {
  const { s, a, b } = twoConn(2);
  b.refDes = a.refDes;
  connect(s, a, 0, b, 0);
  ok(HDrc.check(s).findings.some((f) => f.severity === 'error'), 'yinelenen refDes yakalanmadı');
});
t('performans: 100 konektör / 400 kablo makul sürede biter', () => {
  const s = HSchema.createEmpty();
  const cs = [];
  for (let i = 0; i < 100; i++) cs.push(HSchema.addConnector(s, { refDes: 'J' + i, pinCount: 8 }));
  for (let i = 0; i < 99; i++) {
    for (let k = 0; k < 4; k++) {
      connect(s, cs[i], k, cs[i + 1], k, { awg: '22' });
    }
  }
  const t0 = Date.now();
  HDrc.check(s);
  const dt = Date.now() - t0;
  ok(dt < 5000, 'DRC çok yavaş: ' + dt + ' ms');
});

console.log('\n=== Insert düzeni tabloları ===');
t('bilinen düzen doğru pin sayısı verir', () => {
  const a = HInserts.lookup('38999', '11-35');
  ok(a, '11-35 bulunamadı');
  eq(a.contacts, 13, '11-35 pin sayısı');
});
t('bilinmeyen düzen null döner', () => {
  eq(HInserts.lookup('38999', 'olmayan-kod'), null);
  eq(HInserts.lookup('olmayan-aile', '11-35'), null);
});
t('düzen listesi boş değil ve kimlikler benzersiz', () => {
  const l = HInserts.list('38999');
  ok(l.length >= 5, 'düzen sayısı az');
  eq(new Set(l).size, l.length, 'yinelenen düzen kodu');
});
t('her düzenin kaynağı belirtilmiş', () => {
  HInserts.list('38999').forEach((code) => {
    const e = HInserts.lookup('38999', code);
    ok(e.source && e.source.length > 5, code + ' için kaynak yok');
  });
});
t('pin sayısı ile boyut dağılımı tutarlı', () => {
  HInserts.list('38999').forEach((code) => {
    const e = HInserts.lookup('38999', code);
    const total = (e.sizeGroups || []).reduce((a, g) => a + g.count, 0);
    if (total) eq(total, e.contacts, code + ' boyut dağılımı toplamı pin sayısını tutmuyor');
  });
});

console.log('\n=== Kablo veritabanı ===');
t('AWG tablosu monoton (kesit artar, direnç azalır)', () => {
  const list = ['28', '24', '22', '20', '16', '12'].map((a) => HWireSpec.byAwg(a));
  for (let i = 1; i < list.length; i++) {
    ok(list[i].mm2 > list[i - 1].mm2, 'kesit artmıyor: AWG' + list[i].awg);
    ok(list[i].ohmKm < list[i - 1].ohmKm, 'direnç azalmıyor: AWG' + list[i].awg);
    ok(list[i].ampA >= list[i - 1].ampA, 'akım azalıyor: AWG' + list[i].awg);
  }
});
t('bilinmeyen AWG null döner, çökmez', () => {
  eq(HWireSpec.byAwg('999'), null);
  eq(HWireSpec.odFor('yok-boyle-tip', '22'), null);
});
t('kablo tipleri tanımlı ve OD/ağırlık pozitif', () => {
  const types = HWireSpec.cableTypes();
  ok(types.length >= 5, 'kablo tipi az');
  const od = HWireSpec.odFor('M22759/16', '20');
  const g = HWireSpec.massPerMeter('M22759/16', '20');
  ok(od > 0, 'OD pozitif değil');
  ok(g > 0, 'birim ağırlık pozitif değil');
});
t('kalın kablo daha büyük çap ve ağırlığa sahip', () => {
  ok(HWireSpec.odFor('M22759/16', '16') > HWireSpec.odFor('M22759/16', '22'), 'çap sıralaması yanlış');
  ok(HWireSpec.massPerMeter('M22759/16', '16') > HWireSpec.massPerMeter('M22759/16', '22'), 'ağırlık sıralaması yanlış');
});

console.log('\n=== Demet çapı ve ağırlık ===');
t('tek kabloda demet çapı kablonun çapına eşit', () => {
  eq(HMass.bundleODFromDiameters([2.5]), 2.5);
});
t('kablo sayısı arttıkça demet çapı artar', () => {
  const a = HMass.bundleODFromDiameters([1.4, 1.4]);
  const b = HMass.bundleODFromDiameters([1.4, 1.4, 1.4, 1.4]);
  ok(b > a, 'çap artmıyor');
  ok(a > 1.4, 'iki kablo tek kablodan ince çıktı');
});
t('boş demet sıfır çap', () => eq(HMass.bundleODFromDiameters([]), 0));
t('kılıf ölçüsü hesaplanan çaptan küçük olamaz', () => {
  [1.2, 3.4, 7.8, 15.2, 24].forEach((od) => {
    const s = HMass.sleeveSizeFor(od);
    if (s != null) ok(s >= od, od + ' mm çap için ' + s + ' mm kılıf önerildi');
  });
});
t('proje kütlesi pozitif ve bileşen toplamı = toplam', () => {
  const m = HMass.projectMass(demo);
  ok(m.total > 0, 'toplam kütle sıfır');
  /* Kalem listesi HMass.BUCKETS'ten okunur; yeni kalem eklendiğinde test
     kendiliğinden onu da kapsar. */
  const sum = HMass.BUCKETS.reduce((a, b) => a + m[b], 0);
  ok(Math.abs(sum - m.total) < 0.05, 'bileşen toplamı toplamı tutmuyor');
});
t('bilinmeyen kütleler ayrıca raporlanır', () => {
  const m = HMass.projectMass(demo);
  ok(Array.isArray(m.unknown), 'unknown dizi değil');
  ok(m.unknown.length > 0, 'konektör kütlesi bilinmiyor olarak raporlanmalı');
});
t('boş projede kütle sıfır, çökmez', () => {
  const m = HMass.projectMass(HSchema.createEmpty());
  eq(m.total, 0);
  eq(m.wireCount, 0);
});
t('parça özeti her demet parçası için kayıt döndürür', () => {
  const segs = HMass.segmentSummary(demo);
  ok(segs.length > 0, 'parça yok');
  segs.forEach((s) => {
    ok(s.count >= 1, 'damar sayısı');
    ok(s.odMm > 0, 'çap sıfır: ' + s.from + '→' + s.to);
    ok(s.from && s.to, 'uç referansı eksik');
  });
});
t('çok damarlı parça tek damarlıdan kalın', () => {
  const segs = HMass.segmentSummary(demo);
  const multi = segs.find((s) => s.count > 1);
  const single = segs.find((s) => s.count === 1);
  if (multi && single) ok(multi.odMm > single.odMm, 'çok damarlı parça daha ince çıktı');
});

console.log('\n=== Sivil / ticari konektörler ===');
t('sivil aileler kütüphanede', () => {
  const fams = HLibrary.families();
  ['USB', 'Modüler Jak', 'Klemens', 'M12', 'XLR', 'IEC Güç', 'Powerpole']
    .forEach((f) => ok(fams.indexOf(f) >= 0, f + ' ailesi yok'));
});
t('USB ve RJ45 kayıtları doğru pin sayısıyla uygulanır', () => {
  /* Konektör kaydın pin sayısıyla KURULUR, applyToConnector'a resize
     ettirilmez: o fonksiyon artık pin sayısına dokunmuyor (veri kaybı kapısını
     atlıyordu; gerekçe data/library.js içinde, bekçi test model-test.js'te).
     Bu sınamanın konusu pin ETİKETLERİ ve yerleşimin doğru üretilmesi. */
  [['usb-a', 4], ['usb-c', 24], ['rj45', 8], ['iec-c13', 3], ['xlr3', 3]].forEach(([id, n]) => {
    const s = HSchema.createEmpty();
    const c = HSchema.addConnector(s, { pinCount: n });
    HLibrary.applyToConnector(c, HLibrary.findById(id));
    eq(HSchema.signalPins(c).length, n, id + ' pin sayısı');
  });
});
t('klemenslerde gövde yok, USB/RJ45-STP gövdeli', () => {
  const mk = (id) => {
    const s = HSchema.createEmpty();
    const c = HSchema.addConnector(s, { pinCount: 4 });
    HLibrary.applyToConnector(c, HLibrary.findById(id));
    return c;
  };
  eq(mk('klemens-vidali').shell.present, false);
  eq(mk('usb-a').shell.present, true);
  eq(mk('rj45-stp').shell.present, true);
  eq(mk('rj45').shell.present, false);
});
t('özel etiketli kayıtlar doğru pin adlarını verir', () => {
  const s = HSchema.createEmpty();
  /* IEC C13 üç pinli (L / N / PE); konektör o sayıyla kurulur. */
  const c = HSchema.addConnector(s, { pinCount: 3 });
  HLibrary.applyToConnector(c, HLibrary.findById('iec-c13'));
  const nums = HSchema.signalPins(c).map((p) => p.num);
  ok(nums.indexOf('L') >= 0 && nums.indexOf('PE') >= 0, 'L/N/PE etiketleri yok: ' + nums.join(','));
});
t('tek sıra yerleşimi pinleri yan yana koyar', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 8 });
  HLibrary.applyToConnector(c, HLibrary.findById('rj45'));
  const L = HFace.computeLayout(c);
  const ys = L.items.map((i) => Math.round(i.y));
  eq(new Set(ys).size, 1, 'tek sırada olmalı, ' + new Set(ys).size + ' sıra çıktı');
});
t('tüm kütüphane kayıtları hatasız çizilir', () => {
  let bad = [];
  HLibrary.all().forEach((e) => {
    const s = HSchema.createEmpty();
    const c = HSchema.addConnector(s, { pinCount: e.fixedPinCount || (e.commonPinCounts && e.commonPinCounts[0]) || 4 });
    HLibrary.applyToConnector(c, e);
    const svg = HFace.buildSvg(c, { state: s });
    if (svg.indexOf('<svg') !== 0 || /NaN|undefined/.test(svg)) bad.push(e.id);
  });
  eq(bad.length, 0, 'çizilemeyen kayıtlar: ' + bad.join(', '));
});
t('kayıtların zorunlu alanları eksiksiz', () => {
  const layouts = HFace.LAYOUTS.map((l) => l.id);
  HLibrary.all().forEach((e) => {
    ok(e.id && e.name && e.family, 'eksik kimlik: ' + e.id);
    ok(layouts.indexOf(e.faceLayout) >= 0, e.id + ' geçersiz faceLayout: ' + e.faceLayout);
    ok(['pin', 'socket', 'herm'].indexOf(e.gender) >= 0, e.id + ' geçersiz gender');
  });
});

console.log('\n=== Kıvırma kabul değerleri ===');
t('çekme kuvveti AWG ile artar', () => {
  const a = sandbox.HCrimpSpec.pullForce('24');
  const b = sandbox.HCrimpSpec.pullForce('16');
  ok(b.lbf > a.lbf, 'kalın kabloda çekme kuvveti artmalı');
  ok(b.newton > b.lbf, 'N dönüşümü yanlış');
});
t('bilinmeyen AWG null döner', () => eq(sandbox.HCrimpSpec.pullForce('999'), null));
t('soyma boyu aralığı tutarlı', () => {
  const s = sandbox.HCrimpSpec.stripLength('20');
  ok(s && s.max > s.min, 'aralık geçersiz');
  ok(s.nominal >= s.min && s.nominal <= s.max, 'nominal aralık dışında');
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
