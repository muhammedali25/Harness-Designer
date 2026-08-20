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
  'core/demo.js', 'core/drc.js', 'core/cirris.js'].forEach(load);

const { HSchema, HDrc, HCirris, HDemo, HWireSpec } = sandbox;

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
  ok(n.notes.join(' ').indexOf('uydurulmaz') >= 0, 'gerekçe kullanıcıya yazılmalı');
});

t('Limit formülü: (bakır × örgü × sıcaklık + kontak) × (1 + pay)', () => {
  const s = empty();
  const j1 = conn(s, 'J1', ['A']), j2 = conn(s, 'J2', ['A']);
  w(s, pinEnd(j1, 0), pinEnd(j2, 0), { awg: '22', lengthMm: 1000 });
  const n = HCirris.analyze(s, { contactMilliOhm: 5, tolerancePct: 10, strandFactor: 1.08 }).nets[0];
  const bakir = 0.05296 * 1.08;                 /* 0,0571968 */
  const kontak = 2 * 0.005;                     /* iki kavite → 0,010 */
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
  return HDrc.check(s).findings.filter((f) => f.category === 'testability');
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

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);
