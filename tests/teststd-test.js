/* Standart kabul testleri (MIL-STD-202G) ve karşılık konektör tedariki
 *
 * Şartname metinleri ve limit değerleri proje gerekliliğidir; bu paket
 * metinlerin ve limitlerin sessizce değişmediğini de doğrular.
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
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/teststd.js',
  'core/migrate.js', 'core/derive.js', 'core/demo.js'].forEach(load);

const { HSchema, HTestStd, HLibrary, HDerive, HDemo } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const demo = HDemo.build();
const stdRows = (s) => s.testPlan.filter((r) => /^std:/.test(r.autoKey || ''));
const rowsOf = (s, id) => s.testPlan.filter((r) => (r.autoKey || '').indexOf('std:' + id) === 0);

console.log('\n=== Standart test paketi tanımı ===');
t('beş standart test tanımlı', () => {
  eq(HTestStd.STANDARD_TESTS.length, 5);
  ['baglanti', 'dielektrik', 'izolasyon', 'dis-ekran', 'sizdirmazlik']
    .forEach((id) => ok(HTestStd.byId(id), id + ' tanımlı değil'));
});
t('her testin zorunlu alanları dolu', () => {
  HTestStd.STANDARD_TESTS.forEach((x) => {
    ok(x.name && x.procedure && x.equipment && x.expectedResult, x.id + ' eksik alan');
    ok(['net', 'harness'].indexOf(x.appliesTo) >= 0, x.id + ' geçersiz appliesTo');
  });
});

console.log('\n=== Şartname metinleri (değişmemeli) ===');
t('bağlantı testi: MIL-STD-202G Metod 303, 1 Ω', () => {
  const x = HTestStd.byId('baglanti');
  ok(/MIL-STD-202G/.test(x.procedure), 'standart referansı yok');
  ok(/METOD 303/.test(x.procedure), 'metod 303 yok');
  ok(/1 OHM'DAN DÜŞÜK/.test(x.procedure), 'limit metni değişmiş');
  ok(/1 Ω/.test(x.expectedResult), 'beklenen sonuç limiti yok');
});
t('dielektrik dayanım: Metod 301, 1000 V DC', () => {
  const x = HTestStd.byId('dielektrik');
  ok(/METOD 301/.test(x.procedure), 'metod 301 yok');
  ok(/1000V DC/.test(x.procedure), '1000 V DC değeri yok');
});
t('izolasyon direnci: Metod 302, Test Koşulu B, 500 V DC, >100 MΩ', () => {
  const x = HTestStd.byId('izolasyon');
  ok(/METOD 302/.test(x.procedure), 'metod 302 yok');
  ok(/TEST KOŞULU B/.test(x.procedure), 'test koşulu B yok');
  ok(/500V DC ± %10/.test(x.procedure), '500 V DC ±%10 yok');
  ok(/100 MEGAOHM'DAN BÜYÜK/.test(x.procedure), 'limit metni değişmiş');
});
t('dış ekran direnci: mili-ohmmetre, <100 mΩ', () => {
  const x = HTestStd.byId('dis-ekran');
  ok(/MİLİOHMMETRE/.test(x.procedure), 'ölçüm aleti yok');
  ok(/100 MİLİOHM'DAN KÜÇÜK/.test(x.procedure), 'limit metni değişmiş');
  ok(/İKİ UCUNDAKİ KONNEKTÖRLER/.test(x.procedure), 'ölçüm noktası tarifi yok');
});
t('sızdırmazlık: Metod 104A, kapaklar kapalı, HTR-IST-URG-006', () => {
  const x = HTestStd.byId('sizdirmazlik');
  ok(/METOD 104A/.test(x.procedure), 'metod 104A yok');
  ok(/KAPAKLARI KAPALI/.test(x.procedure), 'kapak koşulu yok');
  ok(/HTR-IST-URG-006/.test(x.procedure), 'iş talimatı numarası yok');
});

console.log('\n=== Uygulanabilirlik ===');
t('üç test her projede uygulanır', () => {
  const bare = HSchema.createEmpty();
  ['baglanti', 'dielektrik', 'izolasyon']
    .forEach((id) => ok(HTestStd.applies(HTestStd.byId(id), bare), id + ' her projede olmalı'));
});
t('ekransız ve sızdırmaz olmayan projede iki test kapsam dışı', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  a.shell.present = false; HSchema.detachShellPin(a);
  b.shell.present = false; HSchema.detachShellPin(b);
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id },
    lengthMm: 100, shielded: false
  });
  eq(HTestStd.applies(HTestStd.byId('dis-ekran'), s), false, 'ekran testi uygulanmamalı');
  eq(HTestStd.applies(HTestStd.byId('sizdirmazlik'), s), false, 'sızdırmazlık uygulanmamalı');
  const sk = HTestStd.skipped(s).map((x) => x.id);
  ok(sk.indexOf('dis-ekran') >= 0 && sk.indexOf('sizdirmazlik') >= 0, 'kapsam dışı listesi eksik');
  HTestStd.skipped(s).forEach((x) => ok(x.reason && x.reason.length > 5, x.id + ' gerekçe yok'));
});
t('ekranlı kablo varsa dış ekran testi uygulanır', () => {
  ok(HTestStd.hasShielding(demo), 'örnek projede ekran algılanmadı');
  ok(HTestStd.applies(HTestStd.byId('dis-ekran'), demo));
});
t('toz kapaklı konektör varsa sızdırmazlık uygulanır', () => {
  ok(HTestStd.hasSealedConnector(demo), 'örnek projede sızdırmaz konektör algılanmadı');
  ok(HTestStd.applies(HTestStd.byId('sizdirmazlik'), demo));
});
t('boş projede çökmez', () => {
  const rows = HTestStd.buildRows(HSchema.createEmpty());
  ok(Array.isArray(rows));
});

console.log('\n=== Test planına yansıma ===');
t('bağlantı testi her bağlantı için ayrı satır', () => {
  eq(rowsOf(demo, 'baglanti').length, demo.wires.length, 'net başına satır sayısı');
});
t('demet geneli testler tek satır', () => {
  ['dielektrik', 'izolasyon', 'dis-ekran', 'sizdirmazlik']
    .forEach((id) => eq(rowsOf(demo, id).length, 1, id + ' tek satır olmalı'));
});
t('bağlantı testi satırında ölçüm noktaları yazılı', () => {
  const r = rowsOf(demo, 'baglanti')[0];
  ok(/Ölçüm noktaları:/.test(r.procedure), 'ölçüm noktaları yok');
  ok(/↔/.test(r.procedure), 'uç çifti yok');
});
t('eski jenerik testler kaldırıldı (tekrar yok)', () => {
  ['Süreklilik Testi (Continuity)', 'İzolasyon Direnci Testi', 'Hi-Pot'].forEach((n) => {
    eq(demo.testPlan.filter((r) => (r.testName || '').indexOf(n) >= 0).length, 0, n + ' hâlâ var');
  });
});
t('tekrarlı senkronizasyon satır çoğaltmaz', () => {
  const s = HDemo.build();
  const n = s.testPlan.length;
  HDerive.syncTestPlan(s); HDerive.syncTestPlan(s);
  eq(s.testPlan.length, n, 'satır sayısı değişti');
});
t('kilitli standart satır korunur', () => {
  const s = HDemo.build();
  const row = s.testPlan.find((r) => (r.autoKey || '').indexOf('std:dielektrik') === 0);
  row.locked = true;
  row.expectedResult = 'PROJEYE ÖZEL LİMİT';
  HDerive.syncTestPlan(s);
  eq(s.testPlan.find((r) => r.autoKey === row.autoKey).expectedResult, 'PROJEYE ÖZEL LİMİT');
});

t('prosedür ve limit alanı düzenlenince otomatik satır tarayıcıdan kayda ve PDF senkronuna kadar korunur', () => {
  class Element {
    constructor() {
      this.children = [];
      this.attributes = {};
      this.events = {};
      this.style = {};
      this.classList = { toggle() {} };
    }
    appendChild(child) { this.children.push(child); }
    addEventListener(type, fn) { this.events[type] = fn; }
    setAttribute(name, value) { this.attributes[name] = value; }
  }
  load('ui/testplan.js');
  load('core/project-file.js');
  sandbox.document = { createElement: () => new Element() };
  const state = HDemo.build();
  const index = state.testPlan.findIndex((r) => r.autoKey.startsWith('std:dielektrik'));
  const row = state.testPlan[index];
  const container = new Element();
  let edits = 0;
  sandbox.HTestPlan.init({ container, getState: () => state, onChange() {}, onEdit() { edits++; } });
  sandbox.HTestPlan.render();

  const cells = container.children[2].children[index + 1].children;
  const procedure = cells[3].children[0], expected = cells[5].children[0], lock = cells[6].children[0];
  procedure.events.input();
  eq(edits, 0, 'değer değişmediyse düzenleme kaydı oluşmaz');
  eq(row.locked, false);
  procedure.value = 'Proje prosedürü';
  procedure.events.input();
  expected.value = 'Proje limiti';
  expected.events.input();
  eq(edits, 2);
  eq(row.locked, true);
  eq(lock.attributes['aria-pressed'], 'true');

  const reopened = sandbox.HProjectFile.parse(sandbox.HProjectFile.stringify(state));
  HDerive.syncAll(reopened);
  const saved = reopened.testPlan.find((r) => r.id === row.id);
  eq(saved.procedure, 'Proje prosedürü');
  eq(saved.expectedResult, 'Proje limiti');
  lock.events.click();
  HDerive.syncTestPlan(state);
  ok(row.expectedResult !== 'Proje limiti', 'kullanıcı kilidi açtığında şablon tekrar uygulanmalı');
});

console.log('\n=== Karşılık (mating) konektör tedariki ===');
t('fiş ↔ priz eşleşmesi kütüphaneden gelir', () => {
  const plug = HLibrary.findById('d38999-3-plug');
  const m = HLibrary.matingFor(plug);
  eq(m.libraryId, 'd38999-3-recep');
  eq(m.confirmed, false);
  const back = HLibrary.matingFor(HLibrary.findById('d38999-3-recep'));
  eq(back.libraryId, 'd38999-3-plug', 'eşleşme çift yönlü değil');
});
t('aynı aileden ters cinsiyet türetilir', () => {
  const m = HLibrary.matingFor(HLibrary.findById('glenair-mm-plug'));
  eq(m.gender, 'socket');
  ok(m.libraryId, 'karşılık bulunamadı');
});
t('hermafrodit konektörün karşılığı kendisidir', () => {
  const pp = HLibrary.findById('anderson-pp');
  ok(pp, 'Powerpole kaydı yok');
  const m = HLibrary.matingFor(pp);
  eq(m.libraryId, pp.id);
  eq(m.confirmed, false);
});
t('eşleşmesi olmayan ailede tarif üretilir ve doğrulama istenir', () => {
  const m = HLibrary.matingFor(HLibrary.findById('deutsch-dt'));
  eq(m.confirmed, false, 'doğrulanmamış olarak işaretlenmeli');
  eq(m.gender, 'pin', 'ters cinsiyet olmalı');
  ok(/doğrulanmalı/.test(m.note), 'uyarı notu yok');
});
t('kütüphaneye bağlı olmayan konektörde de karşılık üretilir', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'JX', pinCount: 2, gender: 'socket' });
  c.libraryId = '';
  const m = HLibrary.matingForConnector(c);
  ok(m, 'karşılık üretilmedi');
  eq(m.gender, 'pin');
  eq(m.confirmed, false);
});
t('BOM her konektör için karşılık satırı üretir', () => {
  const rows = demo.bom.filter((r) => r.item === 'Karşılık Konektör (Tedarik)');
  const total = rows.reduce((a, r) => a + Number(r.qty), 0);
  eq(total, demo.connectors.length, 'karşılık adedi konektör sayısına eşit olmalı');
  rows.forEach((r) => ok(/konektörünün karşılığı/.test(r.description), 'hangi konektöre ait belirtilmemiş'));
});
t('doğrulanmamış karşılıklar BOM açıklamasında işaretli', () => {
  const rows = demo.bom.filter((r) => r.item === 'Karşılık Konektör (Tedarik)');
  ok(rows.some((r) => /doğrulanmalı/.test(r.description)), 'doğrulama uyarısı yok');
});
t('karşılık satırları tekrarlı senkronizasyonda çoğalmaz', () => {
  const s = HDemo.build();
  const n = s.bom.filter((r) => r.item === 'Karşılık Konektör (Tedarik)').length;
  HDerive.syncBom(s); HDerive.syncBom(s);
  eq(s.bom.filter((r) => r.item === 'Karşılık Konektör (Tedarik)').length, n);
});
t('konektör silinince karşılık satırı düşer', () => {
  const s = HDemo.build();
  s.connectors.slice().forEach((c) => HSchema.removeEntity(s, 'connector', c.id));
  HDerive.syncBom(s);
  eq(s.bom.filter((r) => r.item === 'Karşılık Konektör (Tedarik)').length, 0);
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
