/* Faz 2 - Numaralandırma ve kontak veritabanı testleri */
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

['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/numbering.js',
  'render/symbols.js', 'data/library.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js'].forEach(load);

const { HSchema, HNumbering, HContacts, HLibrary, HDemo, HDerive } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function deq(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + '\n      beklenen=' + y + '\n      gelen   =' + x); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

console.log('\n=== Etiket üretimi ===');
t('sayısal', () => deq(HNumbering.generate(5, { scheme: 'numeric' }), ['1', '2', '3', '4', '5']));
t('sayısal, başlangıç 10', () => deq(HNumbering.generate(3, { scheme: 'numeric', start: 10 }), ['10', '11', '12']));
t('MIL alfabetik I/O/Q/S/X/Z atlar', () => {
  const l = HNumbering.generate(20, { scheme: 'alphaMil' });
  deq(l, ['A','B','C','D','E','F','G','H','J','K','L','M','N','P','R','T','U','V','W','Y']);
  ['I','O','Q','S','X','Z'].forEach((c) => ok(l.indexOf(c) < 0, c + ' harfi kullanılmış'));
});
t('MIL alfabetik 20 sonrası çift harfe geçer', () => {
  const l = HNumbering.generate(23, { scheme: 'alphaMil' });
  eq(l[20], 'AA'); eq(l[21], 'AB'); eq(l[22], 'AC');
});
t('tam alfabe 26 sonrası AA', () => {
  const l = HNumbering.generate(28, { scheme: 'alphaFull' });
  eq(l[25], 'Z'); eq(l[26], 'AA'); eq(l[27], 'AB');
});
t('sıra harfi + sütun (rowSize 5)', () => {
  deq(HNumbering.generate(7, { scheme: 'rowAlpha', rowSize: 5 }),
    ['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2']);
});
t('ön ek / son ek', () => {
  deq(HNumbering.generate(3, { scheme: 'numeric', prefix: 'P', suffix: 'x' }), ['P1x', 'P2x', 'P3x']);
});
t('ters çevirme', () => {
  deq(HNumbering.generate(4, { scheme: 'numeric', reverse: true }), ['4', '3', '2', '1']);
});
t('özel liste', () => {
  deq(HNumbering.generate(4, { scheme: 'custom', customLabels: ['TX+', 'TX-', 'RX+'] }),
    ['TX+', 'TX-', 'RX+', '4']);
});
t('zikzak (IDC) sıralaması', () => {
  deq(HNumbering.generate(6, { scheme: 'numeric', order: 'zigzag' }), ['1', '3', '5', '2', '4', '6']);
});
t('büyük sayıda etiket benzersiz', () => {
  ['numeric', 'alphaMil', 'alphaFull'].forEach((s) => {
    const l = HNumbering.generate(200, { scheme: s });
    eq(new Set(l).size, 200, s + ' şemasında tekrar var');
  });
});

console.log('\n=== Konektöre uygulama ===');
t('MIL şeması pinlere uygulanır, shell etkilenmez', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 10 });
  c.numbering.scheme = 'alphaMil';
  const res = HNumbering.applyToConnector(c);
  const nums = HSchema.signalPins(c).map((p) => p.num);
  deq(nums, ['A','B','C','D','E','F','G','H','J','K']);
  eq(HSchema.shellPin(c).num, 'SH', 'shell etiketi değişti');
  ok(res.ok, 'doğrulama başarısız');
});
t('gruplar ayrı şema ve kontak boyutu uygular', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 10 });
  c.numbering.scheme = 'numeric';
  c.numbering.start = 1;
  c.numbering.groups = [
    HNumbering.makeGroup({ name: 'Güç', count: 3, scheme: 'alphaMil', contactSize: '16' }),
    HNumbering.makeGroup({ name: 'Sinyal', count: 4, scheme: 'numeric', start: 1, contactSize: '22D' })
  ];
  HNumbering.applyToConnector(c);
  const pins = HSchema.signalPins(c);
  deq(pins.slice(0, 3).map((p) => p.num), ['A', 'B', 'C']);
  deq(pins.slice(0, 3).map((p) => p.contactSize), ['16', '16', '16']);
  deq(pins.slice(3, 7).map((p) => p.num), ['1', '2', '3', '4']);
  deq(pins.slice(3, 7).map((p) => p.contactSize), ['22D', '22D', '22D', '22D']);
  eq(pins[0].group, 'Güç');
  eq(pins[3].group, 'Sinyal');
  /* kalan 3 pin ana şemayı kullanır */
  deq(pins.slice(7).map((p) => p.num), ['1', '2', '3']);
});
t('grup adedi pin sayısını aşarsa taşmaz', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 3 });
  c.numbering.groups = [HNumbering.makeGroup({ name: 'X', count: 99, scheme: 'numeric' })];
  HNumbering.applyToConnector(c);
  eq(HSchema.signalPins(c).length, 3);
  eq(HSchema.signalPins(c).every((p) => p.num), true);
});
t('çakışma tespiti', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 3 });
  HSchema.signalPins(c)[1].num = '1';
  const v = HNumbering.validate(c);
  ok(v.duplicates.indexOf('1') >= 0, 'çakışma bulunamadı');
  eq(v.ok, false);
});
t('boş etiket tespiti', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 3 });
  HSchema.signalPins(c)[2].num = '';
  eq(HNumbering.validate(c).empties.length, 1);
});
t('mevcut etiketleri özel listeye yakalama', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 4 });
  c.numbering.scheme = 'alphaMil';
  HNumbering.applyToConnector(c);
  deq(HNumbering.captureCustom(c), ['A', 'B', 'C', 'D']);
});
t('pin sayısı artınca yeniden uygulanabilir', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 4 });
  c.numbering.scheme = 'alphaMil';
  HNumbering.applyToConnector(c);
  HSchema.resizeConnectorPins(c, 12);
  HNumbering.applyToConnector(c);
  const nums = HSchema.signalPins(c).map((p) => p.num);
  eq(nums.length, 12);
  eq(nums[11], 'M');
  eq(new Set(nums).size, 12, 'tekrar var');
});

console.log('\n=== Kontak veritabanı ===');
t('boyut bilgisi', () => {
  const c = HContacts.info('22D');
  ok(c, '22D yok');
  eq(c.currentA, 5);
  ok(/M39029/.test(c.pinPN));
});
t('AWG uyum kontrolü', () => {
  eq(HContacts.isCompatible('22D', 22), true);
  eq(HContacts.isCompatible('22D', 28), true);
  eq(HContacts.isCompatible('22D', 16), false, 'AWG16 kontak 22D ile uyumlu görünüyor');
  eq(HContacts.isCompatible('16', 16), true);
  eq(HContacts.isCompatible('16', 28), false);
});
t('AWG için boyut önerisi', () => {
  eq(HContacts.suggestSize(22), '22D');
  eq(HContacts.suggestSize(16), '16');
  eq(HContacts.suggestSize(12), '12');
  eq(HContacts.suggestSize(20), '20');
});
t('cinsiyete göre parça numarası', () => {
  const pin = HContacts.partNumberFor('20', 'pin');
  const sock = HContacts.partNumberFor('20', 'socket');
  ok(pin && sock && pin !== sock, 'pin/soket PN aynı');
});
t('kıvırma aleti', () => {
  const t20 = HContacts.toolFor('20');
  ok(/M22520/.test(t20.tool), 'alet yok');
  ok(t20.positioner, 'pozisyoner yok');
});
t('AWG aralığı etiketi', () => {
  eq(HContacts.awgRangeLabel('16'), 'AWG 20–16');
});
t('bilinmeyen boyut null döner', () => {
  eq(HContacts.info('YOK'), null);
  eq(HContacts.isCompatible('YOK', 22), null);
});

console.log('\n=== Kütüphane entegrasyonu ===');
t('D38999 kaydı MIL harf numaralandırması uygular', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 6 });
  HLibrary.applyToConnector(c, HLibrary.findById('d38999-3-plug'));
  eq(c.numbering.scheme, 'alphaMil');
  deq(HSchema.signalPins(c).map((p) => p.num), ['A', 'B', 'C', 'D', 'E', 'F']);
});
t('D-Sub kaydı sayısal numaralandırma uygular', () => {
  const s = HSchema.createEmpty();
  /* Pin sayısı hedefte kurulur: applyToConnector artık pin sayısına dokunmuyor
     (gerekçe data/library.js içinde ve model-test.js'teki bekçi testte). */
  const c = HSchema.addConnector(s, { pinCount: 9 });
  HLibrary.applyToConnector(c, HLibrary.findById('dsub-9'));
  eq(c.numbering.scheme, 'numeric');
  deq(HSchema.signalPins(c).map((p) => p.num).slice(0, 3), ['1', '2', '3']);
  eq(HSchema.signalPins(c).length, 9, 'pin sayısı bozuldu');
});
t('koaksiyel kaydı özel etiket kullanır', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 1 });
  HLibrary.applyToConnector(c, HLibrary.findById('sma'));
  eq(HSchema.signalPins(c).length, 1);
  eq(HSchema.signalPins(c)[0].num, 'C');
});
t('header kaydı zikzak sıralaması taşır', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 6 });
  HLibrary.applyToConnector(c, HLibrary.findById('header-2x5'));
  eq(c.numbering.order, 'zigzag');
  deq(HSchema.signalPins(c).map((p) => p.num), ['1', '3', '5', '2', '4', '6']);
});

console.log('\n=== Örnek proje + BOM entegrasyonu ===');
const demo = HDemo.build();
t('demo J1 MIL harfleriyle numaralandı', () => {
  const j1 = demo.connectors.find((c) => c.refDes === 'J1');
  deq(HSchema.signalPins(j1).map((p) => p.num), ['A', 'B', 'C', 'D']);
});
t('demo sinyalleri korundu', () => {
  const j1 = demo.connectors.find((c) => c.refDes === 'J1');
  eq(HSchema.signalPins(j1)[0].signal, 'ADC1_SIGNAL');
});
t('kablo etiketleri harf pinlerle üretiliyor', () => {
  const j1 = demo.connectors.find((c) => c.refDes === 'J1');
  const shell = HSchema.shellPin(j1);
  const w = demo.wires.find((x) => x.endA.pinId === shell.id);
  eq(HSchema.endpointInfo(demo, w.endA).label, 'J1-SH');
});
t('BOM kontak satırında alet bilgisi var', () => {
  const row = demo.bom.find((r) => r.item === 'Kontak (Crimp)' && r.notes);
  ok(row, 'aletli kontak satırı yok');
  ok(/M22520/.test(row.notes), 'alet bilgisi eksik: ' + row.notes);
  ok(/AWG/.test(row.description), 'AWG aralığı eksik: ' + row.description);
});
t('kontak P/N boşsa referans yalnız öneri olarak taşınır', () => {
  const s = HDemo.build();
  const j2 = s.connectors.find((c) => c.refDes === 'J2');
  HSchema.signalPins(j2).forEach((p) => { p.contactPN = ''; });
  s.bom = [];
  HDerive.syncBom(s);
  const rows = s.bom.filter((r) => r.item === 'Kontak (Crimp)' && r.refDes.indexOf('J2') >= 0);
  ok(rows.length, 'J2 kontak satırı yok');
  ok(rows.some((r) => /M39029/.test(r.pnHint?.value)), 'kontak önerisi yok');
  ok(rows.every((r) => !r.partNumber), 'öneri sipariş P/N alanına yazıldı');
});
t('soket konektörde soket PN kullanılır', () => {
  const s = HDemo.build();
  const j2 = s.connectors.find((c) => c.refDes === 'J2');
  eq(j2.gender, 'socket');
  HSchema.signalPins(j2).forEach((p) => { p.contactPN = ''; p.contactSize = '20'; });
  s.bom = [];
  HDerive.syncBom(s);
  const row = s.bom.find((r) => r.item === 'Kontak (Crimp)' && r.refDes.indexOf('J2') >= 0);
  eq(row.pnHint?.value, HContacts.partNumberFor('20', 'socket'));
  eq(row.partNumber, '');
});

console.log('\n=== Taşıma uyumluluğu ===');
t('v1 projesi numaralandırma alanlarıyla açılır', () => {
  const v1 = {
    connectors: [{
      id: 'c1', refDes: 'J1', gender: 'Erkek (Pin)', symbol: 'dsub', x: 0, y: 0, pinCount: 2,
      pins: [{ id: 'p1', num: 1, signal: 'A' }, { id: 'p2', num: 2, signal: 'B' }]
    }],
    looseEnds: [], wires: []
  };
  const m = sandbox.HMigrate.migrate(v1);
  const c = m.connectors[0];
  ok(c.numbering, 'numbering yok');
  eq(c.numbering.scheme, 'numeric');
  eq(c.numbering.rowSize, 10);
  ok(Array.isArray(c.numbering.customLabels), 'customLabels dizi değil');
  ok(Array.isArray(c.numbering.groups), 'groups dizi değil');
  /* mevcut etiketler korunmalı, otomatik yeniden numaralandırılmamalı */
  deq(HSchema.signalPins(c).map((p) => p.num), ['1', '2']);
});
t('v2 projesi tur atınca gruplar korunur', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 6 });
  c.numbering.groups = [HNumbering.makeGroup({ name: 'Güç', count: 2, contactSize: '16' })];
  HNumbering.applyToConnector(c);
  const round = sandbox.HMigrate.migrate(JSON.parse(JSON.stringify(s)));
  eq(round.connectors[0].numbering.groups.length, 1);
  eq(round.connectors[0].numbering.groups[0].contactSize, '16');
  eq(HSchema.signalPins(round.connectors[0])[0].group, 'Güç');
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
