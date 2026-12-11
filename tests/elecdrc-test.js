/* Elektriksel güvenlik kuralları testi
 *   core/drc.js — elektriksel ağ (net) üzerinden çalışan 7 yeni kural:
 *     net-power-ground-short      besleme ile toprak aynı nette (kısa devre)
 *     net-voltage-conflict        aynı nette farklı gerilim seviyeleri
 *     net-power-to-ground-point   besleme hattı gövdeye / ekrana / toprağa bağlı
 *     wire-voltage-over-cable     kablo yalıtım gerilimi aşımı
 *     net-awg-mismatch            aynı nette çok farklı kesitler
 *     splice-current-imbalance    ek noktasında akım dengesizliği
 *     net-multiple-ground-points  çok noktalı topraklama (toprak döngüsü)
 *
 * Her kural için ÜÇ tür test vardır: tetiklenmesi gereken durum, tetiklenMEmesi
 * gereken durum (yanlış alarm denetimi) ve bozuk / eksik veri dayanıklılığı.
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
  'data/wirespec.js', 'data/cables.js', 'core/migrate.js', 'data/teststd.js', 'core/derive.js',
  'core/demo.js', 'core/drc.js'].forEach(load);

const { HSchema, HDrc, HCables, HDemo } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ================= Kurulum yardımcıları ================= */

/* Sinyal adı verilen n pinli konektör. */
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
function w(s, endA, endB, opts) {
  return HSchema.addWire(s, Object.assign({ endA: endA, endB: endB, lengthMm: 200 }, opts || {}));
}
function ids(state, ruleId) { return HDrc.checkRule(state, ruleId); }
function hit(state, ruleId) { return ids(state, ruleId).length > 0; }

/* İki konektörü tek kabloyla bağlayan en küçük proje. */
function pair(sigA, sigB, opts) {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', [sigA]);
  const b = conn(s, 'J2', [sigB]);
  const wire = w(s, pinEnd(a, 0), pinEnd(b, 0), opts);
  return { s: s, a: a, b: b, w: wire };
}

/* İki kablonun bir ek noktasında (splice) buluştuğu proje. */
function viaSplice(sigA, sigB, optsA, optsB) {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', [sigA]);
  const b = conn(s, 'J2', [sigB]);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(a, 0), nodeEnd(sp), optsA);
  w(s, nodeEnd(sp), pinEnd(b, 0), optsB);
  return { s: s, a: a, b: b, sp: sp };
}

/* ================= 1) Besleme / toprak kısa devresi ================= */

console.log('\n=== net-power-ground-short (besleme ↔ toprak kısa devresi) ===');

t('GND ile +28V aynı kabloya bağlanınca hata verir', () => {
  ok(hit(pair('+28V', 'GND').s, 'net-power-ground-short'), 'kısa devre yakalanmadı');
});
t('açık besleme ve dönüş niyeti kesin hatadır ve ipucu taşır', () => {
  const r = pair('+28V', 'GND');
  r.a.pins[0].netClass = 'power';
  r.b.pins[0].netClass = 'ground';
  const f = ids(r.s, 'net-power-ground-short')[0];
  eq(f.severity, 'error');
  eq(f.category, 'electrical');
  ok(f.hint && f.hint.length > 10, 'ipucu yok');
  ok(f.entity && f.entity.kind === 'connector' && f.entity.refId, 'varlık referansı yok');
});
t('28VDC / CHASSIS_GND yazımları da yakalanır', () => {
  ok(hit(pair('28VDC', 'CHASSIS_GND').s, 'net-power-ground-short'));
});
t('3V3 ve DGND yakalanır', () => {
  ok(hit(pair('3V3', 'DGND').s, 'net-power-ground-short'));
});
t('VCC ile 0V yakalanır', () => {
  ok(hit(pair('VCC', '0V').s, 'net-power-ground-short'));
});
t('"28V_RTN" dönüş hattı toprak sayılır (+28V ile çakışır)', () => {
  ok(hit(pair('+28V', '28V_RTN').s, 'net-power-ground-short'), 'dönüş hattı toprak sayılmadı');
});
t('ek noktası (splice) üzerinden kısa devre yakalanır', () => {
  ok(hit(viaSplice('PWR_28V', 'PWR_RTN').s, 'net-power-ground-short'));
});
t('terminal sinyali de sınıflandırmaya girer', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  const e1 = HSchema.addTerminal(s, { refDes: 'E1', signal: 'CHASSIS_GND' });
  w(s, pinEnd(a, 0), termEnd(e1));
  ok(hit(s, 'net-power-ground-short'), 'terminal sinyali okunmadı');
});
t('netClass doldurulmuşsa sinyal adının önüne geçer', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['A1']);
  const b = conn(s, 'J2', ['B1']);
  HSchema.signalPins(a)[0].netClass = 'Güç';
  HSchema.signalPins(b)[0].netClass = 'Toprak';
  w(s, pinEnd(a, 0), pinEnd(b, 0));
  ok(hit(s, 'net-power-ground-short'), 'netClass okunmadı');
});

console.log('\n=== net-power-ground-short — yanlış alarm denetimi ===');

t('aynı besleme hattı iki uçta uyarı üretmez', () => {
  eq(ids(pair('+28V', 'PWR_28V').s, 'net-power-ground-short').length, 0);
});
t('iki toprak ucu uyarı üretmez', () => {
  eq(ids(pair('ADC1_GND', 'PWR_RTN').s, 'net-power-ground-short').length, 0);
});
t('sınıfı bilinmeyen adlar (ADC1_SIGNAL ↔ ADC2_SIGNAL) uyarı üretmez', () => {
  eq(ids(pair('ADC1_SIGNAL', 'ADC2_SIGNAL').s, 'net-power-ground-short').length, 0);
});
t('boş sinyal adları uyarı üretmez', () => {
  eq(ids(pair('', '').s, 'net-power-ground-short').length, 0);
});
t('çok anlamlı adlar (PWR_EN, COM) sınıflandırılmaz', () => {
  eq(ids(pair('PWR_EN', 'GND').s, 'net-power-ground-short').length, 0, 'PWR_EN besleme sayıldı');
  eq(ids(pair('COM', '+28V').s, 'net-power-ground-short').length, 0, 'COM toprak sayıldı');
});
t('netClass "sinyal" ise ad sezgiseli devreye girmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['28V_MON']);
  const b = conn(s, 'J2', ['GND']);
  HSchema.signalPins(a)[0].netClass = 'Sinyal';
  w(s, pinEnd(a, 0), pinEnd(b, 0));
  eq(ids(s, 'net-power-ground-short').length, 0, 'netClass "sinyal" bastırmadı');
});
t('dallanma noktası (breakout) elektriksel birleşme sayılmaz', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  const b = conn(s, 'J2', ['GND']);
  const bp = HSchema.addNode(s, { type: 'breakout', refDes: 'BP1' });
  w(s, pinEnd(a, 0), nodeEnd(bp));
  w(s, nodeEnd(bp), pinEnd(b, 0));
  eq(ids(s, 'net-power-ground-short').length, 0, 'dallanma noktası net birleştirdi');
});
t('hat üstü eleman iki yakayı ayrı net yapar', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  const b = conn(s, 'J2', ['GND']);
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1' });
  w(s, pinEnd(a, 0), { kind: 'component', refId: d1.id, pinId: d1.pins[0].id });
  w(s, { kind: 'component', refId: d1.id, pinId: d1.pins[1].id }, pinEnd(b, 0));
  eq(ids(s, 'net-power-ground-short').length, 0, 'eleman pinleri birleştirildi');
});
t('aynı adlı ama fiziksel bağlantısı olmayan uçlar birleştirilmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V', 'GND']);
  const b = conn(s, 'J2', ['+28V', 'GND']);
  w(s, pinEnd(a, 0), pinEnd(b, 0));
  w(s, pinEnd(a, 1), pinEnd(b, 1));
  eq(ids(s, 'net-power-ground-short').length, 0, 'sinyal adı üzerinden birleştirme yapıldı');
});
t('örnek projede yeni kuralların hiçbiri tetiklenmez', () => {
  const demo = HDemo.build();
  ['net-power-ground-short', 'net-voltage-conflict', 'net-power-to-ground-point',
    'wire-voltage-over-cable', 'net-awg-mismatch', 'splice-current-imbalance',
    'net-multiple-ground-points'].forEach((id) => {
    eq(ids(demo, id).length, 0, id + ' örnek projede yanlış alarm verdi');
  });
});

/* ================= 2) Gerilim seviyesi çakışması ================= */

console.log('\n=== net-voltage-conflict (farklı gerilim seviyeleri) ===');

t('+28V ile +5V aynı nette hata verir', () => {
  ok(hit(pair('+28V', '+5V').s, 'net-voltage-conflict'));
});
t('etiketten okunan gerilim uyuşmazlığı inceleme gerektirir', () => {
  const f = ids(pair('+28V', '+5V').s, 'net-voltage-conflict')[0];
  eq(f.severity, 'warning');
  eq(f.evidence.source, 'name');
  eq(f.category, 'current');
});
t('çalışma gerilimi alanı kaynak nominal gerilimi sayılmaz', () => {
  const r = viaSplice('A', 'B', { voltageV: 28 }, { voltageV: 5 });
  eq(ids(r.s, 'net-voltage-conflict').length, 0);
});
t('eksi gerilim korunur ve açık gerilim niyeti kesin hata verir', () => {
  const r = pair('-12V', '+12V');
  eq(ids(r.s, 'net-voltage-conflict')[0].severity, 'warning');
  r.a.pins[0].nominalVoltageV = -12;
  r.b.pins[0].nominalVoltageV = 12;
  r.a.pins[0].referencePotential = r.b.pins[0].referencePotential = 'DC-RTN';
  const result = ids(r.s, 'net-voltage-conflict')[0];
  eq(result.severity, 'error');
  ok(result.message.includes('-12 V'));
  r.b.pins[0].referencePotential = 'isolated';
  eq(ids(r.s, 'net-voltage-conflict').length, 0);
});
t('12V_ENABLE bir besleme hattı olarak sınıflandırılmaz', () => {
  eq(ids(pair('12V_ENABLE', 'DGND').s, 'net-power-ground-short').length, 0);
});
t('aynı gerilimin farklı yazımı (3V3 / 3.3V) çakışma sayılmaz', () => {
  eq(ids(pair('3V3', '3.3V').s, 'net-voltage-conflict').length, 0);
});
t('aynı gerilim (+28V / 28VDC) çakışma sayılmaz', () => {
  eq(ids(pair('+28V', '28VDC').s, 'net-voltage-conflict').length, 0);
});
t('toprak adları gerilim taşımaz (28V_RTN ↔ GND)', () => {
  eq(ids(pair('28V_RTN', 'GND').s, 'net-voltage-conflict').length, 0, 'dönüş hattı gerilim üretti');
});
t('gerilimi girilmemiş kablolar çakışma üretmez', () => {
  eq(ids(viaSplice('A', 'B').s, 'net-voltage-conflict').length, 0);
});
t('sıfır gerilim "girilmemiş" sayılır', () => {
  const r = viaSplice('A', 'B', { voltageV: 28 }, { voltageV: 0 });
  eq(ids(r.s, 'net-voltage-conflict').length, 0);
});

/* ================= 3) Besleme hattı gövde / ekran / toprakta ================= */

console.log('\n=== net-power-to-ground-point (besleme gövdeye/toprağa bağlı) ===');

t('besleme hattı topraklama noktasına bağlanınca hata verir', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  const g = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  w(s, pinEnd(a, 0), nodeEnd(g));
  ok(hit(s, 'net-power-to-ground-point'), 'besleme-toprak bağı yakalanmadı');
});
t('besleme hattı konektör gövdesine (SH) bağlanınca hata verir', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  const b = conn(s, 'J2', ['SHIELD']);
  HSchema.attachShellPin(b);
  w(s, pinEnd(a, 0), shellEnd(b));
  ok(hit(s, 'net-power-to-ground-point'), 'gövde pini bağı yakalanmadı');
});
t('besleme hattı ekran bağlantı noktasına bağlanınca hata verir', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['VCC']);
  const sh = HSchema.addNode(s, { type: 'shieldTie', refDes: 'SHT1' });
  w(s, pinEnd(a, 0), nodeEnd(sh));
  ok(hit(s, 'net-power-to-ground-point'));
});
t('TOPRAĞIN şaseye bağlanması meşrudur — bulgu üretmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['ADC1_GND']);
  const g = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  w(s, pinEnd(a, 0), nodeEnd(g));
  eq(ids(s, 'net-power-to-ground-point').length, 0, 'toprak-şase bağı hata sayıldı');
});
t('sınıfı bilinmeyen sinyalin şaseye bağlanması bulgu üretmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['ADC1_SIGNAL']);
  const g = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  w(s, pinEnd(a, 0), nodeEnd(g));
  eq(ids(s, 'net-power-to-ground-point').length, 0);
});
t('ekran hattının gövdeye bağlanması bulgu üretmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['SHIELD']);
  HSchema.attachShellPin(a);
  const sh = HSchema.addNode(s, { type: 'shieldTie', refDes: 'SHT1' });
  w(s, shellEnd(a), nodeEnd(sh), { shielded: true });
  eq(ids(s, 'net-power-to-ground-point').length, 0);
});

/* ================= 4) Kablo yalıtım gerilimi ================= */

console.log('\n=== wire-voltage-over-cable (yalıtım gerilimi aşımı) ===');

function withCatalogCable(voltageV) {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['L']);
  const b = conn(s, 'J2', ['L']);
  const cab = HCables.createCable(s, 'mains-3core', {});
  w(s, pinEnd(a, 0), pinEnd(b, 0), {
    cableId: cab.id, conductorId: cab.conductors[0].id, voltageV: voltageV
  });
  return { s: s, cab: cab };
}

t('katalog kablosunun 500 V sınırı 750 V ile aşılınca hata verir', () => {
  const r = withCatalogCable(750);
  eq(HCables.findById('mains-3core').voltageV, 500, 'test önkoşulu: katalog değeri değişmiş');
  ok(hit(r.s, 'wire-voltage-over-cable'), 'yalıtım aşımı yakalanmadı');
});
t('sınırın altındaki gerilim bulgu üretmez', () => {
  eq(ids(withCatalogCable(230).s, 'wire-voltage-over-cable').length, 0);
});
t('sınıra eşit gerilim bulgu üretmez', () => {
  eq(ids(withCatalogCable(500).s, 'wire-voltage-over-cable').length, 0);
});
t('kablo kaydındaki yalıtım gerilimi katalogdan önce gelir', () => {
  const r = withCatalogCable(750);
  r.cab.voltageV = 1000;
  eq(ids(r.s, 'wire-voltage-over-cable').length, 0, 'kablo kaydı yok sayıldı');
});
t('yalıtım gerilimi bilinmeyen kabloda karar verilmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['L']);
  const b = conn(s, 'J2', ['L']);
  const cab = HSchema.addCable(s, { refDes: 'W1', type: 'multicore' });
  w(s, pinEnd(a, 0), pinEnd(b, 0), {
    cableId: cab.id, conductorId: cab.conductors[0].id, voltageV: 5000
  });
  eq(ids(s, 'wire-voltage-over-cable').length, 0, 'bilinmeyen sınırda bulgu üretildi');
});
t('olmayan kablo kimliği çökmeye yol açmaz', () => {
  const r = pair('L', 'L', { cableId: 'yok-boyle-kablo', voltageV: 5000 });
  eq(ids(r.s, 'wire-voltage-over-cable').length, 0);
});

t('500 V tekil tel kataloğu, bağlı gövdeyle aynı yalıtım denetimini kullanır', () => {
  const fixture = sandbox.HLibrary.addCustomPart('cable', {
    id: 'qa-single-voltage', name: 'Sentetik tek damar 500 V', partNumber: 'QA-500V',
    voltageV: 500, awg: '22', conductorCount: 1, schemaType: 'single', shielded: false
  });
  const catalog = HCables.findById(fixture.id);
  const r = pair('SIG', 'SIG', { voltageV: 800, cableType: 'single' });
  const compare = () => ids(r.s, 'wire-voltage-over-cable');
  const unknown = () => ids(r.s, 'wire-voltage-unrated');
  eq(compare().length, 0);
  eq(unknown()[0].severity, 'info');
  ok(HCables.applyCatalogReplacement(r.s, r.w, 'wire', catalog));
  eq(unknown().length, 0);
  ok(compare()[0].message.includes('500 V'), 'tekil telin katalog yalıtım sınırı yok');
  r.w.voltageV = 500;
  eq(compare().length, 0);
  const body = HCables.createCable(r.s, catalog.id);
  r.w.cableId = body.id;
  r.w.conductorId = body.conductors[0].id;
  r.w.voltageV = 600;
  eq(compare().length, 1);
  eq(unknown().length, 0);
  r.w.voltageV = '';
  eq(compare().length, 0);
  eq(unknown().length, 0);
});

t('vidalı klemens krimp varsayımlarından muaf, kayıtlı akım sınırı denetlenir', () => {
  const r = pair('SIG', 'SIG', { awg: '12', currentA: 40 });
  sandbox.HLibrary.applyToConnector(r.a, sandbox.HLibrary.findById('klemens-vidali'));
  const pin = HSchema.signalPins(r.a)[0];
  const findingsAtA = id => ids(r.s, id).filter(finding => finding.entity.refId === r.a.id);
  eq(HSchema.connectorTermination(r.a, pin), 'screw');
  eq(findingsAtA('contact-size-missing').length, 0);
  pin.contactSize = '22';
  eq(findingsAtA('contact-awg-mismatch').length, 0);
  eq(findingsAtA('contact-pn-missing').length, 0);
  eq(findingsAtA('current-over-contact').length, 0);
  pin.contactSpec = { currentA: 30 };
  const over = findingsAtA('current-over-contact');
  eq(over.length, 1);
  ok(over[0].message.includes('30 A'), 'kayıtlı sonlandırma limiti kayboldu');
});

/* ================= 5) Kesit farkı ================= */

console.log('\n=== net-awg-mismatch (aynı nette çok farklı kesitler) ===');

t('AWG16 ile AWG24 aynı nette bilgi verir', () => {
  const r = viaSplice('A', 'B', { awg: '16' }, { awg: '24' });
  ok(hit(r.s, 'net-awg-mismatch'), 'kesit farkı yakalanmadı');
  eq(ids(r.s, 'net-awg-mismatch')[0].severity, 'info');
});
t('bulgu ince kabloya işaret eder', () => {
  const r = viaSplice('A', 'B', { awg: '16' }, { awg: '24' });
  const f = ids(r.s, 'net-awg-mismatch')[0];
  eq(f.entity.kind, 'wire');
  ok(r.s.wires.some((x) => x.id === f.entity.refId), 'bulgu var olmayan kabloya işaret ediyor');
});
t('AWG16 ile AWG18 (2 kademe) uyarı üretmez', () => {
  eq(ids(viaSplice('A', 'B', { awg: '16' }, { awg: '18' }).s, 'net-awg-mismatch').length, 0);
});
t('eşit kesitler uyarı üretmez', () => {
  eq(ids(viaSplice('A', 'B', { awg: '20' }, { awg: '20' }).s, 'net-awg-mismatch').length, 0);
});
t('ekran / gövde bağı kabloları karşılaştırmaya girmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['A']);
  const b = conn(s, 'J2', ['B']);
  HSchema.attachShellPin(b);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(a, 0), nodeEnd(sp), { awg: '16' });
  w(s, nodeEnd(sp), pinEnd(b, 0), { awg: '16' });
  w(s, nodeEnd(sp), shellEnd(b), { awg: '24' });        // gövde bağı — sayılmaz
  eq(ids(s, 'net-awg-mismatch').length, 0, 'gövde bağı kesit karşılaştırmasına girdi');
});
t('ekranlı kablonun sinyal damarı kesit karşılaştırmasına girer', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['A']);
  const b = conn(s, 'J2', ['B']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(a, 0), nodeEnd(sp), { awg: '16' });
  w(s, nodeEnd(sp), pinEnd(b, 0), { awg: '24', shielded: true });
  eq(ids(s, 'net-awg-mismatch').length, 1);
});

/* ================= 6) Ek noktasında akım dengesi ================= */

console.log('\n=== splice-current-imbalance (Kirchhoff denetimi) ===');

function splice3(cur) {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['A']);
  const b = conn(s, 'J2', ['B']);
  const c = conn(s, 'J3', ['C']);
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(a, 0), nodeEnd(sp), { currentA: cur[0] });
  w(s, nodeEnd(sp), pinEnd(b, 0), { currentA: cur[1] });
  w(s, nodeEnd(sp), pinEnd(c, 0), { currentA: cur[2] });
  return s;
}

t('10 A giren, 3+3 A çıkan ek noktası uyarı verir', () => {
  ok(hit(splice3([10, 3, 3]), 'splice-current-imbalance'), 'dengesizlik yakalanmadı');
});
t('varsayılan tek besleme tahmini ek noktasına bilgi olarak işaret eder', () => {
  const f = ids(splice3([10, 3, 3]), 'splice-current-imbalance')[0];
  eq(f.severity, 'info');
  eq(f.evidence.source, 'single-feed-estimate');
  eq(f.entity.kind, 'node');
  eq(f.refDes, 'SP1');
});
t('10 A giren, 6+4 A çıkan ek noktası uyarı üretmez', () => {
  eq(ids(splice3([10, 6, 4]), 'splice-current-imbalance').length, 0);
});
t('%5 içindeki sapma tolere edilir', () => {
  eq(ids(splice3([10, 6, 4.3]), 'splice-current-imbalance').length, 0);
});
t('akımı girilmemiş tek kol bile varsa karar verilmez', () => {
  eq(ids(splice3([10, 3, '']), 'splice-current-imbalance').length, 0, 'eksik veriyle karar verildi');
});
t('hiç akım girilmemişse bulgu üretilmez', () => {
  eq(ids(viaSplice('A', 'B').s, 'splice-current-imbalance').length, 0);
});
function twoFeedSplice() {
  const s = HSchema.createEmpty();
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  // Ucun A veya B olması elektriksel yönü belirlemez.
  const pins = [1, 2, 3, 4].map((i) => pinEnd(conn(s, 'J' + i, ['A']), 0));
  w(s, pins[0], nodeEnd(sp), { currentA: 2, currentDirection: 'a-to-b' });
  w(s, nodeEnd(sp), pins[1], { currentA: 3, currentDirection: 'b-to-a' });
  w(s, nodeEnd(sp), pins[2], { currentA: 1, currentDirection: 'a-to-b' });
  w(s, pins[3], nodeEnd(sp), { currentA: 4, currentDirection: 'b-to-a' });
  return s;
}

t('Yönlü 2+3 A giriş ve 1+4 A çıkış dengelidir', () => {
  eq(ids(twoFeedSplice(), 'splice-current-imbalance').length, 0);
});

t('Yönlü dengesizlik gerçek giriş ve çıkış toplamlarıyla bildirilir', () => {
  const s = twoFeedSplice();
  s.wires[3].currentA = 3;
  const f = ids(s, 'splice-current-imbalance')[0];
  ok(f && /giren akım 5 A, çıkan akım 4 A/.test(f.message), f && f.message);
  ok(!f.message.includes('tek besleme'));
});

t('Yönsüz kollar için uyarı tek besleme varsayımını yazar', () => {
  const s = twoFeedSplice();
  s.wires.forEach((wire) => { delete wire.currentDirection; });
  const f = ids(s, 'splice-current-imbalance')[0];
  ok(f && f.message.includes('tek besleme varsayımı'), f && f.message);
});

t('Kısmi yön veya boş akım ile dengesizlik iddiası üretilmez', () => {
  const s = twoFeedSplice();
  s.wires[0].currentA = 7;
  delete s.wires[1].currentDirection;
  eq(ids(s, 'splice-current-imbalance').length, 0);
  s.wires[1].currentDirection = 'b-to-a';
  s.wires[1].currentA = '  ';
  eq(ids(s, 'splice-current-imbalance').length, 0);
});

t('Sıfır akımlı bir kol için yön gerekmez ve ölçülen sıfır bilinmeyen sayılmaz', () => {
  const s = twoFeedSplice();
  const node = s.nodes[0];
  const c = conn(s, 'J5', ['A']);
  const branch = w(s, nodeEnd(node), pinEnd(c, 0), { currentA: 0 });
  eq(branch.currentA, 0);
  s.wires[3].currentA = 3;
  const f = ids(s, 'splice-current-imbalance')[0];
  ok(f && /giren akım 5 A, çıkan akım 4 A/.test(f.message));
});

t('A/B uçları değiştiğinde fiziksel akım yönü ve sıralı güzergâh korunur', () => {
  const s = twoFeedSplice();
  const wire = s.wires[0], start = wire.endA, finish = wire.endB;
  const route = ['BP1', 'BP2'];
  wire.route = route;
  wire.waypoints = [{ x: 1, y: 2 }, { x: 3, y: 4 }];
  HSchema.swapWireEnds(wire);
  eq(wire.endA, finish);
  eq(wire.endB, start);
  eq(wire.currentDirection, 'b-to-a');
  eq(wire.route.join(','), 'BP2,BP1');
  eq(route.join(','), 'BP1,BP2');
  eq(wire.waypoints[0].x, 3);
  eq(ids(s, 'splice-current-imbalance').length, 0);
  HSchema.swapWireEnds(wire);
  eq(wire.currentDirection, 'a-to-b');
  eq(wire.route.join(','), 'BP1,BP2');
});

t('Akım yönü dosya turundan geçer, eski kablolarda alan eklenmez', () => {
  const s = twoFeedSplice();
  delete s.wires[1].currentDirection;
  const imported = sandbox.HMigrate.migrate(JSON.parse(JSON.stringify(s)));
  eq(imported.schemaVersion, s.schemaVersion);
  eq(imported.wires[0].currentDirection, 'a-to-b');
  ok(!Object.prototype.hasOwnProperty.call(imported.wires[1], 'currentDirection'));
});

t('dallanma noktası (breakout) akım dengesi aranmaz', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['A']);
  const b = conn(s, 'J2', ['B']);
  const bp = HSchema.addNode(s, { type: 'breakout', refDes: 'BP1' });
  w(s, pinEnd(a, 0), nodeEnd(bp), { currentA: 10 });
  w(s, nodeEnd(bp), pinEnd(b, 0), { currentA: 1 });
  eq(ids(s, 'splice-current-imbalance').length, 0);
});

/* ================= 7) Çok noktalı topraklama ================= */

console.log('\n=== net-multiple-ground-points (toprak döngüsü) ===');

t('iki toprak noktası bağlam bilinmiyorsa bilgi verir', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['GND']);
  const g1 = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  const g2 = HSchema.addNode(s, { type: 'ground', refDes: 'GND2' });
  w(s, pinEnd(a, 0), nodeEnd(g1));
  w(s, nodeEnd(g1), nodeEnd(g2));
  const f = ids(s, 'net-multiple-ground-points');
  eq(f.length, 1, 'çoklu toprak noktası yakalanmadı');
  eq(f[0].severity, 'info');
  s.electricalSettings = { groundingPolicy: 'single' };
  eq(ids(s, 'net-multiple-ground-points')[0].severity, 'warning');
  s.electricalSettings.groundingPolicy = 'multiple';
  eq(ids(s, 'net-multiple-ground-points').length, 0);
});
t('tek topraklama noktası uyarı üretmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['GND']);
  const g1 = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  w(s, pinEnd(a, 0), nodeEnd(g1));
  eq(ids(s, 'net-multiple-ground-points').length, 0);
});
t('ayrı ağlardaki iki topraklama noktası uyarı üretmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['GND', 'GND']);
  const g1 = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  const g2 = HSchema.addNode(s, { type: 'ground', refDes: 'GND2' });
  w(s, pinEnd(a, 0), nodeEnd(g1));
  w(s, pinEnd(a, 1), nodeEnd(g2));
  eq(ids(s, 'net-multiple-ground-points').length, 0);
});

/* ================= Bozuk veri ve dayanıklılık ================= */

const NEW_RULES = ['net-power-ground-short', 'net-voltage-conflict', 'net-power-to-ground-point',
  'wire-voltage-over-cable', 'net-awg-mismatch', 'splice-current-imbalance',
  'net-multiple-ground-points'];

console.log('\n=== Bozuk / eksik veri dayanıklılığı ===');

t('yeni kuralların tamamı RULES listesinde tanımlı', () => {
  NEW_RULES.forEach((id) => {
    const r = HDrc.ruleById(id);
    ok(r, id + ' kural listesinde yok');
    ok(r.tr && r.tr.length > 5, id + ' Türkçe adı eksik');
    ok(['error', 'warning', 'info'].indexOf(r.severity) >= 0, id + ' geçersiz severity');
    ok(HDrc.CATEGORIES.some((c) => c.id === r.category), id + ' bilinmeyen kategori: ' + r.category);
  });
});
t('boş projede yeni kurallar bulgu üretmez', () => {
  const s = HSchema.createEmpty();
  NEW_RULES.forEach((id) => eq(ids(s, id).length, 0, id + ' boş projede bulgu üretti'));
});
t('uçsuz / geçersiz kablo referansında çökmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  HSchema.addWire(s, { endA: pinEnd(a, 0), endB: { kind: 'connector', refId: 'yok', pinId: 'yok' } });
  HSchema.addWire(s, { endA: null, endB: null });
  HSchema.addWire(s, { endA: pinEnd(a, 0), endB: { kind: 'node', refId: 'yok-node' } });
  NEW_RULES.forEach((id) => eq(ids(s, id).length, 0, id + ' bozuk uçta bulgu üretti'));
});
t('null / sayısal sinyal ve netClass alanları çökmeye yol açmaz', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['GND']);
  const b = conn(s, 'J2', ['+28V']);
  HSchema.signalPins(a)[0].signal = null;
  HSchema.signalPins(a)[0].netClass = 12;
  HSchema.signalPins(b)[0].netClass = null;
  w(s, pinEnd(a, 0), pinEnd(b, 0), { awg: null, currentA: {}, voltageV: 'abc' });
  const res = HDrc.check(s);
  ok(res.findings.every((f) => f.message), 'mesajsız bulgu var');
});
t('bilinmeyen düğüm tipi çökmeye yol açmaz', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  const n = HSchema.addNode(s, { type: 'breakout', refDes: 'X1' });
  n.type = 'bilinmeyen-tip';
  w(s, pinEnd(a, 0), nodeEnd(n));
  NEW_RULES.forEach((id) => eq(ids(s, id).length, 0, id + ' bilinmeyen düğümde bulgu üretti'));
});
t('gövde pini olmayan konektörde gövde ucu istenirse çökmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  const b = conn(s, 'J2', ['GND']);
  w(s, pinEnd(a, 0), { kind: 'connector', refId: b.id, pinId: '' });
  const res = HDrc.check(s);
  ok(res.summary.total >= 1, 'bozuk uç raporlanmadı');
});
t('kendi üstüne kapanan kablo yeni kuralları bozmaz', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  w(s, pinEnd(a, 0), pinEnd(a, 0));
  NEW_RULES.forEach((id) => eq(ids(s, id).length, 0, id + ' kendine kapanan kabloda bulgu üretti'));
});
t('tüm yeni bulgular gerçek varlıklara işaret eder', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', ['+28V']);
  const b = conn(s, 'J2', ['GND']);
  const g = HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  w(s, pinEnd(a, 0), nodeEnd(sp), { awg: '16', currentA: 10, voltageV: 28 });
  w(s, nodeEnd(sp), pinEnd(b, 0), { awg: '24', currentA: 1, voltageV: 5 });
  w(s, nodeEnd(sp), nodeEnd(g), { awg: '16' });
  const found = HDrc.check(s).findings.filter((f) => NEW_RULES.indexOf(f.ruleId) >= 0);
  eq(found.map(f => f.ruleId).sort().join(','), 'net-awg-mismatch,net-power-ground-short');
  found.forEach((f) => {
    ok(f.entity && f.entity.kind && f.entity.refId, f.ruleId + ': varlık referansı eksik');
    ok(f.hint, f.ruleId + ': ipucu yok');
    ok(f.refDes !== undefined, f.ruleId + ': refDes alanı yok');
    const found2 = f.entity.kind === 'wire'
      ? s.wires.some((x) => x.id === f.entity.refId)
      : !!HSchema.findEntity(s, f.entity.kind, f.entity.refId);
    ok(found2, f.ruleId + ': işaret edilen varlık projede yok (' + f.entity.kind + ')');
  });
});

console.log('\n=== Başarım ===');

t('200 konektör / 2000 kablo tek geçişte biter', () => {
  const s = HSchema.createEmpty();
  const cs = [];
  for (let i = 0; i < 200; i++) cs.push(conn(s, 'J' + i, ['+28V', 'GND', 'SIG1', 'SIG2', 'SIG3',
    'SIG4', 'SIG5', 'SIG6', 'SIG7', 'SIG8', 'SIG9', 'SIG10']));
  for (let i = 0; i < 199; i++) {
    for (let k = 0; k < 10; k++) {
      w(s, pinEnd(cs[i], k), pinEnd(cs[i + 1], k), { awg: '22' });
    }
  }
  eq(s.wires.length, 1990, 'kablo sayısı');
  const t0 = Date.now();
  HDrc.check(s);
  const dt = Date.now() - t0;
  ok(dt < 5000, 'DRC çok yavaş: ' + dt + ' ms');
});

t('DRC iki farklı fiziksel güzergâhı eşitlemez, ters yöndeki aynı segmenti karşılaştırır', () => {
  const state = HSchema.createEmpty();
  const a = conn(state, 'J10', ['A1','A2','A3']);
  const b = conn(state, 'J11', ['B1','B2','B3']);
  const n = HSchema.addNode(state, {type:'breakout'});
  const fromRef = {kind:'connector',refId:a.id};
  const toRef = {kind:'connector',refId:b.id};
  const via = nodeEnd(n);
  HSchema.addSegment(state, {fromRef,toRef,lengthMm:100});
  HSchema.addSegment(state, {fromRef,toRef:via,lengthMm:100});
  HSchema.addSegment(state, {fromRef:via,toRef,lengthMm:150});
  w(state,pinEnd(a,0),pinEnd(b,0),{lengthMm:100});
  w(state,pinEnd(a,1),pinEnd(b,1),{lengthMm:250,route:[n.id]});
  eq(ids(state,'length-inconsistent').length,0);
  w(state,pinEnd(b,2),pinEnd(a,2),{lengthMm:110});
  eq(ids(state,'length-inconsistent').length,1);
  ok(/100 \/ 110/.test(ids(state,'length-inconsistent')[0].message));
});

t('normal DRC kayıtlı demeti kullanır, ortam eksikse değerlendirilmemiş gösterir', () => {
  const state = HSchema.createEmpty();
  const a = conn(state,'QA-A',['A','B']), b = conn(state,'QA-B',['A','B']);
  const wires = [0,1].map(i => w(state,pinEnd(a,i),pinEnd(b,i),{awg:'22',currentA:7}));
  let result=HDrc.check(state,{only:['current-over-awg']});
  eq(result.findings.length,0);
  eq(result.ampacityCoverage.unevaluated.length,2);
  eq(result.ampacityCoverage.unevaluated[0].reason,'installation');
  wires[0].currentA = 10;
  result = HDrc.check(state, { only: ['current-over-awg'] });
  eq(result.findings.length, 1, 'serbest hava üst sınırı aşımı bildirilir');
  eq(result.ampacityCoverage.unevaluated.length, 2, 'montajı belirsiz kayıt eksik kalır');
  wires[0].currentA = 7;
  state.electricalSettings = { ampacityInstallation: 'bundled' };
  result = HDrc.check(state, { only: ['current-over-awg'] });
  eq(result.ampacityCoverage.bundled, 2, 'zorlanan demet sınırı bağımsız iletkenlere uygulanır');
  delete state.electricalSettings;
  HSchema.addWireGroup(state,{type:'bundle',wireIds:wires.map(w=>w.id)});
  result=HDrc.check(state,{only:['current-over-awg']});
  eq(result.findings.length,2);
  eq(result.ampacityCoverage.bundled,2);
  state.electricalSettings={ampacityInstallation:'freeAir'};
  result = HDrc.check(state, { only: ['current-over-awg'] });
  eq(result.findings.length, 0);
  eq(result.ampacityCoverage.freeAir, 2, 'zorlanan serbest hava sınırı demetteki iletkenlere uygulanır');
});


t('paralel pin çiftinin birincil hatası bir kez raporlanır', () => {
  const r = pair('A','A');
  w(r.s, pinEnd(r.a, 0), pinEnd(r.b, 0));
  const wanted = ['pin-multi-wire','cavity-overflow','wire-duplicate'];
  const f = HDrc.check(r.s).findings.filter(f => wanted.includes(f.ruleId));
  eq(f.length, 1);
  eq(f[0].ruleId, 'pin-multi-wire');
  eq(f[0].evidence.value, 2);
  eq(f[0].affected.length, 2);
  ok(f[0].affected.every(item => item.kind === 'wire' &&
    r.s.wires.some(wire => wire.id === item.refId)), 'Birincil bulgudaki iki tel de çizimde çözülmeli');
  r.a.pins[0].contactSpec = r.b.pins[0].contactSpec = { maxConductors: 2, source:'TEST-DATASHEET' };
  r.s.wires.forEach(wire => { wire.parallelId = 'power-pair'; });
  eq(HDrc.check(r.s).findings.filter(f => wanted.includes(f.ruleId)).length, 0);
});

t('doğrulanmış akım sınırı ile tablo ön incelemesi ayrılır', () => {
  const r = pair('A','A',{ awg: '22', currentA: 12 });
  r.s.electricalSettings = { ampacityInstallation: 'freeAir' };
  const rule = 'current-over-awg';
  let result = HDrc.check(r.s, { only: [rule] });
  eq(result.findings[0].severity, 'warning');
  eq(result.checks[0].unevaluated, 1);
  Object.assign(r.w,{ ampacityA: 10, ampacitySource: 'TEST-DATASHEET', ampacityInstallation: 'freeAir' });
  result = HDrc.check(r.s, { only: [rule] });
  eq(result.findings[0].severity, 'error');
  eq(result.findings[0].evidence.limit, 10);
  eq(result.checks[0].unevaluated, 0);
});

t('iki kol farklı çalışma durumunda tek bir akım dengesi oluşturmaz', () => {
  const s = splice3([10, 3, 3]);
  s.wires.forEach(wire => { wire.currentDirection = 'a-to-b'; wire.currentScenario = 'on'; });
  eq(ids(s,'splice-current-imbalance')[0].severity, 'warning');
  s.wires[1].currentScenario = 'off';
  const report = HDrc.check(s, { only: ['splice-current-imbalance'] });
  eq(report.findings.length, 0);
  eq(report.checks[0].status, 'unevaluated');
});

t('ortak ekran ayrı kimlikle denetlenir ve yüzer politika uygulanır', () => {
  const r = pair('A','A');
  const c = conn(r.s, 'J3',['B']), d = conn(r.s, 'J4',['B']);
  const wire = w(r.s,pinEnd(c,0),pinEnd(d,0));
  const group = HSchema.addWireGroup(r.s, {type:'shielded-group', wireIds:[r.w.id, wire.id]});
  const first = ids(r.s,'shield-not-terminated');
  eq(first.length,1);
  eq(first[0].entity.kind,'wireGroup');
  eq(first[0].key,'group:'+group.id);
  group.shieldPolicy='floating';
  eq(ids(r.s,'shield-not-terminated').length,0);
  const grounding = HSchema.addNode(r.s,{type:'ground'});
  group.shieldTerminations=[nodeEnd(grounding)];
  eq(ids(r.s,'shield-not-terminated').length,1);
});

t('aynı konektörde tek EMI bandı iki ekranı birden doğrulamaz', () => {
  const r = pair('A','A',{shielded:true});
  const c = conn(r.s,'J3',['B']);
  const p = HSchema.makePin({num:'2'});
  r.a.pins.push(p);
  w(r.s,{kind:'connector',refId:r.a.id,pinId:p.id},pinEnd(c,0),{shielded:true});
  r.a.accessories.backshell.emiBand = true;
  eq(ids(r.s,'shield-not-terminated').length,2);
});

t('çok damarlı kablonun gerçek ekran damarı ayrı izlenir', () => {
  const r = pair('A','A');
  const cable = HSchema.addCable(r.s,{type:'stp'});
  const signal = cable.conductors.find(d => !d.isShield);
  const shield = cable.conductors.find(d => d.isShield);
  r.w.cableId = cable.id; r.w.conductorId = signal.id;
  const g = HSchema.addNode(r.s,{type:'ground'});
  const h = HSchema.addNode(r.s,{type:'shieldTie'});
  const ordinaryGroundedSignal = w(r.s,nodeEnd(g),nodeEnd(h),{cableId:cable.id,conductorId:signal.id});
  eq(ids(r.s,'shield-not-terminated')[0].key,'cable:'+cable.id);
  ordinaryGroundedSignal.conductorId = shield.id;
  eq(ids(r.s,'shield-not-terminated').length,0);
});

t('sıkma kontağı takılı olsa da bağlantısı gerekli pin açık sayılır', () => {
  const r = pair('A','A');
  const spare = HSchema.makePin({num:'2'});
  spare.required = true; spare.contactInstalled = true;
  r.a.pins.push(spare); r.a.sealingRequired = true;
  const findings = HDrc.check(r.s).findings.filter(f => ['pin-unused','sealing-plug-missing'].includes(f.ruleId));
  eq(findings.length,1);
  eq(findings[0].ruleId,'pin-unused');
  spare.contactInstalled = false;
  r.a.accessories.sealingPlug.autoFill = true;
  eq(HSchema.sealingPlugStatus(r.s,r.a).free.length,0);
  spare.noConnect = true;
  eq(ids(r.s,'pin-unused')[0].severity,'error');
  spare.required = false;
  eq(ids(r.s,'pin-unused').length,0);
  w(r.s,{kind:'connector',refId:r.a.id,pinId:spare.id},pinEnd(r.b,0));
  eq(ids(r.s,'pin-unused')[0].severity,'error');
});

t('kural sağlayıcısı profil, kapsam, bulgu ve hata durumunu taşır', () => {
  const r = pair('A','A');
  const saved = sandbox.HDrcEngineering;
  try {
    sandbox.HDrcEngineering = {
      rules: [{id:'local-plan',tr:'Deneme',en:'Trial',category:'testability',severity:'warning',
        profiles:['test'], requiredFor:['test']}],
      check(id, state, opts) { return {findings:[], evaluated:0, unevaluated:1, reason:opts.lang}; }
    };
    let result = HDrc.check(r.s, {only:['local-plan'], profile:'design'});
    eq(result.checks[0].status,'notApplicable');
    result = HDrc.check(r.s, {only:['local-plan'], profile:'test', lang:'en'});
    eq(result.checks[0].status,'unevaluated');
    eq(result.checks[0].required,true);
    eq(result.checks[0].reason,'en');
    eq(HDrc.ruleLabel('local-plan','en'),'Trial');
    sandbox.HDrcEngineering.check = () => { throw Error('test fixture failure'); };
    result = HDrc.check(r.s, {only:['local-plan'], profile:'test'});
    eq(result.checks[0].status,'failed');
    eq(result.coverage.failed,1);
  } finally { sandbox.HDrcEngineering = saved; }
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);
