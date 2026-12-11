/* Cirris süreklilik testi hesapları ve test edilebilirlik denetimi
 *
 *   core/cirris.js  — direnç hesabı, ağ yolu, önerilen üst limit
 *   core/drc.js     — test edilebilirlik kuralları (kategori 'testability'):
 *       net-no-access-point       ağın hiçbir ucu erişilebilir değil
 *       net-single-access-point   tek erişim noktası — süreklilik ölçülemez
 *       net-behind-component      karşı uç bir hat üstü elemanın arkasında
 *       shield-no-test-access     ekran sonlandırması ölçülemeyen ağda
 *       test-point-unnamed        erişim noktası adreslenemiyor
 *
 * Her kural için tetiklenme, tetiklenMEme (yanlış alarm denetimi) ve bozuk
 * veri dayanıklılığı ayrı ayrı sınanır. Direnç değerleri ELLE doğrulanabilir
 * vakalarla karşılaştırılır (bkz. AWG tablosu, data/wirespec.js).
 *
 * 12-14. bölümler v2.11.2 sonrası eklenen iki parçayı sınar:
 *   - ADAPTÖR / TEST NOKTASI HARİTASI (`connector.testAdapter`)
 *   - GÖMÜLÜ BİLEŞEN TEST PARAMETRELERİ (`component.test`)
 * Her iki şema alanını da BAŞKA bir ajan ekliyor; bu yüzden alan YOKKEN de
 * çökmeme (savunmacı okuma) ayrıca sınanır — testlerin çoğu alanı hiç
 * kurmadan çalışır.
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
  parseInt, parseFloat, isNaN, isFinite, Infinity
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'data/cables.js', 'core/migrate.js', 'data/teststd.js', 'core/derive.js',
  'core/demo.js', 'core/drc.js', 'core/cirris.js', 'core/project-file.js',
  /* ui/cirris.js yalnızca CSV üretimi için yüklenir; dosya yüklenirken DOM'a
   * dokunmaz, DOM kullanan yollar bu pakette çağrılmaz. (v2.11.0'da ui/crimp.js
   * testlerin tamamen dışında kalmıştı; aynı boşluk burada bırakılmıyor.) */
  'ui/cirris.js'].forEach(load);

const { HSchema, HDrc, HCirris, HDemo, HWireSpec, HMigrate, HCirrisUi, HProjectFile } = sandbox;

/* Kullanıcı için hazırlanan gerçek test kablajı (repo dışında, bir üst dizinde).
 * Yoksa ona bağlı testler atlanır — paket yine de çalışır. */
const W2201_PATH = path.resolve(__dirname, '..', '..', 'W-2201 Test Kablajı.json');
let W2201 = null;
try {
  if (fs.existsSync(W2201_PATH)) W2201 = HMigrate.migrate(JSON.parse(fs.readFileSync(W2201_PATH, 'utf8')));
} catch (e) { W2201 = null; }

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }
function near(a, b, tol, m) {
  if (a == null || Math.abs(a - b) > (tol || 1e-9)) {
    throw new Error((m || '') + ' beklenen≈' + b + ' gelen=' + a);
  }
}

/* ================= Kurulum yardımcıları ================= */

function conn(s, refDes, signals) {
  const c = HSchema.addConnector(s, { refDes: refDes, pinCount: signals.length });
  const pins = HSchema.signalPins(c);
  signals.forEach((sig, i) => { if (pins[i]) pins[i].signal = sig; });
  return c;
}
function pinEnd(c, i) {
  return { kind: 'connector', refId: c.id, pinId: HSchema.signalPins(c)[i].id };
}
function shellEnd(c) {
  const sp = HSchema.shellPin(c);
  return { kind: 'connector', refId: c.id, pinId: sp ? sp.id : '' };
}
function nodeEnd(n) { return { kind: 'node', refId: n.id }; }
function termEnd(e) { return { kind: 'terminal', refId: e.id }; }
function compEnd(c, i) { return { kind: 'component', refId: c.id, pinId: c.pins[i].id }; }
function w(s, endA, endB, opts) {
  return HSchema.addWire(s, Object.assign({ endA: endA, endB: endB, lengthMm: 200, awg: '22' }, opts || {}));
}
function rule(state, id) { return HDrc.checkRule(state, id); }
function empty() { return HSchema.createEmpty(); }

/* ================= 1) Tek kablo direnci — elle doğrulanabilir ================= */

console.log('\n--- Kablo direnci (R = Ω/km × mm / 1e6) ---');

t('AWG 22, 1 m → 0,05296 Ω (52,96 Ω/km)', () => {
  eq(HWireSpec.resistancePerKm('22'), 52.96, 'tablo değeri');
  near(HCirris.wireOhm('22', 1000), 0.05296, 1e-12);
});

t('AWG 24, 450 mm → 0,0378990 Ω (84,22 Ω/km)', () => {
  near(HCirris.wireOhm('24', 450), 84.22 * 450 / 1e6, 1e-12);
  near(HCirris.wireOhm('24', 450), 0.037899, 1e-9);
});

t('AWG 16, 300 mm → 0,0039510 Ω (13,17 Ω/km)', () => {
  near(HCirris.wireOhm('16', 300), 0.003951, 1e-9);
});

t('AWG 8, 10 m → 0,02061 Ω (kalın kesit)', () => {
  near(HCirris.wireOhm('8', 10000), 0.02061, 1e-9);
});

t('Direnç uzunlukla doğrusaldır', () => {
  near(HCirris.wireOhm('20', 2000), 2 * HCirris.wireOhm('20', 1000), 1e-12);
});

t('Bilinmeyen AWG / uzunluk → null (uydurulmaz)', () => {
  eq(HCirris.wireOhm('99', 1000), null, 'tabloda olmayan AWG');
  eq(HCirris.wireOhm('', 1000), null, 'boş AWG');
  eq(HCirris.wireOhm('22', 0), null, 'sıfır uzunluk');
  eq(HCirris.wireOhm('22', -5), null, 'negatif uzunluk');
  eq(HCirris.wireOhm('22', ''), null, 'boş uzunluk');
  eq(HCirris.wireOhm('22', 'abc'), null, 'sayı olmayan uzunluk');
});

/* ================= 2) Sıcaklık düzeltmesi ================= */

console.log('\n--- Sıcaklık düzeltmesi (opsiyonel, varsayılan KAPALI) ---');

t('tempC boşken düzeltme uygulanmaz (katsayı 1)', () => {
  eq(HCirris.tempFactor(null), 1);
  eq(HCirris.tempFactor(''), 1);
  eq(HCirris.tempFactor(undefined), 1);
});

t('20 °C referans noktasıdır (katsayı 1)', () => {
  eq(HCirris.tempFactor(20), 1);
});

t('25 °C → ≈ %2 artış (α = 0,00393 1/°C)', () => {
  near(HCirris.tempFactor(25), 1 + 0.00393 * 5, 1e-12);
  near(HCirris.tempFactor(25), 1.01965, 1e-9);
});

t('0 °C → direnç azalır', () => {
  ok(HCirris.tempFactor(0) < 1, 'soğukta bakır direnci düşer');
});

/* ================= 3) Parametre normalleştirme ================= */

console.log('\n--- Parametreler ---');

t('Varsayılanlar: kontak payı ve sıcaklık BOŞ, diğerleri gerekçeli', () => {
  const p = HCirris.normalizeParams({});
  eq(p.contactMilliOhm, null, 'kontak payı uydurulmaz');
  eq(p.tempC, null, 'sıcaklık düzeltmesi kapalı');
  eq(p.strandFactor, 1.08, 'örgü/kaplama düzeltmesi (wirespec %3-8 üst ucu)');
  eq(p.tolerancePct, 10, 'ölçüm/imalat payı');
});

t('Bozuk / eksik girdi varsayılana çekilir, çökmez', () => {
  eq(HCirris.normalizeParams(null).tolerancePct, 10);
  eq(HCirris.normalizeParams('abc').strandFactor, 1.08);
  eq(HCirris.normalizeParams({ tolerancePct: 'xx' }).tolerancePct, 10);
  eq(HCirris.normalizeParams({ contactMilliOhm: 'xx' }).contactMilliOhm, null);
});

t('Değerler tanım aralığına kırpılır', () => {
  eq(HCirris.normalizeParams({ tolerancePct: -5 }).tolerancePct, 0);
  eq(HCirris.normalizeParams({ tolerancePct: 9999 }).tolerancePct, 200);
  eq(HCirris.normalizeParams({ strandFactor: 0.2 }).strandFactor, 1);
});

t('Sıfır, boşla karıştırılmaz', () => {
  eq(HCirris.normalizeParams({ contactMilliOhm: 0 }).contactMilliOhm, 0);
  eq(HCirris.normalizeParams({ contactMilliOhm: '' }).contactMilliOhm, null);
});

/* ================= 4) Ağ kurulumu ================= */

console.log('\n--- Ağ kurulumu (core/drc.js union-find ile aynı) ---');

t('İki konektör arası tek kablo → tek ağ, iki erişim noktası', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { awg: '22', lengthMm: 1000 });
  const r = HCirris.analyze(s, {});
  eq(r.nets.length, 1);
  eq(r.nets[0].accessPoints.length, 2);
  eq(r.nets[0].wireCount, 1);
  eq(r.nets[0].totalLengthMm, 1000);
  near(r.nets[0].pathOhm, 0.05296, 1e-9);
});

t('Ek noktası (splice) elektriksel birleşmedir → tek ağ', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']), j3 = conn(s, 'J3', ['A']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(j1, 0), nodeEnd(sp));
  w(s, nodeEnd(sp), pinEnd(j2, 0));
  w(s, nodeEnd(sp), pinEnd(j3, 0));
  const r = HCirris.analyze(s, {});
  eq(r.nets.length, 1, 'üç kablo tek ağ');
  eq(r.nets[0].accessPoints.length, 3);
  eq(r.nets[0].wireCount, 3);
});

t('Dallanma noktası (breakout) BİRLEŞTİRİLMEZ → ayrı ağlar', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const bp = HSchema.addNode(s, { type: 'breakout', refDes: 'BP1' });
  w(s, pinEnd(j1, 0), nodeEnd(bp));
  w(s, nodeEnd(bp), pinEnd(j2, 0));
  const r = HCirris.analyze(s, {});
  eq(r.nets.length, 2, 'dallanma noktası elektriksel birleşme değildir');
  r.nets.forEach((n) => eq(n.breakoutCount, 1, 'devam noktası işaretlenir'));
});

t('Elemanın iki yakası AYRI ağdır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1' });
  w(s, pinEnd(j1, 0), compEnd(d1, 0));
  w(s, compEnd(d1, 1), pinEnd(j2, 0));
  const r = HCirris.analyze(s, {});
  eq(r.nets.length, 2, 'diyot iki yakayı ayırır');
  r.nets.forEach((n) => eq(n.hasComponent, true));
});

t('HDrc.nets uç ve kablo anahtarlarını yerleştirir', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0));
  const nets = HDrc.nets(s);
  eq(nets.length, 1);
  nets[0].ends.forEach((e) => ok(e.netKey, 'her uçta netKey olmalı'));
  nets[0].links.forEach((l) => ok(l.netKeyA && l.netKeyB, 'her kabloda netKeyA/B olmalı'));
});

/* ================= 5) Yol direnci ve kontak sayısı ================= */

console.log('\n--- Yol direnci (en kötü hâl) ---');

t('Ek noktalı ağda EN UZUN erişim çifti seçilir', () => {
  /* J1 --300mm-- SP1 --240mm-- J2
   *               SP1 --900mm-- J3   → en kötü yol J1↔J3 = 1200 mm */
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']), j3 = conn(s, 'J3', ['A']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(j1, 0), nodeEnd(sp), { awg: '22', lengthMm: 300 });
  w(s, nodeEnd(sp), pinEnd(j2, 0), { awg: '22', lengthMm: 240 });
  w(s, nodeEnd(sp), pinEnd(j3, 0), { awg: '22', lengthMm: 900 });
  const n = HCirris.analyze(s, {}).nets[0];
  near(n.pathOhm, 52.96 * 1200 / 1e6, 1e-9, 'J1↔J3 yolu');
  eq(n.contactCount, 3, 'J1 + SP1 + J3');
  const pair = [n.pathFrom.refDes, n.pathTo.refDes].sort().join('-');
  eq(pair, 'J1-J3');
});

t('En yüksek toplam limit, en yüksek bakır direncinden farklı bir çifti seçebilir', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']), j3 = conn(s, 'J3', ['A']);
  const sp1 = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  const sp2 = HSchema.addNode(s, { type: 'splice', refDes: 'SP2' });
  w(s, pinEnd(j2, 0), nodeEnd(sp1), { lengthMm: 1000 });
  w(s, nodeEnd(sp1), nodeEnd(sp2), { lengthMm: 100 });
  w(s, nodeEnd(sp2), pinEnd(j3, 0), { lengthMm: 800 });
  w(s, pinEnd(j1, 0), nodeEnd(sp1), { lengthMm: 1000 });

  const params = { contactMilliOhm: 20, strandFactor: 1, tolerancePct: 0, tempC: 20 };
  const result = HCirris.analyze(s, params).nets[0];
  eq(result.pathFrom.refDes, 'J1');
  eq(result.pathTo.refDes, 'J3');
  eq(result.contactCount, 4);
  near(result.pathOhm, 0.100624, 1e-9);
  near(result.contactOhm, 0.080000, 1e-9);
  near(result.limitOhm, 0.180624, 1e-9);

  // J2–J3 aynı sonuca sahiptir. Kablo sırası gösterilen çifti değiştirmez.
  s.wires.reverse();
  const reordered = HCirris.analyze(s, params).nets[0];
  eq(reordered.pathFrom.refDes, 'J1');
  eq(reordered.pathTo.refDes, 'J3');
  near(reordered.limitOhm, 0.180624, 1e-9);

  const noContact = HCirris.analyze(s, Object.assign({}, params, { contactMilliOhm: null })).nets[0];
  eq(noContact.pathFrom.refDes, 'J1');
  eq(noContact.pathTo.refDes, 'J2');
  near(noContact.pathOhm, 0.105920, 1e-9);
  eq(noContact.limitOhm, null);
});

t('Yol toplamı, ağdaki tüm bakırın toplamından KÜÇÜKTÜR', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']), j3 = conn(s, 'J3', ['A']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(j1, 0), nodeEnd(sp), { lengthMm: 300 });
  w(s, nodeEnd(sp), pinEnd(j2, 0), { lengthMm: 300 });
  w(s, nodeEnd(sp), pinEnd(j3, 0), { lengthMm: 300 });
  const n = HCirris.analyze(s, {}).nets[0];
  ok(n.pathOhm < n.segmentOhm, 'ölçüm iki nokta arasındaki yolu görür, tüm bakırı değil');
});

t('Farklı kesitli kablolar yol boyunca toplanır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(j1, 0), nodeEnd(sp), { awg: '16', lengthMm: 300 });
  w(s, nodeEnd(sp), pinEnd(j2, 0), { awg: '22', lengthMm: 500 });
  const n = HCirris.analyze(s, {}).nets[0];
  near(n.pathOhm, 13.17 * 300 / 1e6 + 52.96 * 500 / 1e6, 1e-9);
  eq(n.awgList.length, 2);
});

t('Kablo verisi eksikse direnç null ve gerekçeli', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  /* HSchema.addWire boş AWG'yi '22'ye çeker; alanı kabloyu kurduktan sonra
   * boşaltarak gerçek "veri eksik" durumunu kuruyoruz. */
  const wire = w(s, pinEnd(j1, 0), pinEnd(j2, 0), { lengthMm: 300 });
  wire.awg = '';
  const n = HCirris.analyze(s, {}).nets[0];
  eq(n.pathOhm, null, 'sayı uydurulmaz');
  eq(n.pathUnknown, true);
  eq(n.limitOhm, null);
  eq(n.limitReason, 'kablo-verisi-eksik');
  ok(n.notes.length, 'gerekçe notlandırılmalı');
});

/* ================= 6) Önerilen üst limit ================= */

console.log('\n--- Önerilen üst limit ---');

t('Kontak payı BOŞKEN limit üretilmez (uydurma değer yasağı)', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { awg: '22', lengthMm: 1000 });
  const n = HCirris.analyze(s, {}).nets[0];
  ok(n.pathOhm != null, 'iletken direnci yine de verilir');
  eq(n.limitOhm, null);
  eq(n.limitReason, 'kontak-payi-yok');
  ok(n.notes.join(' ').indexOf('Kontak direnci payı eksik') >= 0, 'gerekçe kullanıcıya yazılmalı');
});

t('Limit formülü: (bakır × örgü × sıcaklık + kontak) × (1 + pay)', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { awg: '22', lengthMm: 1000 });
  const n = HCirris.analyze(s, { contactMilliOhm: 5, tolerancePct: 10, strandFactor: 1.08 }).nets[0];
  const bakir = 0.05296 * 1.08;                 /* 0,0571968 */
  const kontak = 2 * 0.005;                     /* iki pin → 0,010 */
  const beklenen = (bakir + kontak) * 1.10;     /* 0,07391648 */
  near(n.copperOhm, bakir, 1e-6, 'bakır');
  eq(n.contactCount, 2);
  near(n.limitOhm, beklenen, 5e-5, 'limit');
});

t('Kontak payı arttıkça limit büyür, tolerans arttıkça limit büyür', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { awg: '22', lengthMm: 1000 });
  const a = HCirris.analyze(s, { contactMilliOhm: 5 }).nets[0].limitOhm;
  const b = HCirris.analyze(s, { contactMilliOhm: 20 }).nets[0].limitOhm;
  const c = HCirris.analyze(s, { contactMilliOhm: 5, tolerancePct: 50 }).nets[0].limitOhm;
  ok(b > a, 'kontak payı');
  ok(c > a, 'tolerans');
});

t('Sıcaklık girilirse limit büyür, girilmezse taban değerde kalır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { awg: '22', lengthMm: 1000 });
  const soguk = HCirris.analyze(s, { contactMilliOhm: 5 });
  const sicak = HCirris.analyze(s, { contactMilliOhm: 5, tempC: 60 });
  eq(soguk.tempApplied, false, 'varsayılanda düzeltme yok');
  eq(sicak.tempApplied, true);
  ok(sicak.nets[0].limitOhm > soguk.nets[0].limitOhm);
});

t('Kontak sayısı yol üzerindeki birleşmelerden gelir, dallanma sayılmaz', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(j1, 0), nodeEnd(sp), { lengthMm: 100 });
  w(s, nodeEnd(sp), pinEnd(j2, 0), { lengthMm: 100 });
  eq(HCirris.analyze(s, {}).nets[0].contactCount, 3, 'J1 + SP1 + J2');
});

/* ================= 7) Bileşen içeren ağ ================= */

console.log('\n--- Bileşen içeren ağ ---');

t('Eleman bacağı olan ve erişimi yetersiz ağda limit üretilmez', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1' });
  w(s, pinEnd(j1, 0), compEnd(d1, 0), { awg: '22', lengthMm: 300 });
  const n = HCirris.analyze(s, { contactMilliOhm: 5 }).nets[0];
  eq(n.hasComponent, true);
  eq(n.componentPoints.length, 1);
  eq(n.limitOhm, null, 'eleman karakteristiği uydurulmaz');
  ok(n.notes.join(' ').indexOf('ANLAMSIZDIR') >= 0, 'saf iletken direncinin geçersizliği yazılmalı');
});

t('İki erişim noktası varsa bakır yolu ölçülebilir, eleman ayrıca not düşülür', () => {
  /* J1 --- SP1 --- J2  ve  SP1 --- R1 (direnç bacağı) */
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  const r1 = HSchema.addComponent(s, { type: 'resistor', refDes: 'R1' });
  w(s, pinEnd(j1, 0), nodeEnd(sp), { lengthMm: 200 });
  w(s, nodeEnd(sp), pinEnd(j2, 0), { lengthMm: 200 });
  w(s, nodeEnd(sp), compEnd(r1, 0), { lengthMm: 100 });
  const n = HCirris.analyze(s, { contactMilliOhm: 5 }).nets[0];
  eq(n.hasComponent, true);
  ok(n.limitOhm != null, 'J1↔J2 bakır yolu geçerlidir');
  ok(n.notes.join(' ').indexOf('R1') >= 0, 'eleman bacağı ayrıca işaretlenmeli');
});

t('Sigorta / diyot türlerinin tamamı bileşen olarak işaretlenir', () => {
  ['diode', 'resistor', 'fuse', 'thermistor'].forEach((type) => {
    const s = empty();
    const j1 = conn(s, 'J1', ['A']);
    const c = HSchema.addComponent(s, { type: type, refDes: 'X1' });
    w(s, pinEnd(j1, 0), compEnd(c, 0));
    eq(HCirris.analyze(s, {}).nets[0].hasComponent, true, type);
  });
});

/* ================= 8) Test edilebilirlik kuralları — TETİKLENME ================= */

console.log('\n--- Test edilebilirlik: tetiklenme ---');

t('net-no-access-point: iki ek noktası arasında gömülü ağ', () => {
  const s = empty();
  const sp1 = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  const sp2 = HSchema.addNode(s, { type: 'splice', refDes: 'SP2' });
  w(s, nodeEnd(sp1), nodeEnd(sp2));
  eq(rule(s, 'net-no-access-point').length, 1);
});

t('net-single-access-point: tek konektör ucu, karşı uç gömülü ek', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(j1, 0), nodeEnd(sp));
  const f = rule(s, 'net-single-access-point');
  eq(f.length, 1);
  eq(f[0].severity, 'warning');
  ok(f[0].message.indexOf('J1') >= 0);
});

t('net-behind-component: karşı uç eleman bacağında (bilgi)', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1' });
  w(s, pinEnd(j1, 0), compEnd(d1, 0));
  const f = rule(s, 'net-behind-component');
  eq(f.length, 1);
  eq(f[0].severity, 'info');
});

t('shield-no-test-access: ekran sonlandırması ölçülemeyen ağda', () => {
  const s = empty();
  const sht = HSchema.addNode(s, { type: 'shieldTie', refDes: 'SHT1' });
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, nodeEnd(sht), nodeEnd(sp), { shielded: true });
  eq(rule(s, 'shield-no-test-access').length, 1);
});

t('test-point-unnamed: Ref Des boş bırakılmış erişim noktası', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0));
  eq(rule(s, 'test-point-unnamed').length, 0, 'önce temiz olmalı');
  j2.refDes = '';
  eq(rule(s, 'test-point-unnamed').length, 1);
});

t('Kurallar "testability" kategorisinde ve kategori kayıtlı', () => {
  const ids = ['net-no-access-point', 'net-single-access-point', 'net-behind-component',
    'shield-no-test-access', 'test-point-unnamed'];
  ids.forEach((id) => {
    const r = HDrc.ruleById(id);
    ok(r, id + ' tanımlı olmalı');
    eq(r.category, 'testability', id);
  });
  ok(HDrc.CATEGORIES.some((c) => c.id === 'testability'), 'kategori listede');
  eq(HDrc.categoryLabel('testability'), 'Test Edilebilirlik');
});

/* ================= 9) YANLIŞ ALARM DENETİMİ ================= */

console.log('\n--- Test edilebilirlik: yanlış alarm denetimi ---');

const TESTABILITY_IDS = ['net-no-access-point', 'net-single-access-point',
  'net-behind-component', 'shield-no-test-access', 'test-point-unnamed'];

function testabilityFindings(s) {
  return HDrc.check(s, { profile: 'test' }).findings.filter((f) => f.category === 'testability');
}

t('Sağlıklı iki konektörlü ağ hiç bulgu üretmez', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0));
  eq(testabilityFindings(s).length, 0);
});

t('Dallanma noktasında biten ağ "tek uçlu" sanılmaz', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const bp = HSchema.addNode(s, { type: 'breakout', refDes: 'BP1' });
  w(s, pinEnd(j1, 0), nodeEnd(bp));
  w(s, nodeEnd(bp), pinEnd(j2, 0));
  eq(rule(s, 'net-single-access-point').length, 0, 'hat dallanma noktasında sürüyor');
  eq(rule(s, 'net-no-access-point').length, 0);
});

t('Yalnız dallanma + eleman içeren ağ "erişim yok" hatası vermez', () => {
  const s = empty();
  const bp = HSchema.addNode(s, { type: 'breakout', refDes: 'BP1' });
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1' });
  w(s, nodeEnd(bp), compEnd(d1, 0));
  eq(rule(s, 'net-no-access-point').length, 0);
  eq(rule(s, 'net-single-access-point').length, 0);
});

t('Eleman arkasındaki ağ için UYARI değil yalnızca BİLGİ verilir', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1' });
  w(s, pinEnd(j1, 0), compEnd(d1, 0));
  eq(rule(s, 'net-single-access-point').length, 0, 'eleman ucu gömülü ek sayılmaz');
  eq(rule(s, 'net-behind-component')[0].severity, 'info');
});

t('Topraklama saplaması erişim noktasıdır (yanlış alarm vermez)', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  const g = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  w(s, pinEnd(j1, 0), nodeEnd(g));
  eq(rule(s, 'net-single-access-point').length, 0);
  const n = HCirris.analyze(s, {}).nets[0];
  eq(n.accessPoints.length, 2);
  ok(n.accessPoints.some((a) => a.probe === 'manuel'), 'saplamaya adaptör değil kroko takılır');
});

t('Serbest uç terminali erişim noktasıdır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  const e1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  w(s, pinEnd(j1, 0), termEnd(e1));
  eq(rule(s, 'net-single-access-point').length, 0);
  eq(HCirris.analyze(s, {}).nets[0].accessPoints.length, 2);
});

t('shield-no-test-access ile shield-not-terminated ÇAKIŞMAZ', () => {
  /* (a) ekran hiç sonlandırılmamış → yalnız eski kural */
  const a = empty();
  const aj1 = conn(a, 'J1', ['A']), aj2 = conn(a, 'J2', ['A']);
  w(a, pinEnd(aj1, 0), pinEnd(aj2, 0), { shielded: true });
  eq(rule(a, 'shield-not-terminated').length, 1, 'eski kural tetiklenir');
  eq(rule(a, 'shield-no-test-access').length, 0, 'yeni kural karışmaz');

  /* (b) ekran sonlandırılmış ve ağ erişilebilir → hiçbiri */
  const b = empty();
  const bj1 = conn(b, 'J1', ['A']), bj2 = conn(b, 'J2', ['A']);
  w(b, shellEnd(bj1), pinEnd(bj2, 0), { shielded: true });
  eq(rule(b, 'shield-not-terminated').length, 0);
  eq(rule(b, 'shield-no-test-access').length, 0);

  /* (c) ekran sonlandırılmış ama ağ gömülü → yalnız yeni kural */
  const c = empty();
  const sht = HSchema.addNode(c, { type: 'shieldTie', refDes: 'SHT1' });
  const sp = HSchema.addNode(c, { type: 'splice', refDes: 'SP1' });
  w(c, nodeEnd(sht), nodeEnd(sp), { shielded: true });
  eq(rule(c, 'shield-not-terminated').length, 0);
  eq(rule(c, 'shield-no-test-access').length, 1);
});

/* Ekranın gerçek sonlandırma yolları — v2.11.2'de düzeltilen yanlış alarm.
 * Kural eskiden yalnız kablonun KENDİ ucuna bakıyordu; oysa sahada ekran ya
 * backshell EMI bandıyla 360° sıkılır ya da ayrı bir drenaj teliyle gövde
 * pininden topraklamaya gider. Her iki durumda da ekranlı damar sinyal
 * pinlerinde biter ve eski kural doğru tasarlanmış demete uyarı veriyordu. */
t('Backshell EMI bandı ekranı sonlandırır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { shielded: true });
  eq(rule(s, 'shield-not-terminated').length, 1, 'bant yokken uyarı bekleniyordu');
  j1.accessories.backshell.emiBand = true;
  eq(rule(s, 'shield-not-terminated').length, 0, 'EMI bandı tanınmadı');
});

t('Gövde pininden çekilen drenaj teli ekranı sonlandırır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { shielded: true });
  eq(rule(s, 'shield-not-terminated').length, 1);
  const gnd = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  w(s, shellEnd(j1), nodeEnd(gnd));                 /* drenaj teli */
  eq(rule(s, 'shield-not-terminated').length, 0, 'drenaj teli tanınmadı');
});

t('Gövde pini boşta bırakılan drenaj ekranı sonlandırmaz', () => {
  /* Gövde pinine bir tel bağlanmış ama o tel topraklamaya değil, başka bir
   * sinyal pinine gidiyorsa ekran sonlanmış sayılmaz. */
  const s = empty();
  const j1 = conn(s, 'J1', ['A', 'B']), j2 = conn(s, 'J2', ['A', 'B']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { shielded: true });
  w(s, shellEnd(j1), pinEnd(j2, 1));
  eq(rule(s, 'shield-not-terminated').length, 1, 'yanlışlıkla sonlanmış sayıldı');
});

t('Ekransız kablo ekran kuralını hiç tetiklemez', () => {
  const s = empty();
  const sp1 = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  const sp2 = HSchema.addNode(s, { type: 'splice', refDes: 'SP2' });
  w(s, nodeEnd(sp1), nodeEnd(sp2), { shielded: false });
  eq(rule(s, 'shield-no-test-access').length, 0);
});

/* ================= 10) ÖRNEK PROJE ================= */

console.log('\n--- Örnek proje (core/demo.js) ---');

t('Örnek projede test edilebilirlik HATASI veya UYARISI yok', () => {
  const s = HDemo.build();
  const f = testabilityFindings(s);
  const kotu = f.filter((x) => x.severity !== 'info');
  eq(kotu.length, 0, 'yanlış alarm: ' + kotu.map((x) => x.ruleId + ' → ' + x.message).join(' | '));
});

t('Örnek projede yalnız diyot ağları BİLGİ olarak işaretlenir', () => {
  const s = HDemo.build();
  const f = testabilityFindings(s);
  eq(f.length, 2, 'D1 anot ve katot yakaları');
  f.forEach((x) => eq(x.ruleId, 'net-behind-component'));
});

t('Örnek proje 7 elektriksel ağ verir', () => {
  const r = HCirris.analyze(HDemo.build(), {});
  eq(r.summary.netCount, 7);
  eq(r.summary.measurable, 3, 'iki erişim noktası olan ağ sayısı');
  eq(r.summary.withComponent, 2, 'D1 iki yakası');
  eq(r.summary.withLimit, 0, 'kontak payı girilmeden limit üretilmez');
});

t('Örnek proje: koaksiyel hat direnci elle doğrulanır (AWG 24, 450 mm)', () => {
  const r = HCirris.analyze(HDemo.build(), {});
  const n = r.nets.find((x) => x.pathFrom && x.pathFrom.label === 'J1-A');
  ok(n, 'J1-A ↔ J2-A ağı bulunmalı');
  near(n.pathOhm, 0.037899, 1e-6);
  eq(n.contactCount, 2);
  eq(n.totalLengthMm, 450);
});

t('Örnek proje: toprak ağı beş erişim noktalı, en kötü yol dört kontaklı', () => {
  const r = HCirris.analyze(HDemo.build(), {});
  const n = r.nets.find((x) => x.wireCount === 5);
  ok(n, 'beş kablolu toprak ağı bulunmalı');
  eq(n.accessPoints.length, 5, 'J1-D, J3-2, GND1, E1, J1-SH');
  eq(n.contactCount, 4);
  /* J1-D→SP1 (16 AWG 300) + SP1→GND1 (16 AWG 280) + GND1→J1-SH (22 AWG 200) */
  /* Sonuç 6 basamağa yuvarlanır (1 µΩ çözünürlük); tolerans buna göredir. */
  near(n.pathOhm, (13.17 * 300 + 13.17 * 280 + 52.96 * 200) / 1e6, 1e-6);
});

t('Örnek proje: kontak payı girilince üç ağ için limit üretilir', () => {
  const r = HCirris.analyze(HDemo.build(), { contactMilliOhm: 6.7 });
  eq(r.summary.withLimit, 3);
  r.nets.filter((n) => n.limitOhm != null).forEach((n) => {
    ok(n.limitOhm > n.pathOhm, 'limit ham bakır direncinden büyük olmalı: ' + n.label);
  });
});

t('Örnek projede eklenen kurallar başka kategorileri bozmadı', () => {
  const res = HDrc.check(HDemo.build());
  eq(res.summary.error, 0, 'örnek projede hata olmamalı');
  res.findings.forEach((f) => ok(f.ruleId && f.severity && f.message, 'bulgu şekli korunmalı'));
});

/* ================= 11) DAYANIKLILIK ================= */

console.log('\n--- Boş / bozuk proje dayanıklılığı ---');

t('null / undefined / sayı durumunda çökmez', () => {
  [null, undefined, 0, 'abc', []].forEach((bad) => {
    const r = HCirris.analyze(bad, {});
    eq(r.nets.length, 0, String(bad));
    eq(r.summary.netCount, 0);
  });
});

t('Boş proje boş sonuç verir', () => {
  const r = HCirris.analyze(empty(), {});
  eq(r.nets.length, 0);
  eq(r.summary.measurable, 0);
});

t('Uçları tanımsız kablo çökertmez', () => {
  const s = empty();
  s.wires.push({ id: 'w1', endA: null, endB: null, awg: '22', lengthMm: 100 });
  s.wires.push({ id: 'w2' });
  s.wires.push(null);
  const r = HCirris.analyze(s, {});
  eq(r.nets.length, 0, 'çözülemeyen uçlar ağ kurmaz');
});

t('Var olmayan varlığa işaret eden uç çökertmez', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  w(s, pinEnd(j1, 0), { kind: 'connector', refId: 'yok-boyle-bir-id', pinId: 'x' });
  const r = HCirris.analyze(s, {});
  eq(r.nets.length, 0);
  ok(HDrc.check(s).findings.some((f) => f.ruleId === 'wire-dangling-end'), 'ayrı kural raporlar');
});

t('Kendi üstüne kapanan kablo çökertmez', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j1, 0));
  const r = HCirris.analyze(s, {});
  ok(r.nets.length <= 1);
  r.nets.forEach((n) => eq(n.pathOhm, null, 'kendi üstüne kapanan kabloda ölçüm yolu yoktur'));
});

t('Bozuk kablo listesi (dizi değil) çökertmez', () => {
  const s = empty();
  s.wires = 'bozuk';
  eq(HCirris.analyze(s, {}).nets.length, 0);
  s.cables = 'bozuk';
  eq(HCirris.analyze(s, {}).nets.length, 0);
});

t('Test edilebilirlik kuralları bozuk projede bulgu yerine hata fırlatmaz', () => {
  const s = empty();
  s.wires.push({ id: 'w1', endA: { kind: 'node' }, endB: null });
  s.nodes.push(null);
  TESTABILITY_IDS.forEach((id) => {
    const f = rule(s, id);
    ok(Array.isArray(f), id + ' dizi döndürmeli');
    f.forEach((x) => ok(x.message.indexOf('çalıştırılamadı') < 0, id + ' çalışmalı'));
  });
});

t('Çok büyük ağ makul sürede biter', () => {
  const s = empty();
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  for (let i = 0; i < 60; i++) {
    const c = conn(s, 'J' + i, ['A']);
    w(s, pinEnd(c, 0), nodeEnd(sp), { lengthMm: 100 + i });
  }
  const t0 = Date.now();
  const r = HCirris.analyze(s, { contactMilliOhm: 5 });
  ok(Date.now() - t0 < 4000, 'süre: ' + (Date.now() - t0) + ' ms');
  eq(r.nets.length, 1);
  eq(r.nets[0].accessPoints.length, 60);
  ok(r.nets[0].limitOhm != null);
});

/* ================= 12) ADAPTÖR / TEST NOKTASI HARİTASI ================= */

console.log('\n--- Adaptör / test noktası haritası: savunmacı okuma ---');

/* Aşağıdaki testlerin ÇOĞU `connector.testAdapter` alanını hiç kurmaz:
 * alan şemaya başka bir ajan tarafından ekleniyor, henüz olmayabilir. */

function amap(s, p) { return HCirris.adapterMap(s, p || {}); }
function rowOf(res, label) { return res.rows.find((r) => r.label === label) || null; }
function issuesOf(res, id) { return res.issues.filter((f) => f.id === id); }

t('Şema alanı SİLİNMİŞKEN çökmez ve varsayılan üretir', () => {
  /* Alan `core/schema.js`'e başka bir ajan tarafından ekleniyor. Bu modül alanın
   * varlığına GÜVENMEZ; aşağıda alan kasıtlı olarak silinir. Alan hiç eklenmemiş
   * olsaydı da bu test aynı şeyi sınardı. */
  const s = empty();
  const j1 = conn(s, 'J1', ['A', 'B']);
  delete j1.testAdapter;
  const r = amap(s);
  eq(r.rows.length, 3, 'iki sinyal pini + gövde pini');
  eq(r.adapters.length, 1);
  ok(r.rows.every((x) => x.point > 0), 'her pin numara almalı');
  eq(j1.testAdapter, undefined, 'salt okuma alanı YAZMAMALI');
});

t('readTestAdapter bozuk / eksik alanda varsayılan döndürür', () => {
  [undefined, null, 0, 'abc', [], { pointMap: 'x' }, { adapterId: 5 }].forEach((bad) => {
    const r = HCirris.readTestAdapter({ testAdapter: bad });
    eq(typeof r.adapterId, 'string', String(bad));
    ok(r.pointMap && typeof r.pointMap === 'object', String(bad));
  });
  eq(HCirris.readTestAdapter(null).adapterId, '');
  eq(HCirris.readTestAdapter({ testAdapter: { adapterId: 5 } }).adapterId, '5');
});

console.log('\n--- Otomatik numaralandırma ---');

/* NOT: HSchema.addConnector pin NUMARALARINI '1', '2', … diye üretir (sinyal
 * adı ayrı bir alandır), gövde pini 'SH'. Bu yüzden aşağıdaki etiketler
 * 'J1-1' biçimindedir; örnek proje ve W-2201 kütüphaneden 'A', 'B' alır. */

t('Adaptör başına 1\'den ardışık, çakışmasız', () => {
  const s = empty();
  conn(s, 'J1', ['SIG1', 'SIG2', 'SIG3']);
  conn(s, 'J2', ['SIG1']);
  const r = amap(s);
  eq(r.adapters.length, 2, 'varsayılan: her konektöre kendi adaptörü');
  eq(rowOf(r, 'J1-1').point, 1);
  eq(rowOf(r, 'J1-2').point, 2);
  eq(rowOf(r, 'J1-3').point, 3);
  eq(rowOf(r, 'J1-SH').point, 4, 'gövde pini konektörün SONUNDA');
  eq(rowOf(r, 'J2-1').point, 1, 'yeni adaptörde numara 1\'den başlar');
  eq(rowOf(r, 'J2-1').adapterId, 'ADP-2');
});

t('Aynı adaptörde iki konektör numarayı PAYLAŞIR, çakışmaz', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1', 'SIG2']);
  const j2 = conn(s, 'J2', ['SIG1']);
  HCirris.setAdapterId(j1, 'PLAKA-1');
  HCirris.setAdapterId(j2, 'PLAKA-1');
  const r = amap(s);
  eq(r.adapters.length, 1);
  eq(r.adapters[0].pointCount, 5, 'J1: 2+SH, J2: 1+SH');
  const pts = r.rows.map((x) => x.point);
  eq(new Set(pts).size, pts.length, 'aynı adaptörde numara tekrar etmemeli');
  eq(rowOf(r, 'J2-1').point, 4, 'J1 blokundan sonra devam eder');
  eq(rowOf(r, 'J2-SH').point, 5);
});

t('Atama DETERMİNİSTİKTİR — aynı proje iki kez, aynı sonuç', () => {
  const s = HDemo.build();
  const a = amap(s).rows.map((x) => x.label + '=' + x.adapterId + ':' + x.point).join(',');
  const b = amap(s).rows.map((x) => x.label + '=' + x.adapterId + ':' + x.point).join(',');
  const c = amap(HDemo.build()).rows.map((x) => x.label + '=' + x.adapterId + ':' + x.point).join(',');
  eq(a, b, 'aynı nesne');
  eq(a, c, 'yeniden kurulan aynı proje');
});

t('Kabloya bağlı OLMAYAN pin de numaralanır (izolasyon denetimi)', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1', 'SIG2']), j2 = conn(s, 'J2', ['SIG1']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0));
  const r = amap(s);
  const b = rowOf(r, 'J1-2');
  ok(b, 'boşta kalan pin tabloda olmalı');
  eq(b.wired, false);
  ok(b.point > 0, 'haritada olmayan noktaya kaçmış tel görülemez');
  eq(rowOf(r, 'J1-1').wired, true);
});

console.log('\n--- Elle atama korunur ---');

t('Elle girilen numara korunur, otomatik atama ÜZERİNDEN ATLAR', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1', 'SIG2', 'SIG3']);
  const pins = HSchema.signalPins(j1);
  HCirris.setPoint(j1, pins[1].id, 14);          /* J1-2 → 14 */
  const r = amap(s);
  eq(rowOf(r, 'J1-2').point, 14);
  eq(rowOf(r, 'J1-2').source, 'manual');
  eq(rowOf(r, 'J1-1').point, 1);
  eq(rowOf(r, 'J1-3').point, 2, '14 ayrılmış, otomatik onu atlar');
  eq(rowOf(r, 'J1-SH').point, 3);
  eq(issuesOf(r, 'nokta-cakismasi').length, 0);
});

t('Otomatik sayaç ayrılmış numaraya çarpınca atlar', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1', 'SIG2', 'SIG3', 'SIG4']);
  const pins = HSchema.signalPins(j1);
  HCirris.setPoint(j1, pins[3].id, 2);           /* J1-4 → 2 (elle) */
  const r = amap(s);
  eq(rowOf(r, 'J1-1').point, 1);
  eq(rowOf(r, 'J1-2').point, 3, '2 ayrılmış');
  eq(rowOf(r, 'J1-3').point, 4);
  eq(rowOf(r, 'J1-4').point, 2);
});

t('Boş değer yazmak elle atamayı geri alır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1', 'SIG2']);
  const pins = HSchema.signalPins(j1);
  HCirris.setPoint(j1, pins[0].id, 9);
  eq(rowOf(amap(s), 'J1-1').source, 'manual');
  HCirris.setPoint(j1, pins[0].id, '');
  eq(rowOf(amap(s), 'J1-1').source, 'auto');
  eq(rowOf(amap(s), 'J1-1').point, 1);
});

t('ensureAdapter alanı çalışma anında üretir, mevcut veriyi bozmaz', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  const ta = HCirris.ensureAdapter(j1);
  ok(ta && typeof ta === 'object');
  eq(ta.adapterId, '');
  eq(Object.keys(ta.pointMap).length, 0);
  ta.pointMap['x'] = 3;
  HCirris.ensureAdapter(j1);
  eq(j1.testAdapter.pointMap['x'], 3, 'ikinci çağrı var olanı silmemeli');
  eq(HCirris.ensureAdapter(null), null, 'bozuk girdide çökmez');
});

console.log('\n--- Çakışma / eksik / kapasite denetimi ---');

t('ÇAKIŞMA: aynı adaptörde aynı nokta iki pine verilmiş', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1', 'SIG2']);
  const pins = HSchema.signalPins(j1);
  HCirris.setPoint(j1, pins[0].id, 7);
  HCirris.setPoint(j1, pins[1].id, 7);
  const r = amap(s);
  const f = issuesOf(r, 'nokta-cakismasi');
  eq(f.length, 1);
  eq(f[0].severity, 'error');
  eq(f[0].point, 7);
  ok(f[0].message.indexOf('J1-1') >= 0 && f[0].message.indexOf('J1-2') >= 0);
  eq(rowOf(r, 'J1-1').issues.indexOf('nokta-cakismasi') >= 0, true);
});

t('FARKLI adaptörlerdeki aynı numara çakışma DEĞİLDİR', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1']), j2 = conn(s, 'J2', ['SIG1']);
  HCirris.setPoint(j1, HSchema.signalPins(j1)[0].id, 3);
  HCirris.setPoint(j2, HSchema.signalPins(j2)[0].id, 3);
  eq(issuesOf(amap(s), 'nokta-cakismasi').length, 0, 'nokta adaptör içinde benzersizdir');
});

t('EKSİK: kısmen doldurulmuş haritada atlanan pin uyarılır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1', 'SIG2', 'SIG3']);
  const pins = HSchema.signalPins(j1);
  HCirris.setPoint(j1, pins[0].id, 1);
  HCirris.setPoint(j1, pins[1].id, 2);
  const f = issuesOf(amap(s), 'nokta-eksik');
  eq(f.length, 2, 'J1-3 ve J1-SH');
  eq(f[0].severity, 'warning');
  ok(f[0].message.indexOf('doğrulayıp onaylayın') >= 0);
});

t('EKSİK yanlış alarm vermez: hiç kayıt yoksa tablo zaten öneridir', () => {
  const s = empty();
  conn(s, 'J1', ['SIG1', 'SIG2', 'SIG3']);
  const r = amap(s);
  eq(issuesOf(r, 'nokta-eksik').length, 0);
  eq(r.summary.storedCount, 0);
  eq(r.summary.autoCount, r.summary.pointCount);
});

t('GEÇERSİZ: pozitif tam sayı olmayan değer hata verir ve otomatiğe döner', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1', 'SIG2']);
  const pins = HSchema.signalPins(j1);
  /* Elle bozulmuş / eski dosyadan gelmiş harita: setPoint bunu yazmaz. */
  j1.testAdapter = { adapterId: '', pointMap: {} };
  j1.testAdapter.pointMap[pins[0].id] = 'abc';
  j1.testAdapter.pointMap[pins[1].id] = -2;
  const r = amap(s);
  eq(issuesOf(r, 'nokta-gecersiz').length, 2);
  eq(issuesOf(r, 'nokta-gecersiz')[0].severity, 'error');
  eq(rowOf(r, 'J1-1').source, 'auto', 'geçersiz değer numaraya dönüşmez');
  ok(rowOf(r, 'J1-1').point > 0);
});

t('pointNo yalnız pozitif tam sayıyı kabul eder', () => {
  eq(HCirris.pointNo(14), 14);
  eq(HCirris.pointNo('14'), 14);
  eq(HCirris.pointNo(0), null);
  eq(HCirris.pointNo(-1), null);
  eq(HCirris.pointNo(2.5), null);
  eq(HCirris.pointNo(''), null);
  eq(HCirris.pointNo('abc'), null);
  eq(HCirris.pointNo(null), null);
});

t('KAPASİTE: aşım yakalanır', () => {
  const s = empty();
  conn(s, 'J1', ['A', 'B', 'C', 'D']);           /* 4 sinyal + SH = 5 nokta */
  eq(issuesOf(amap(s, { adapterPoints: 5 }), 'kapasite-asimi').length, 0, 'tam sığıyor');
  const f = issuesOf(amap(s, { adapterPoints: 3 }), 'kapasite-asimi');
  eq(f.length, 1);
  eq(f[0].severity, 'error');
  eq(f[0].capacity, 3);
  ok(f[0].message.indexOf('5') >= 0);
});

t('KAPASİTE girilmemişse denetim YAPILMAZ (değer uydurulmaz)', () => {
  const s = empty();
  conn(s, 'J1', ['A', 'B', 'C', 'D']);
  const r = amap(s, {});
  eq(r.capacity, null);
  eq(issuesOf(r, 'kapasite-asimi').length, 0);
  eq(r.adapters[0].over, false);
});

t('Elle verilen BÜYÜK numara da kapasiteyi aşar', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  HCirris.setPoint(j1, HSchema.signalPins(j1)[0].id, 400);
  eq(issuesOf(amap(s, { adapterPoints: 64 }), 'kapasite-asimi').length, 1);
});

t('Adaptör seçilmemişse BİLGİ verilir (hata değil)', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  eq(issuesOf(amap(s), 'adaptor-atanmamis')[0].severity, 'info');
  HCirris.setAdapterId(j1, 'PLAKA-A');
  eq(issuesOf(amap(s), 'adaptor-atanmamis').length, 0);
  eq(amap(s).adapters[0].id, 'PLAKA-A');
});

console.log('\n--- Adaptör haritası: dayanıklılık ve gerçek projeler ---');

t('Bozuk proje çökertmez', () => {
  [null, undefined, 0, 'abc', [], {}].forEach((bad) => {
    const r = amap(bad);
    eq(r.rows.length, 0, String(bad));
  });
  const s = empty();
  s.connectors = 'bozuk';
  eq(amap(s).rows.length, 0);
  const s2 = empty();
  s2.connectors.push(null, { id: '' }, { id: 'x', pins: 'bozuk' });
  const r2 = amap(s2);
  eq(r2.rows.length, 0, 'pinsiz / kimliksiz kayıtlar satır üretmez');
});

t('Örnek proje: 3 adaptör, 11 nokta, çakışma yok', () => {
  const r = amap(HDemo.build());
  eq(r.summary.connectorCount, 3);
  eq(r.summary.adapterCount, 3);
  eq(r.summary.pointCount, 11, 'J1 4+SH, J2 3+SH, J3 2+SH');
  eq(r.summary.errorCount, 0);
  eq(r.summary.warningCount, 0);
  eq(rowOf(r, 'J1-A').adapterId, 'ADP-1');
  eq(rowOf(r, 'J1-A').point, 1);
  eq(rowOf(r, 'J3-1').adapterId, 'ADP-3');
});

t('Örnek proje: ağ tablosu erişim noktalarını adaptör adresine çevirebilir', () => {
  const res = HCirris.analyze(HDemo.build(), {});
  const idx = new Map();
  res.adapters.rows.forEach((r) => idx.set(r.connId + ':' + r.pinId, r));
  const n = res.nets.find((x) => x.pathFrom && x.pathFrom.label === 'J1-A');
  ok(n, 'J1-A ↔ J2-A ağı');
  const a = idx.get(n.pathFrom.ref.refId + ':' + n.pathFrom.ref.pinId);
  const b = idx.get(n.pathTo.ref.refId + ':' + n.pathTo.ref.pinId);
  ok(a && b, 'iki uç da haritada olmalı');
  eq(a.adapterId + ':' + a.point, 'ADP-1:1');
  eq(b.adapterId + ':' + b.point, 'ADP-2:1');
});

t('W-2201 test kablajı: 3 adaptör, 17 nokta, bulgu yok', () => {
  if (!W2201) { ok(true, 'dosya yok — atlandı'); return; }
  const r = amap(W2201);
  eq(r.summary.connectorCount, 3);
  eq(r.summary.adapterCount, 3);
  eq(r.summary.pointCount, 17, 'J1 6+SH, J2 6+SH, J3 2+SH');
  eq(r.summary.errorCount, 0);
  eq(r.summary.warningCount, 0);
  eq(rowOf(r, 'J1-A').point, 1);
  eq(rowOf(r, 'J1-SH').point, 7, 'gövde pini sonda');
  eq(rowOf(r, 'J3-SH').wired, false, 'J3 gövdesi boşta ama yine haritalanır');
});

t('W-2201: adaptör kapasitesi 6 verilince iki adaptör aşar', () => {
  if (!W2201) { ok(true, 'dosya yok — atlandı'); return; }
  const f = issuesOf(amap(W2201, { adapterPoints: 6 }), 'kapasite-asimi');
  eq(f.length, 2, 'J1 ve J2 adaptörleri 7 nokta ister');
});

console.log('\n--- Ölçüm yöntemi, fiziksel nokta ve kapsam ---');

t('Fikstür bütçesi yöntemi ve ölçüm belirsizliğini açıkça ister', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { lengthMm: 1000 });
  const p = { contactMilliOhm: 5, strandFactor: 1, tolerancePct: 0 };
  const base = HCirris.analyze(s, p);
  near(base.nets[0].limitOhm, 0.06296);
  eq(base.nets[0].fixtureAdjustedOhm, null);
  eq(base.measurement.method, null);
  eq(base.measurement.missing.length, 4);
  const configured = Object.assign({}, p, {
    measurementMethod: '2-wire', fixtureMilliOhm: '12,5',
    meterUncertaintyMilliOhm: 1.5, meterResolutionMilliOhm: 0.1
  });
  const result = HCirris.analyze(s, configured);
  eq(result.measurement.complete, true);
  eq(result.summary.withFixtureEstimate, 1);
  near(result.nets[0].fixtureAdjustedOhm, 0.07696);
  const bad = HCirris.analyze(s, Object.assign({}, configured, {
    measurementMethod: '3-wire', fixtureMilliOhm: -1, meterResolutionMilliOhm: 0
  }));
  eq(bad.measurement.issues.join(','), 'measurementMethod,fixtureMilliOhm,meterResolutionMilliOhm');
  eq(bad.nets[0].fixtureAdjustedOhm, null);
  const kelvin = HCirris.analyze(s, Object.assign({}, configured, {
    measurementMethod: '4-wire', fixtureMilliOhm: 0
  }));
  eq(kelvin.measurement.complete, true);
  near(kelvin.nets[0].fixtureAdjustedOhm, 0.06446);
  eq(kelvin.summary.fixtureMapped, 0, 'bütçe fiziksel eşleme yerine geçmez');
});

t('Fiziksel eşleme boş, geçersiz ve girilmiş değerleri ayırır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const a = pinEnd(j1, 0), b = pinEnd(j2, 0);
  w(s, a, b);
  HCirris.setAdapterId(j1, 'ADP-2');
  HCirris.setPoint(j1, a.pinId, 12);
  const before = HCirris.analyze(s, {});
  const logical = before.adapters.rows.find((r) => r.pinId === a.pinId);
  eq(logical.logicalAddress, 'ADP-2:12');
  eq(logical.pointStatus, 'entered');
  eq(logical.mappingStatus, 'unmapped');
  eq(logical.physicalPoint, null);
  eq(before.adapters.adapters.length, 2, 'varsayılan ADP-2 açıkça girilmiş ADP-2 ile birleşmez');
  eq(before.nets[0].fixtureMapped, false);
  eq(before.summary.calculable, 1);
  eq(before.coverageIssues.filter((r) => r.code === 'fixture-endpoint-unmapped').length, 1);

  eq(HCirris.setPhysicalPoint(j1, a.pinId, 42), 42);
  eq(HCirris.setPhysicalPoint(j2, b.pinId, '58'), 58);
  eq(HCirris.setPhysicalPoint(j1, a.pinId, 'hatalı'), null);
  const entered = HCirris.analyze(s, {});
  eq(entered.nets[0].pathFrom.physicalPoint, 42);
  eq(entered.nets[0].pathTo.physicalPoint, 58);
  eq(entered.summary.fixtureMapped, 1);
  eq(entered.adapters.summary.physicalCount, 2);
  HCirris.setPhysicalPoint(j1, a.pinId, '  ');
  eq(HCirris.analyze(s, {}).nets[0].pathFrom.fixtureStatus, 'unmapped');
});

t('Fiziksel nokta farklı adaptörlerde de tekil ve cihaz kapasitesi içinde olmalı', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const a = pinEnd(j1, 0), b = pinEnd(j2, 0);
  w(s, a, b);
  HCirris.setPhysicalPoint(j1, a.pinId, 33);
  HCirris.setPhysicalPoint(j2, b.pinId, 33);
  const duplicate = HCirris.analyze(s, { testerPoints: 32 });
  eq(issuesOf(duplicate.adapters, 'cihaz-noktasi-cakismasi').length, 1);
  eq(issuesOf(duplicate.adapters, 'cihaz-kapasite-asimi').length, 2);
  eq(duplicate.nets[0].pathFrom.physicalPoint, null, 'çakışan fiziksel adres ölçümde kullanılamaz');
  eq(duplicate.nets[0].fixtureMapped, false);
  j1.testAdapter.physicalPointMap[a.pinId] = true;
  eq(issuesOf(amap(s), 'cihaz-noktasi-gecersiz').length, 1);
  for (const invalid of [true, [], ' ', '1e2', '0x22', '9007199254740992', 2.01]) {
    eq(HCirris.pointNo(invalid), null, String(invalid));
  }
  eq(HCirris.normalizeParams({ contactMilliOhm: ' ' }).contactMilliOhm, null);
  eq(HCirris.normalizeParams({ contactMilliOhm: true }).contactMilliOhm, null);
});

t('Fiziksel nokta .mah turunda korunur ve eski mantıksal eşleme aynen kalır', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), legacy = conn(s, 'J2', ['A']);
  const a = pinEnd(j1, 0), b = pinEnd(legacy, 0);
  HCirris.setPoint(j1, a.pinId, 5);
  HCirris.setPhysicalPoint(j1, a.pinId, 31);
  HCirris.setPoint(legacy, b.pinId, 2);
  w(s, a, b);
  const result = HProjectFile.read(HProjectFile.stringify(s), HMigrate.migrate).state;
  eq(result.schemaVersion, s.schemaVersion);
  eq(result.connectors[0].testAdapter.pointMap[a.pinId], 5);
  eq(result.connectors[0].testAdapter.physicalPointMap[a.pinId], 31);
  eq(result.connectors[1].testAdapter.pointMap[b.pinId], 2);
  eq(result.connectors[1].testAdapter.physicalPointMap, undefined);
  eq(HCirris.analyze(result, {}).nets[0].fixtureMapped, false);
  eq(result.connectors[1].testAdapter.physicalPointMap, undefined, 'salt analiz eski kayda alan eklemez');
});

t('Tekil pin adayları ayrı gösterilir ve dallanma ucundan süreklilik çıkarılmaz', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A', 'B']), j2 = conn(s, 'J2', ['A']);
  const br = HSchema.addNode(s, { refDes: 'BP1', type: 'breakout' });
  w(s, pinEnd(j1, 0), nodeEnd(br));
  w(s, nodeEnd(br), pinEnd(j2, 0));
  const result = HCirris.analyze(s, { contactMilliOhm: 5 });
  eq(result.summary.calculable, 0);
  eq(result.summary.insufficient, 2);
  eq(result.coverageIssues.filter((r) => r.code === 'breakout-pairing-unknown').length, 2);
  ok(result.coverageIssues.some((r) => r.code === 'no-continuity-nets'));
  eq(result.singlePoints.length, 1, 'bağlanmamış kurgusal SH tekil nokta sayılmaz');
  eq(result.singlePoints[0].pinId, pinEnd(j1, 1).pinId);
  eq(result.singlePoints[0].expected, 'unconnected');
  eq(result.singlePoints[0].physicalPoint, null);
});

t('Manuel terminal erişim noktası olarak kalır ve fiziksel adresi türetilmez', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']);
  const terminal = HSchema.addTerminal(s, { refDes: 'T1' });
  const a = pinEnd(j1, 0);
  w(s, a, termEnd(terminal));
  HCirris.setPhysicalPoint(j1, a.pinId, 1);
  const result = HCirris.analyze(s, {});
  const manual = result.nets[0].accessPoints.find((r) => r.kind === 'terminal');
  eq(manual.fixtureStatus, 'manual');
  eq(manual.physicalPoint, null);
  eq(result.summary.calculable, 1);
  eq(result.summary.fixtureMapped, 0);
});

/* ================= 13) GÖMÜLÜ BİLEŞEN TEST PARAMETRELERİ ================= */

console.log('\n--- Bileşen tipine göre anlamlı parametre kümesi ---');

function ctests(s) { return HCirris.componentTests(s); }
function compRow(s, refDes) {
  return ctests(s).rows.find((r) => r.refDes === refDes) || null;
}
function oneComp(type, opts) {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  const c = HSchema.addComponent(s, Object.assign({ type: type, refDes: 'X1' }, opts || {}));
  w(s, pinEnd(j1, 0), compEnd(c, 0));
  w(s, compEnd(c, 1), pinEnd(j2, 0));
  return { state: s, comp: c };
}

t('Diyot / LED: yön + ileri gerilim ister, direnç istemez', () => {
  ['diode', 'led'].forEach((type) => {
    const r = compRow(oneComp(type).state, 'X1');
    eq(r.mode, 'junction', type);
    eq(r.fields.join(','), 'forwardV,note', type);
    eq(r.needs.join(','), 'forwardV', type);
    eq(r.polar, true, type);
    eq(r.direction.text, 'A → K', type);
  });
});

t('Direnç / termistör: değer + tolerans ister, ileri gerilim istemez', () => {
  ['resistor', 'thermistor'].forEach((type) => {
    const r = compRow(oneComp(type).state, 'X1');
    eq(r.mode, 'resistive', type);
    eq(r.fields.indexOf('forwardV'), -1, type + ' için ileri gerilim anlamsız');
    eq(r.needs.join(','), 'expectedOhm,tolerancePct', type);
    eq(r.polar, false, type);
  });
  eq(compRow(oneComp('thermistor').state, 'X1').asks.join(','), 'note',
    'termistörün direnci sıcaklığa bağlıdır, koşul yazılmalı');
});

t('Sigorta / ferrit / anahtar: KISA DEVRE beklenir, engelleyici alan yok', () => {
  ['fuse', 'ferrite', 'switch'].forEach((type) => {
    const r = compRow(oneComp(type).state, 'X1');
    eq(r.mode, 'short', type);
    eq(r.needs.length, 0, type + ' engelleyici alan istememeli');
    eq(r.blocking, false, type);
    ok(r.expectTr.indexOf('süreklilik') >= 0, type);
  });
  eq(compRow(oneComp('switch').state, 'X1').asks.join(','), 'note', 'anahtarın konumu yazılmalı');
});

t('Kondansatör / TVS: SÜREKLİLİK BEKLENMEZ ve bu açıkça notlanır', () => {
  ['capacitor', 'tvs'].forEach((type) => {
    const r = compRow(oneComp(type).state, 'X1');
    eq(r.mode, 'open', type);
    eq(r.fields.join(','), 'note', type);
    ok(r.notes.join(' ').indexOf('BEKLENMEZ') >= 0, type + ' için açık devre notu');
    eq(r.blocking, false, type);
  });
});

t('Röle: karma — bobin direnci ister, kontak konumu beklenir', () => {
  const r = compRow(oneComp('relay').state, 'X1');
  eq(r.mode, 'mixed');
  eq(r.needs.join(','), 'expectedOhm');
  eq(r.asks.join(','), 'note');
});

t('Kondansatörün kutbu yön DEĞİL, kutup olarak bildirilir', () => {
  const r = compRow(oneComp('capacitor').state, 'X1');
  eq(r.polar, true, 'şemada polar');
  ok(r.direction.tr.indexOf('Kutuplu') >= 0);
  ok(r.direction.tr.indexOf('İletim yönü') < 0, 'kondansatörde iletim yönü yoktur');
});

t('Yön MODELDEN türetilir — kullanıcıya tekrar sorulmaz', () => {
  /* Kaynak: HSchema.COMPONENT_TYPES.polar + pin adları. */
  const d = HCirris.componentDirection({ type: 'diode', pins: [{ num: 'A' }, { num: 'K' }] });
  eq(d.polar, true); eq(d.from, 'A'); eq(d.to, 'K');
  const rr = HCirris.componentDirection({ type: 'resistor', pins: [{ num: '1' }, { num: '2' }] });
  eq(rr.polar, false); eq(rr.text, '');
  /* Pinleri hiç olmayan kayıt tip tanımından okur, çökmez. */
  eq(HCirris.componentDirection({ type: 'diode' }).text, 'A → K');
  eq(HCirris.componentDirection(null).text, '');
});

console.log('\n--- Parametresiz bileşenin bildirilmesi ---');

t('Parametresi girilmemiş diyot: "test programı üretilemez"', () => {
  const res = ctests(oneComp('diode', { value: '1N4007' }).state);
  const r = res.rows[0];
  eq(r.blocking, true);
  eq(r.ready, false);
  eq(r.missing.join(','), 'forwardV');
  ok(r.notes.join(' ').indexOf('test programı üretilemez') >= 0);
  ok(r.notes.join(' ').indexOf('veri sayfasından') >= 0, 'nereden alınacağı yazılmalı');
  const f = res.issues.filter((x) => x.id === 'bilesen-tanimsiz');
  eq(f.length, 1);
  eq(f[0].severity, 'error');
  ok(f[0].message.indexOf('üretilemez') >= 0);
});

t('Parametre girilince engel kalkar', () => {
  const c = oneComp('diode');
  HCirris.setComponentTest(c.comp, 'forwardV', '1.1');
  const r = compRow(c.state, 'X1');
  eq(r.blocking, false);
  eq(r.ready, true);
  eq(r.missing.length, 0);
  eq(r.test.forwardV, '1.1');
});

t('Sayı beklenen alana metin yazılırsa engelleyici hata', () => {
  const c = oneComp('resistor');
  HCirris.setComponentTest(c.comp, 'expectedOhm', 'yüz ohm');
  HCirris.setComponentTest(c.comp, 'tolerancePct', '1');
  const r = compRow(c.state, 'X1');
  eq(r.invalid.join(','), 'expectedOhm');
  eq(r.blocking, true);
});

t('Bağlanmamış eleman ayrıca notlanır', () => {
  const s = empty();
  HSchema.addComponent(s, { type: 'fuse', refDes: 'F1' });
  const r = compRow(s, 'F1');
  eq(r.wiredLegs, 0);
  ok(r.notes.join(' ').indexOf('bağlı değil') >= 0);
  eq(ctests(s).summary.unwired, 1);
});

t('Tanınmayan tip: engellemez, bilgi bulgusu verir', () => {
  const s = empty();
  const c = HSchema.addComponent(s, { type: 'diode', refDes: 'X9' });
  c.type = 'kuantum-kapisi';
  const res = ctests(s);
  eq(res.rows[0].known, false);
  eq(res.rows[0].blocking, false, 'uydurma engel konmaz');
  const f = res.issues.filter((x) => x.id === 'bilesen-tip-taninmadi');
  eq(f.length, 1);
  eq(f[0].severity, 'info');
});

t('Bileşenin iki bacağı aynı iletken ağıyla köprülenmişse ayrı ölçüm eksik kalır', () => {
  const c = oneComp('resistor');
  HCirris.setComponentTest(c.comp, 'expectedOhm', '47');
  HCirris.setComponentTest(c.comp, 'tolerancePct', '5');
  w(c.state, pinEnd(c.state.connectors[0], 0), pinEnd(c.state.connectors[1], 0));
  const row = compRow(c.state, 'X1');
  eq(row.reachability, 'bypassed');
  eq(row.blocking, false);
  eq(row.executionBlocking, true);
  eq(row.ready, false);
});

t('Bileşenin boş bırakılmış kablo ucu topolojide erişilebilir sayılmaz', () => {
  const c = oneComp('diode');
  HCirris.setComponentTest(c.comp, 'forwardV', '0,72');
  c.state.wires[1].endB = null;
  const row = compRow(c.state, 'X1');
  eq(row.reachability, 'unreachable');
  eq(row.wiredLegs, 2);
  eq(row.executionBlocking, true);
  eq(row.ready, false);
});

t('Bileşen fiziksel fikstür ve anahtar koşulu tamamlanınca kapsanır', () => {
  const c = oneComp('switch');
  c.state.connectors.forEach((connector, i) => {
    HCirris.setPhysicalPoint(connector, pinEnd(connector, 0).pinId, i + 1);
  });
  const unconfigured = HCirris.analyze(c.state, {}).components.rows[0];
  eq(unconfigured.fixtureMapped, true);
  eq(unconfigured.executionBlocking, true);
  HCirris.setComponentTest(c.comp, 'note', 'Testte anahtar kapalı');
  const row = HCirris.analyze(c.state, {}).components.rows[0];
  eq(row.reachability, 'reachable');
  eq(row.ready, true);
  eq(row.executionBlocking, false);
});

t('Bilinmeyen bileşen açık devre olarak varsayılmaz', () => {
  const c = oneComp('diode');
  c.comp.type = 'constructor';
  const row = compRow(c.state, 'X1');
  eq(row.mode, 'unknown');
  eq(row.reachability, 'unknown');
  eq(row.executionBlocking, true);
  eq(row.blocking, false);
});

t('Bileşen sayıları pozitif ve birimler büyük/küçük harfe duyarlı', () => {
  const c = oneComp('resistor');
  HCirris.setComponentTest(c.comp, 'expectedOhm', '-4');
  HCirris.setComponentTest(c.comp, 'tolerancePct', '101');
  eq(compRow(c.state, 'X1').invalid.join(','), 'expectedOhm,tolerancePct');
  eq(HCirris.readOhmFromText('10 mΩ'), 0.01);
  eq(HCirris.readOhmFromText('10 MΩ'), 10000000);
  eq(HCirris.readTolFromText('-5%'), null);
  c.comp.test.expectedOhm = [47];
  c.comp.test.tolerancePct = true;
  eq(compRow(c.state, 'X1').invalid.join(','), 'expectedOhm,tolerancePct');
  const sw = oneComp('switch');
  sw.comp.test = { note: { test: 'kapalı' } };
  eq(compRow(sw.state, 'X1').executionBlocking, true);
  eq(HCirris.componentDirection({ type: 'tvs' }).tr, 'Kutup bilgisi belirtilmedi');
});

console.log('\n--- Uydurma veri yasağı ---');

t('component.test alanı SİLİNMİŞKEN çökmez, alanlar boş okunur', () => {
  /* Alan `core/schema.js`'e başka bir ajan tarafından ekleniyor; bu modül
   * varlığına güvenmez. Alan aşağıda kasıtlı olarak silinir. */
  const c = oneComp('resistor');
  delete c.comp.test;
  const r = compRow(c.state, 'X1');
  eq(c.comp.test, undefined, 'salt okuma alanı YAZMAMALI');
  eq(r.test.forwardV, '');
  eq(r.test.expectedOhm, '');
  eq(r.test.tolerancePct, '');
  eq(r.test.note, '');
  eq(r.blocking, true, 'boş alan engelleyicidir, varsayılan uydurulmaz');
});

t('readComponentTest bozuk alanda çökmez', () => {
  [undefined, null, 0, 'abc', [], { forwardV: 5 }].forEach((bad) => {
    const r = HCirris.readComponentTest({ test: bad });
    eq(typeof r.forwardV, 'string', String(bad));
  });
  eq(HCirris.readComponentTest({ test: { forwardV: 5 } }).forwardV, '5');
  eq(HCirris.readComponentTest(null).note, '');
});

t('İLERİ GERİLİM serbest metinden HİÇ okunmaz', () => {
  /* Örnek projedeki diyotun künyesi "1 A / 1000 V" yazar; 1000 V TERS DAYANMA
   * gerilimidir. Okunsaydı sessizce yanlış test parametresi üretilirdi. */
  const c = oneComp('diode', { value: '1N4007', rating: '1 A / 1000 V' });
  const r = compRow(c.state, 'X1');
  eq(r.suggestions.forwardV, undefined, 'ileri gerilim için öneri üretilmemeli');
  eq(r.test.forwardV, '');
  eq(r.blocking, true);
});

t('Direnç değeri yalnız KESİN biçimlerde okunur', () => {
  eq(HCirris.readOhmFromText('100'), 100);
  eq(HCirris.readOhmFromText('100R'), 100);
  eq(HCirris.readOhmFromText('100 Ω'), 100);
  eq(HCirris.readOhmFromText('4.7k'), 4700);
  eq(HCirris.readOhmFromText('4,7k'), 4700);
  eq(HCirris.readOhmFromText('4k7'), 4700, 'IEC 60062 yazımı');
  eq(HCirris.readOhmFromText('4R7'), 4.7);
  eq(HCirris.readOhmFromText('2M2'), 2200000);
  eq(HCirris.readOhmFromText('10 kohm'), 10000);
});

t('Belirsiz metinden direnç OKUNMAZ', () => {
  ['', '1N4007', '10k 1/4W', 'yaklaşık 100', '100-120', 'PTC', '1 A / 1000 V', '0', '-5']
    .forEach((s) => eq(HCirris.readOhmFromText(s), null, s));
});

t('Tolerans yalnız tek ve açık yüzdeyken okunur', () => {
  eq(HCirris.readTolFromText('±1%'), 1);
  eq(HCirris.readTolFromText('%5'), 5);
  eq(HCirris.readTolFromText('1/4W ±5%'), 5);
  eq(HCirris.readTolFromText('±1% ±5%'), null, 'birden çok yüzde belirsizdir');
  eq(HCirris.readTolFromText('1/4W'), null);
  eq(HCirris.readTolFromText(''), null);
});

t('Metinden okunan değer KENDİLİĞİNDEN YAZILMAZ, öneri kalır', () => {
  const c = oneComp('resistor', { value: '4k7' });
  const r = compRow(c.state, 'X1');
  eq(r.suggestions.expectedOhm, 4700, 'öneri üretilir');
  eq(r.test.expectedOhm, '', 'alan boş kalmalı — onay kullanıcınındır');
  eq(r.blocking, true, 'öneri, tanımlanmış saymaz');
  /* Öneri üretmek şema alanına DOKUNMAZ; alan silinmişse silinmiş kalır. */
  const c2 = oneComp('resistor', { value: '4k7' });
  delete c2.comp.test;
  eq(compRow(c2.state, 'X1').suggestions.expectedOhm, 4700);
  eq(c2.comp.test, undefined, 'öneri yolu alanı oluşturmaz');
});

t('Alan doluysa öneri üretilmez', () => {
  const c = oneComp('resistor', { value: '4k7' });
  HCirris.setComponentTest(c.comp, 'expectedOhm', '4700');
  eq(compRow(c.state, 'X1').suggestions.expectedOhm, undefined);
});

t('setComponentTest yalnız tanımlı alanları yazar', () => {
  const c = oneComp('diode');
  eq(HCirris.setComponentTest(c.comp, 'forwardV', ' 0,7 '), '0,7', 'kırpılır');
  eq(HCirris.setComponentTest(c.comp, 'uydurmaAlan', 'x'), null);
  eq(c.comp.test.uydurmaAlan, undefined);
});

console.log('\n--- Bileşen tablosu: gerçek projeler ---');

t('Örnek proje: tek eleman (D1), tanımsız ve bildirilmiş', () => {
  const res = ctests(HDemo.build());
  eq(res.summary.total, 1);
  eq(res.summary.blocking, 1);
  eq(res.summary.ready, 0);
  const d = res.rows[0];
  eq(d.refDes, 'D1');
  eq(d.type, 'diode');
  eq(d.value, '1N4007');
  eq(d.direction.text, 'A → K');
  eq(d.missing.join(','), 'forwardV');
});

t('Örnek proje: diyot bacakları ağ erişim noktalarına bağlanır', () => {
  const res = HCirris.analyze(HDemo.build(), {});
  const d = res.components.rows[0];
  eq(d.legs.length, 2);
  const k = d.legs.find((l) => l.num === 'K');
  ok(k && k.accessPoints.length, 'katot yakası erişilebilir bir ağda');
  ok(k.accessPoints.indexOf('J3-1') >= 0);
});

t('W-2201 test kablajı: hat üstü eleman yok, tablo boş ve sessiz', () => {
  if (!W2201) { ok(true, 'dosya yok — atlandı'); return; }
  const res = ctests(W2201);
  eq(res.rows.length, 0);
  eq(res.issues.length, 0);
  eq(res.summary.blocking, 0);
});

t('componentTests bozuk projede çökmez', () => {
  [null, undefined, 0, 'abc', [], {}].forEach((bad) => eq(ctests(bad).rows.length, 0, String(bad)));
  const s = empty();
  s.components = 'bozuk';
  eq(ctests(s).rows.length, 0);
  const s2 = empty();
  s2.components.push(null, { id: '' }, { id: 'c1' });
  eq(ctests(s2).rows.length, 1, 'kimliksiz kayıtlar elenir, kalan çökertmez');
});

/* ================= 14) analyze() bütünlüğü ve CSV ================= */

console.log('\n--- analyze() bütünlüğü ---');

t('analyze() ağ tablosunun YANINDA harita ve bileşen tablosunu da verir', () => {
  const r = HCirris.analyze(HDemo.build(), {});
  ok(r.nets.length, 'ağ tablosu korunmalı');
  ok(r.summary.netCount === 7, 'eski özet korunmalı');
  ok(r.adapters && r.adapters.rows.length === 11);
  ok(r.components && r.components.rows.length === 1);
});

t('Ağ çözümlenemeyen projede bile harita üretilir', () => {
  /* Hiç kablo yok: ağ yok, ama konektör pinleri yine numaralanabilir. */
  const s = empty();
  conn(s, 'J1', ['A', 'B']);
  const r = HCirris.analyze(s, {});
  eq(r.nets.length, 0);
  eq(r.adapters.rows.length, 3);
});

t('Bozuk projede analyze() yeni alanları boş ama TANIMLI döndürür', () => {
  [null, undefined, 0, 'abc', []].forEach((bad) => {
    const r = HCirris.analyze(bad, {});
    ok(r.adapters && Array.isArray(r.adapters.rows), String(bad));
    ok(r.components && Array.isArray(r.components.rows), String(bad));
  });
});

t('adapterPoints parametresi normalleştirilir ve eski alanları bozmaz', () => {
  eq(HCirris.normalizeParams({}).adapterPoints, null, 'varsayılanı yok');
  eq(HCirris.normalizeParams({ adapterPoints: 64 }).adapterPoints, 64);
  eq(HCirris.normalizeParams({ adapterPoints: 'abc' }).adapterPoints, null);
  eq(HCirris.normalizeParams({ adapterPoints: 0 }).adapterPoints, 1, 'aralığa kırpılır');
  eq(HCirris.normalizeParams({}).tolerancePct, 10, 'eski parametreler korunmalı');
  eq(HCirris.normalizeParams({}).contactMilliOhm, null);
});

console.log('\n--- CSV dışa aktarımı (ui/cirris.js) ---');

function csvOf(s) {
  HCirrisUi.init({ container: null, getState: () => s });
  return HCirrisUi.toCsv(s);
}

t('CSV ağ, adaptör, bileşen ve bulguları insan tarafından okunur taslak olarak taşıyor', () => {
  const csv = csvOf(HDemo.build());
  ok(csv.indexOf('1) AĞ TABLOSU') >= 0, 'ağ tablosu');
  ok(csv.indexOf('2) ADAPTÖR / TEST NOKTASI HARİTASI') >= 0, 'nokta haritası');
  ok(csv.indexOf('3) GÖMÜLÜ BİLEŞEN TEST PARAMETRELERİ') >= 0, 'bileşen tablosu');
  ok(csv.indexOf('4) BULGULAR') >= 0, 'bulgular');
  ok(csv.indexOf('Tasarım Tahmini (Ω)') >= 0);
  ok(csv.indexOf('Ölçüm Paylarıyla Tahmin (Ω)') >= 0);
  ok(csv.indexOf('İnsan tarafından okunur tezgâh taslağı') >= 0);
  ok(csv.indexOf('Ağ Toplam İletken Direnci (Ω)') >= 0);
  ok(csv.indexOf('Kontak Sayısı') >= 0);
});

t('CSV yerel öneri ve fiziksel cihaz adresini ayrı gösterir', () => {
  const s = HDemo.build();
  const a = s.connectors[0];
  const b = s.connectors[1];
  const proposed = csvOf(s);
  ok(proposed.includes('ADP-1:1 · yerel öneri ↔ ADP-2:1 · yerel öneri'));
  ok(proposed.includes('Fiziksel Cihaz Noktası'));
  HCirris.setPhysicalPoint(a, pinEnd(a, 0).pinId, 18);
  HCirris.setPhysicalPoint(b, pinEnd(b, 0).pinId, 29);
  const mapped = csvOf(s);
  ok(mapped.includes('Cihaz 18 ↔ Cihaz 29'), 'fiziksel ölçüm yolu');
  ok(mapped.includes('"18";"girildi · tezgâhta doğrulanacak"'));
});

t('CSV nokta haritası satırları ve adaptör özeti taşır', () => {
  const csv = csvOf(HDemo.build());
  ok(csv.indexOf('"# Adaptör ADP-1";"J1"') >= 0, 'adaptör özeti');
  ok(csv.indexOf('"J1";"ADC Ünitesi";"A";"ADC1_SIGNAL";"evet";"ADP-1";"1";"otomatik"') >= 0);
});

t('CSV tanımsız bileşeni açıkça bildirir ve uydurma değer yazmaz', () => {
  const csv = csvOf(HDemo.build());
  ok(csv.indexOf('Test bilgisi veya erişim eksik') >= 0);
  ok(csv.indexOf('GİRİLMEDİ') >= 0, 'boş alan "GİRİLMEDİ" yazılır');
  ok(csv.indexOf('ilgisiz') >= 0, 'tip için anlamsız alan ayırt edilir');
});

t('CSV parametre başlığında adaptör nokta sayısı da var', () => {
  const csv = csvOf(HDemo.build());
  ok(csv.indexOf('# Adaptör nokta sayısı') >= 0);
  ok(csv.indexOf('cihaz programı DEĞİLDİR') >= 0, 'cihaz dosyası olmadığı notu korunmalı');
});

t('CSV boş projede çökmez', () => {
  const csv = csvOf(empty());
  ok(csv.length > 0);
  ok(csv.indexOf('Konektör yok') < 0, 'başlıklar yine yazılır');
});

t('CSV W-2201 üzerinde 17 nokta satırı üretir', () => {
  if (!W2201) { ok(true, 'dosya yok — atlandı'); return; }
  const csv = csvOf(W2201);
  const lines = csv.split('\r\n');
  const start = lines.findIndex((l) => l.indexOf('"Konektör";"Konektör Adı"') >= 0);
  ok(start > 0, 'harita başlığı bulunmalı');
  let n = 0;
  for (let i = start + 1; i < lines.length && lines[i] !== ''; i++) n++;
  eq(n, 17);
  ok(csv.indexOf('"J1";"Uçuş Kontrol Bilgisayarı (FCC)";"A";"28V_PWR";"evet";"ADP-1";"1"') >= 0);
});

/* ================= 15) SAYFA (ui/cirris.js) — sahte DOM =================
 *
 * `tests/viewsearch-test.js` ile aynı kalıp: gerçek bir tarayıcı olmadan
 * sayfanın ürettiği düğüm ağacı kurulur ve içeriği denetlenir. Burada asıl
 * soru şudur: iki yeni tablo GERÇEKTEN üretiliyor mu, mevcut ağ tablosu
 * duruyor mu, ve alanlara yazınca proje verisi değişiyor mu.
 */

console.log('\n--- Cirris sayfası (sahte DOM) ---');

function makeNode(tag) {
  const node = {
    tagName: tag, children: [], attrs: {}, style: {}, classes: {},
    className: '', textContent: '', value: '', placeholder: '', title: '', type: '',
    handlers: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    addEventListener(type, fn) { (this.handlers[type] = this.handlers[type] || []).push(fn); },
    removeEventListener() { },
    dispatch(type) { (this.handlers[type] || []).forEach((fn) => fn({})); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    focus() { },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; }
  };
  /* innerHTML = '' düğümleri gerçekten temizlemelidir (kısmi yenilemeler
   * bunu kullanıyor); aksi hâlde tablolar üst üste birikir. */
  let html = '';
  Object.defineProperty(node, 'innerHTML', {
    get() { return html; },
    set(v) { html = String(v); if (html === '') node.children.length = 0; }
  });
  node.classList = {
    add(c) { node.classes[c] = true; },
    remove(c) { delete node.classes[c]; },
    contains(c) { return !!node.classes[c]; }
  };
  return node;
}

sandbox.document = {
  createElement: (tag) => makeNode(tag),
  createElementNS: (ns, tag) => makeNode(tag),
  getElementById: () => null,
  querySelectorAll: () => [],
  querySelector: () => null,
  addEventListener: () => { },
  body: makeNode('body')
};

/* Ağaçtaki tüm metin (başlık ve etiket denetimi için). */
function allText(node) {
  if (!node) return '';
  return String(node.textContent || '') + node.children.map(allText).join(' ');
}
function findAll(node, pred, out) {
  out = out || [];
  if (!node) return out;
  if (pred(node)) out.push(node);
  node.children.forEach((c) => findAll(c, pred, out));
  return out;
}
function tagsOf(node, tag) { return findAll(node, (n) => n.tagName === tag); }
function renderPage(state) {
  const box = makeNode('div');
  HCirrisUi.init({ container: box, getState: () => state, onEdit: () => { } });
  HCirrisUi.render();
  return box;
}

t('Sayfa çökmeden kurulur ve üç bölümü de içerir', () => {
  const box = renderPage(HDemo.build());
  const txt = allText(box);
  ok(txt.indexOf('Adaptör / Test Noktası Haritası') >= 0, 'nokta haritası başlığı');
  ok(txt.indexOf('Gömülü Bileşen Test Parametreleri') >= 0, 'bileşen tablosu başlığı');
  ok(txt.indexOf('Hesap Parametreleri') >= 0, 'v2.11.0 parametreleri korunmalı');
  ok(txt.indexOf('Test Edilebilirlik Denetimi') >= 0, 'v2.11.0 denetimi korunmalı');
});

t('Ekran taslağı ve tezgâh çıktısını ayrı tanımlar', () => {
  const txt = allText(renderPage(HDemo.build()));
  ok(txt.includes('çizimden bir çalışma taslağı hazırlar'));
  ok(txt.includes('ölçüm sonucu ve üretim onayı Cirris tezgâhında hazırlanır'));
});

t('Mevcut ağ tablosu ve sütunları duruyor', () => {
  const box = renderPage(HDemo.build());
  const txt = allText(box);
  ['Ağ / Sinyal', 'Erişim Noktaları', 'Yol Direnci', 'Tasarım tahmini', 'Ölçüm paylarıyla tahmin', 'Kontak']
    .forEach((h) => ok(txt.indexOf(h) >= 0, h + ' sütunu kaybolmuş'));
  eq(tagsOf(box, 'table').length, 3, 'harita + bileşen + ağ tabloları');
});

t('Ağ erişim noktası önce yerel öneri, eşlenince cihaz adresi gösterir', () => {
  const s = HDemo.build();
  const txt = allText(renderPage(s));
  ok(txt.includes('J1-A · ADP-1:1 · yerel öneri'));
  const j1 = s.connectors[0];
  HCirris.setPhysicalPoint(j1, pinEnd(j1, 0).pinId, 34);
  ok(allText(renderPage(s)).includes('J1-A · Cihaz 34'));
});

/* Nokta alanları data-point-input ile işaretlidir. Eskiden "sayısal ve alt
 * sınırı 1" ölçütüyle aranıyordu; sayfaya bileşen test parametreleri
 * eklenince o ölçüt parametre kutularını da yakaladı ve sayım şişti. */
t('Harita tablosunda her pin için nokta alanı var', () => {
  const box = renderPage(HDemo.build());
  const nums = tagsOf(box, 'input').filter((i) => i.getAttribute && i.getAttribute('data-point-input'));
  eq(nums.length, 11, 'örnek projedeki 11 nokta');
  ok(nums.every((i) => i.value === '' && i.placeholder !== ''),
    'kayıt yokken alan boş, öneri placeholder\'da durur');
});

t('Nokta alanına yazmak PROJE VERİSİNİ değiştirir', () => {
  const s = HDemo.build();
  const box = renderPage(s);
  const inp = tagsOf(box, 'input').filter((i) => i.getAttribute && i.getAttribute('data-point-input'))[0];
  inp.value = '21';
  inp.dispatch('change');
  const j1 = s.connectors[0];
  const ta = HCirris.readTestAdapter(j1);
  eq(Object.keys(ta.pointMap).length, 1, 'harita projeye yazılmalı');
  eq(rowOf(HCirris.adapterMap(s, {}), 'J1-A').point, 21);
  eq(rowOf(HCirris.adapterMap(s, {}), 'J1-A').source, 'manual');
});

t('Cihaz noktası alanı projeye fiziksel eşleme yazar, yerel numara ayrı kalır', () => {
  const s = HDemo.build();
  const box = renderPage(s);
  const byAttr = (attr) => tagsOf(box, 'input').filter((n) => n.getAttribute(attr));
  const physicalInputs = byAttr('data-physical-point-input');
  eq(physicalInputs.length, 11);
  ok(physicalInputs.every((n) => n.value === ''));
  const pp = physicalInputs[0];
  pp.value = '34';
  pp.dispatch('change');
  const j1 = s.connectors[0];
  const id = pinEnd(j1, 0).pinId;
  eq(HCirris.readTestAdapter(j1).physicalPointMap[id], 34);
  eq(HCirris.readTestAdapter(j1).pointMap[id], undefined);
  const local = byAttr('data-point-input')[0];
  local.value = '12';
  local.dispatch('change');
  eq(HCirris.readTestAdapter(j1).pointMap[id], 12);
  eq(HCirris.readTestAdapter(j1).physicalPointMap[id], 34);
  ok(allText(box).includes('J1-A · Cihaz 34'));
});

t('Tezgâh yöntem ve bütçe profili projede saklanır, kullanıcı varsayılanı ayrı kalır', () => {
  const s = HDemo.build();
  const before = JSON.stringify(s);
  const box = renderPage(s);
  const setParameter = (title, value, tag) => {
    const label = findAll(box, (n) => n.tagName === 'label' && allText(n).includes(title))[0];
    ok(label, title + ' etiketli alan');
    const input = tagsOf(label, tag || 'input')[0];
    ok(input, title + ' giriş alanı');
    input.value = value;
    input.dispatch('change');
  };
  try {
    setParameter('Direnç ölçüm yöntemi', '4-wire', 'select');
    setParameter('Kalan fikstür direnci payı', '0');
    setParameter('Cihaz belirsizlik payı', '1.5');
    setParameter('Cihaz çözünürlüğü', '0.1');
    const saved = s.cirrisProfile.params;
    eq(saved.measurementMethod, '4-wire');
    eq(saved.fixtureMilliOhm, 0);
    eq(saved.meterUncertaintyMilliOhm, 1.5);
    eq(saved.meterResolutionMilliOhm, 0.1);
    const original = JSON.parse(before);
    const portable = require('../app/src/renderer/core/project-file.js');
    const restored = portable.read(portable.stringify(s), sandbox.HMigrate.migrate).state;
    eq(HCirrisUi.configuredParams(restored).measurementMethod, '4-wire');
    eq(HCirrisUi.configuredParams(original).measurementMethod, null);
    eq(store['hd.cirris.params'], undefined);
    ok(!allText(renderPage(s)).includes('Ölçüm paylarıyla hesaplama için ölçüm yöntemini'));
    const defaults = findAll(box, (n) => n.tagName === 'button' && allText(n) === 'Kullanıcı varsayılanı yap')[0];
    ok(defaults);
    defaults.dispatch('click');
    eq(JSON.parse(store['hd.cirris.params']).measurementMethod, '4-wire');
    eq(HCirrisUi.configuredParams(original).measurementMethod, '4-wire');
  } finally {
    delete store['hd.cirris.params'];
  }
});

t('Pin izi çizim etiketi, adaptör önerisi ve kayıtlı cihaz noktasını ayrı gösterir', () => {
  const s = HDemo.build();
  const conn = s.connectors[0];
  const pin = HSchema.signalPins(conn)[0];
  HCirris.setPhysicalPoint(conn, pin.id, 34);
  const view = renderPage(s);
  const control = findAll(view, n => n.tagName === 'button' &&
    String(n.className).includes('cirris-trace-pin') && allText(n) === pin.num)[0];
  ok(control);
  control.dispatch('click');
  const outline = findAll(view, n => String(n.className).includes('cirris-trace-chain'))[0];
  ok(allText(outline).includes(conn.refDes + '-' + pin.num));
  ok(allText(outline).includes('Adaptör / fikstür noktası'));
  ok(allText(outline).includes('Kaydedilmiş cihaz kanalı'));
  ok(allText(outline).includes('34'));
});

t('Adaptör adı alanına yazmak konektörleri aynı plakada toplar', () => {
  const s = HDemo.build();
  const box = renderPage(s);
  const texts = tagsOf(box, 'input').filter(i => i.className === 'cirris-adapter-id');
  ok(texts.length >= 3, 'her konektör için bir adaptör alanı');
  texts[0].value = 'PLAKA-A';
  texts[0].dispatch('change');
  texts[1].value = 'PLAKA-A';
  texts[1].dispatch('change');
  const r = HCirris.adapterMap(s, {});
  eq(r.adapters.length, 2, 'J1 + J2 tek plakada, J3 kendi plakasında');
  eq(r.adapters[0].pointCount, 9);
});

t('"Önerilen numaraları projeye yaz" haritayı sabitler', () => {
  const s = HDemo.build();
  const box = renderPage(s);
  const btn = findAll(box, (n) => n.tagName === 'button' &&
    String(n.textContent).indexOf('projeye yaz') >= 0)[0];
  ok(btn, 'düğme bulunmalı');
  btn.dispatch('click');
  const r = HCirris.adapterMap(s, {});
  eq(r.summary.manualCount, 11, 'tüm noktalar elle atanmış sayılır');
  eq(r.summary.autoCount, 0);
  eq(r.summary.errorCount, 0, 'sabitleme çakışma üretmemeli');
  /* Sabitlenen numaralar otomatik atamayla aynı olmalıdır (deterministiklik). */
  eq(rowOf(r, 'J1-A').point, 1);
  eq(rowOf(r, 'J2-A').point, 1);
});

t('"Haritayı temizle" projeyi otomatiğe döndürür', () => {
  const s = HDemo.build();
  const box = renderPage(s);
  findAll(box, (n) => n.tagName === 'button' &&
    String(n.textContent).indexOf('projeye yaz') >= 0)[0].dispatch('click');
  eq(HCirris.adapterMap(s, {}).summary.manualCount, 11);
  const box2 = renderPage(s);
  findAll(box2, (n) => n.tagName === 'button' &&
    String(n.textContent).indexOf('temizle') >= 0)[0].dispatch('click');
  const r = HCirris.adapterMap(s, {});
  eq(r.summary.manualCount, 0);
  eq(r.summary.storedCount, 0);
});

t('Bileşen tablosu yalnız tipe uyan alanları gösterir', () => {
  const s = HDemo.build();                         /* tek eleman: 1N4007 diyot */
  const box = renderPage(s);
  const txt = allText(box);
  ok(txt.indexOf('İleri gerilim *') >= 0, 'diyot için ileri gerilim ZORUNLU alan');
  ok(txt.indexOf('Beklenen direnç') < 0, 'diyot için direnç alanı gösterilmemeli');
  ok(txt.indexOf('Test bilgisi eksik') >= 0);
  ok(txt.indexOf('veri sayfasından girilmelidir') >= 0, 'değerin nereden geleceği yazılmalı');
});

t('Bileşen alanına yazmak PROJE VERİSİNİ değiştirir ve engeli kaldırır', () => {
  const s = HDemo.build();
  const box = renderPage(s);
  const inp = findAll(box, (n) => n.tagName === 'input' &&
    String(n.placeholder).indexOf('veri sayfasından') >= 0)[0];
  ok(inp, 'ileri gerilim alanı bulunmalı');
  inp.value = '1.1';
  inp.dispatch('change');
  eq(HCirris.readComponentTest(s.components[0]).forwardV, '1.1');
  eq(HCirris.componentTests(s).summary.blocking, 0);
});

t('Direnç için "değerden al" düğmesi öneriyi ONAY ile yazar', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['SIG1']), j2 = conn(s, 'J2', ['SIG1']);
  const r1 = HSchema.addComponent(s, { type: 'resistor', refDes: 'R1', value: '4k7' });
  w(s, pinEnd(j1, 0), compEnd(r1, 0));
  w(s, compEnd(r1, 1), pinEnd(j2, 0));
  const box = renderPage(s);
  const btn = findAll(box, (n) => n.tagName === 'button' &&
    String(n.textContent).indexOf('değerden al') >= 0)[0];
  ok(btn, 'öneri düğmesi bulunmalı');
  eq(HCirris.readComponentTest(r1).expectedOhm, '', 'tıklanmadan yazılmamalı');
  btn.dispatch('click');
  eq(HCirris.readComponentTest(r1).expectedOhm, '4700');
});

t('Boş projede sayfa çökmez ve boş uyarıları yazar', () => {
  const txt = allText(renderPage(empty()));
  ok(txt.indexOf('Konektör yok') >= 0);
  ok(txt.indexOf('hat üstü eleman yok') >= 0);
  ok(txt.indexOf('Elektriksel ağ yok') >= 0, 'v2.11.0 boş notu korunmalı');
});

t('W-2201 sayfası kurulur, 17 nokta alanı üretir', () => {
  if (!W2201) { ok(true, 'dosya yok — atlandı'); return; }
  const box = renderPage(W2201);
  const nums = tagsOf(box, 'input').filter((i) => i.getAttribute && i.getAttribute('data-point-input'));
  eq(nums.length, 17);
  ok(allText(box).indexOf('hat üstü eleman yok') >= 0, 'W-2201\'de bileşen yok');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);
