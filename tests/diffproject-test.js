/* Revizyon karşılaştırma (core/diffproject.js) testleri
 *
 * Kapsanan sorular:
 *   · ekleme / silme / değişiklik doğru tespit ediliyor mu,
 *   · id değişmiş öğe Ref Des ile yakalanıp "yeniden oluşturulmuş" diye
 *     işaretleniyor mu (sessizce ekleme + silme sayılmıyor mu),
 *   · gürültü bastırılıyor mu (x / y kanvas konumu üretimi değiştirmez),
 *   · aynı projeyle karşılaştırma boş sonuç veriyor mu,
 *   · bozuk veride çöküyor mu,
 *   · üretim özeti "hangi konektör açılacak / hangi tel değişecek / hangi
 *     kontak yeniden kıvrılacak" sorusuna cevap veriyor mu.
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
  'data/wirespec.js', 'data/cables.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js',
  'core/demo.js', 'core/diffproject.js'].forEach(load);

const { HSchema, HDemo, HDiffProject } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const clone = (s) => JSON.parse(JSON.stringify(s));
const base = HDemo.build();

/* Bir öğeyi türüne göre bulmak için kısayollar */
const wireOf = (d, label) => d.changed.concat(d.added, d.removed).find((x) => x.kind === 'wire' && x.name === label);
const connOf = (d, ref) => d.changed.concat(d.added, d.removed).find((x) => x.kind === 'connector' && x.name === ref);

console.log('\n=== Aynı proje ===');

t('proje kendisiyle karşılaştırılınca sonuç boş', () => {
  const d = HDiffProject.diff(base, clone(base));
  eq(d.identical, true, 'aynı sayılmadı:');
  eq(d.counts.added, 0, 'eklenen:');
  eq(d.counts.removed, 0, 'silinen:');
  eq(d.counts.changed, 0, 'değişen:');
  eq(d.counts.moved, 0, 'taşınan:');
  eq(d.production.openConnectors.length, 0, 'açılacak konektör:');
  eq(d.production.recrimp.length, 0, 'yeniden kıvrılacak kontak:');
});

t('aynı projede üretim özeti "iş yok" diyor', () => {
  const d = HDiffProject.diff(base, clone(base));
  ok(d.production.lines.some((l) => l.indexOf('Açılacak konektör yok') >= 0), 'satır yok: ' + d.production.lines.join(' | '));
  ok(d.production.lines.some((l) => l.indexOf('Damarlarda değişiklik yok') >= 0), 'satır yok');
});

console.log('\n=== Ekleme / silme ===');

t('eklenen konektör ve damar yakalanıyor', () => {
  const b = clone(base);
  const j9 = HSchema.addConnector(b, { refDes: 'J9', pinCount: 2 });
  HSchema.addWire(b, {
    endA: { kind: 'connector', refId: j9.id, pinId: HSchema.signalPins(j9)[0].id },
    endB: clone(base.wires[0].endA), lengthMm: 120
  });
  const d = HDiffProject.diff(base, b);
  eq(d.byKind.connector.added.length, 1, 'eklenen konektör:');
  eq(d.byKind.connector.added[0].name, 'J9', 'ad:');
  eq(d.byKind.wire.added.length, 1, 'eklenen damar:');
  eq(d.counts.removed, 0, 'silinen olmamalı:');
});

t('silinen damar ve düğüm yakalanıyor', () => {
  const b = clone(base);
  b.wires.splice(0, 1);
  b.nodes.splice(0, 1);
  const d = HDiffProject.diff(base, b);
  /* Düğüm silinince ona bağlı damarlar da bu karşılaştırmada silinmiş görünür. */
  eq(d.byKind.node.removed.length, 1, 'silinen düğüm:');
  ok(d.byKind.wire.removed.length >= 1, 'silinen damar:');
  eq(d.byKind.wire.added.length, 0, 'yanlışlıkla ekleme:');
});

t('eklenen terminal / eleman / kablo grubu ayrı türde raporlanıyor', () => {
  const b = clone(base);
  HSchema.addTerminal(b, { refDes: 'E9', type: 'ring' });
  HSchema.addComponent(b, { refDes: 'D9', type: 'diode' });
  HSchema.addWireGroup(b, { type: 'twisted-pair', wireIds: [b.wires[0].id, b.wires[1].id] });
  const d = HDiffProject.diff(base, b);
  eq(d.byKind.terminal.added.length, 1, 'terminal:');
  eq(d.byKind.component.added.length, 1, 'eleman:');
  eq(d.byKind.wireGroup.added.length, 1, 'kablo grubu:');
});

console.log('\n=== Alan değişiklikleri ===');

t('boy / AWG / renk değişikliği ayrı ayrı raporlanıyor', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  b.wires[3].awg = '18';
  b.wires[4].color = { base: 'BU', stripe: '' };
  const d = HDiffProject.diff(base, b);
  eq(d.byKind.wire.changed.length, 3, 'değişen damar:');
  const alan = (i) => d.byKind.wire.changed[i].fields.map((f) => f.label);
  const tum = d.byKind.wire.changed.reduce((a, c) => a.concat(c.fields.map((f) => f.label)), []);
  ok(tum.indexOf('Boy (mm)') >= 0, 'boy değişikliği yok: ' + tum.join(','));
  ok(tum.indexOf('AWG') >= 0, 'AWG değişikliği yok: ' + tum.join(','));
  ok(tum.indexOf('Renk') >= 0, 'renk değişikliği yok: ' + tum.join(','));
  ok(alan(0).length >= 1, 'ilk kayıt boş');
});

t('sinyal adı ve kontak boyutu pin düzeyinde yakalanıyor', () => {
  const b = clone(base);
  b.connectors[0].pins[0].signal = 'YENI_SINYAL';
  b.connectors[0].pins[1].contactSize = '12';
  const d = HDiffProject.diff(base, b);
  const c = connOf(d, 'J1');
  ok(c && c.pins, 'J1 değişikliği yok');
  eq(c.pins.changed.length, 2, 'değişen pin:');
  const etiket = c.pins.changed.reduce((a, p) => a.concat(p.fields.map((f) => f.label)), []);
  ok(etiket.indexOf('Sinyal adı') >= 0, 'sinyal adı yok');
  ok(etiket.indexOf('Kontak boyutu') >= 0, 'kontak boyutu yok');
});

t('parça numarası değişikliği konektör ve düğümde yakalanıyor', () => {
  const b = clone(base);
  b.connectors[0].partNumber = 'D38999/26WB35SN';
  b.nodes[1].partNumber = 'YENI-PN-1';
  const d = HDiffProject.diff(base, b);
  ok(connOf(d, 'J1').fields.some((f) => f.label === 'Parça no'), 'konektör parça no yok');
  ok(d.byKind.node.changed.some((x) => x.fields.some((f) => f.label === 'Parça no')), 'düğüm parça no yok');
});

t('pin eklenmesi / silinmesi yakalanıyor', () => {
  const b = clone(base);
  b.connectors[0].pins.push({ id: 'yenipin1', num: '99', signal: 'EK', contactType: 'pin' });
  b.connectors[1].pins.splice(0, 1);
  const d = HDiffProject.diff(base, b);
  eq(connOf(d, 'J1').pins.added.length, 1, 'eklenen pin:');
  eq(connOf(d, 'J2').pins.removed.length, 1, 'silinen pin:');
});

t('değişmeyen alan rapora girmiyor (gereksiz satır yok)', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  const d = HDiffProject.diff(base, b);
  const w = d.byKind.wire.changed[0];
  eq(w.fields.length, 1, 'yalnız boy değişmeliydi, gelen: ' + w.fields.map((f) => f.label).join(','));
});

console.log('\n=== Gürültü bastırma ===');

t('kanvas konumu değişikliği "değişiklik" sayılmıyor', () => {
  const b = clone(base);
  b.connectors[0].x += 120;
  b.connectors[0].y -= 60;
  b.nodes[0].x += 40;
  const d = HDiffProject.diff(base, b);
  eq(d.counts.changed, 0, 'konum değişikliği changed listesine sızmış:');
  eq(d.identical, true, 'içerik aynı sayılmadı:');
  eq(d.counts.moved, 2, 'taşınan öğe:');
  eq(d.production.openConnectors.length, 0, 'konum yüzünden konektör açtırılmış:');
});

t('konum değişikliği bastırılabiliyor', () => {
  const b = clone(base);
  b.connectors[0].x += 120;
  eq(HDiffProject.diff(base, b, { ignoreMoves: true }).counts.moved, 0, 'bastırılmadı:');
  eq(HDiffProject.diff(base, b).counts.moved, 1, 'varsayılanda görünmüyor:');
});

t('yalnız belge alanı değişince konektör AÇTIRILMIYOR', () => {
  const b = clone(base);
  b.connectors[0].name = 'ADC Ünitesi (rev B)';
  b.connectors[0].pins[0].signal = 'ADC1_SIG';
  const d = HDiffProject.diff(base, b);
  eq(d.counts.changed, 1, 'değişiklik yakalanmadı:');
  eq(d.production.openConnectors.length, 0, 'belge değişikliği konektör açtırmış:');
  const rec = d.production.connectors.find((c) => c.refDes === 'J1');
  ok(rec && rec.documentation.length >= 2, 'belge gerekçesi listelenmemiş');
  ok(d.production.lines.some((l) => l.indexOf('Yalnız belge güncellemesi') >= 0), 'özet satırı yok');
});

t('türetilen listeler (bom, testPlan) karşılaştırmaya girmiyor', () => {
  const b = clone(base);
  b.bom = [];
  b.testPlan = [];
  b.segments = [];
  eq(HDiffProject.diff(base, b).identical, true, 'türetilen liste farkı rapora girmiş');
});

t('toplam 400 mm aynı kalsa da segment, makaron ve fiziksel güzergâh farkları görünür', () => {
  const a = HSchema.createEmpty();
  const start = HSchema.addConnector(a, { pinCount: 1 });
  const via = HSchema.addNode(a, { type: 'breakout' });
  const end = HSchema.addTerminal(a, { type: 'ring' });
  const fromRef = { kind: 'connector', refId: start.id };
  const midRef = { kind: 'node', refId: via.id };
  const toRef = { kind: 'terminal', refId: end.id };
  HSchema.addSegment(a, { fromRef, toRef: midRef, lengthMm: 100, sleeveType: 'heat-shrink' });
  HSchema.addSegment(a, { fromRef: midRef, toRef, lengthMm: 300 });
  const w = HSchema.addWire(a, { endA: { ...fromRef, pinId: start.pins[0].id }, endB: toRef,
    route: [via.id], lengthMode: 'segment', lengthMm: 400 });
  const b = clone(a);
  b.segments[0].lengthMm = 160;
  b.segments[1].lengthMm = 240;
  const d = HDiffProject.diff(a, b);
  eq(HDiffProject.diff(a, clone(a)).identical, true);
  eq(d.identical, false);
  eq(d.byKind.segment.changed.length, 2);
  eq(d.byKind.segment.changed[0].fields[0].from, '100');
  eq(d.byKind.segment.changed[0].fields[0].to, '160');
  eq(d.byKind.wire.changed.length, 0);
  const other = HSchema.addNode(b, { type: 'breakout' });
  b.wires.find(candidate => candidate.id === w.id).route = [other.id];
  ok(HDiffProject.diff(a, b).byKind.wire.changed[0].fields.some(f => f.field === 'route'));
});

t('aksesuar, kontak/terminal soyma, sabit kablo boyu ve elle BOM değişiklikleri görünür', () => {
  const a = clone(base);
  a.bom.push({ id: 'qa-bom', auto: false, partNumber: 'QA-WASHER', qty: 4 });
  const cable = HSchema.addCable(a, { lengthMm: 600 });
  cable.lengthMm = 600;
  const b = clone(a);
  b.connectors[0].accessories.dustCover.present = true;
  b.connectors[0].accessories.dustCover.partNumber = 'QA-DUST';
  b.connectors[0].pins[0].contactStripLengthMm = 8;
  b.terminals[0].stripLengthMm = 6;
  b.cables.find(x => x.id === cable.id).lengthMm = 850;
  b.bom.find(x => x.id === 'qa-bom').qty = 9;
  const d = HDiffProject.diff(a, b);
  ok(d.byKind.connector.changed.some(x => x.fields.some(f => f.field === 'accessories.dustCover.partNumber')));
  ok(d.byKind.connector.changed[0].pins.changed[0].fields.some(f => f.field === 'contactStripLengthMm'));
  ok(d.byKind.terminal.changed[0].fields.some(f => f.field === 'stripLengthMm'));
  ok(d.byKind.cable.changed[0].fields.some(f => f.field === 'lengthMm' && f.to === '850'));
  ok(d.byKind.bom.changed[0].fields.some(f => f.field === 'qty' && f.to === '9'));
});

t('değişen kapsam dışı özel alan için aynı sonucu verilmez, alan yolu bildirilir', () => {
  const b = clone(base);
  b.extensionData = { custom: '(new)' };
  b.connectors[0].shell.customTorque = 1.2;
  const d = HDiffProject.diff(base, b);
  eq(d.identical, false);
  ok(d.uncomparedFields.includes('extensionData'));
  ok(d.uncomparedFields.includes('connectors.shell.customTorque'));
});

console.log('\n=== Kimlik eşleştirmesi ===');

t('id değişmiş konektör Ref Des ile yakalanıp işaretleniyor', () => {
  const b = clone(base);
  b.connectors[0].id = 'bambaska_id';
  b.wires.forEach((w) => {
    [w.endA, w.endB].forEach((e) => { if (e && e.refId === base.connectors[0].id) e.refId = 'bambaska_id'; });
  });
  const d = HDiffProject.diff(base, b);
  eq(d.byKind.connector.added.length, 0, 'yeni konektör sayılmış:');
  eq(d.byKind.connector.removed.length, 0, 'silinmiş sayılmış:');
  const r = d.rebuilt.find((x) => x.kind === 'connector');
  ok(r, 'yeniden oluşturulmuş işareti yok');
  eq(r.name, 'J1', 'ad:');
  eq(r.rebuilt, true, 'işaret:');
  eq(r.oldId !== r.id, true, 'id gerçekten değişmiş olmalı');
});

t('tüm kimlikler yenilenince içerik farkı çıkmıyor, hepsi işaretleniyor', () => {
  const b = clone(base);
  const map = {};
  b.connectors.forEach((c, i) => { map[c.id] = 'nc' + i; c.id = map[c.id]; });
  b.nodes.forEach((nd, i) => { map[nd.id] = 'nn' + i; nd.id = map[nd.id]; });
  b.terminals.forEach((x, i) => { map[x.id] = 'nt' + i; x.id = map[x.id]; });
  b.components.forEach((x, i) => { map[x.id] = 'nk' + i; x.id = map[x.id]; });
  b.wires.forEach((w, i) => {
    w.id = 'nw' + i;
    [w.endA, w.endB].forEach((e) => { if (e && map[e.refId]) e.refId = map[e.refId]; });
  });
  const d = HDiffProject.diff(base, b);
  eq(d.counts.added, 0, 'eklenen:');
  eq(d.counts.removed, 0, 'silinen:');
  eq(d.counts.changed, 0, 'değişen:');
  ok(d.counts.rebuilt >= base.connectors.length, 'yeniden oluşturulmuş sayısı: ' + d.counts.rebuilt);
});

t('Ref Des büyük/küçük harf farkı ayrı öğe saymıyor (Türkçe kural)', () => {
  const b = clone(base);
  b.connectors[0].id = 'x1';
  b.connectors[0].refDes = 'j1';
  b.wires.forEach((w) => {
    [w.endA, w.endB].forEach((e) => { if (e && e.refId === base.connectors[0].id) e.refId = 'x1'; });
  });
  const d = HDiffProject.diff(base, b);
  eq(d.byKind.connector.added.length, 0, 'ayrı öğe sayılmış:');
  const r = d.rebuilt.find((x) => x.kind === 'connector');
  ok(r && r.fields.some((f) => f.label === 'Ref Des'), 'Ref Des değişikliği raporlanmamış');
});

t('id değişmiş damar bağlantı imzasıyla yakalanıyor', () => {
  const b = clone(base);
  b.wires[0].id = 'yeni_damar_id';
  b.wires[0].lengthMm = 777;
  const d = HDiffProject.diff(base, b);
  eq(d.byKind.wire.added.length, 0, 'yeni damar sayılmış:');
  eq(d.byKind.wire.removed.length, 0, 'silinmiş sayılmış:');
  const w = d.byKind.wire.changed[0];
  ok(w && w.rebuilt, 'yeniden oluşturulmuş işareti yok');
  ok(w.fields.some((f) => f.label === 'Boy (mm)'), 'boy farkı yakalanmadı');
});

t('gerçekten yeni öğe "yeniden oluşturulmuş" sayılmıyor', () => {
  const b = clone(base);
  HSchema.addConnector(b, { refDes: 'J77', pinCount: 2 });
  const d = HDiffProject.diff(base, b);
  eq(d.counts.rebuilt, 0, 'yanlış işaret:');
  eq(d.byKind.connector.added.length, 1, 'eklenen:');
});

console.log('\n=== Üretim özeti ===');

t('boy değişen damarın konektörü açılacak listesinde', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  const d = HDiffProject.diff(base, b);
  ok(d.production.openConnectors.length >= 1, 'açılacak konektör yok');
  const ref = d.production.openConnectors.map((c) => c.refDes);
  ok(ref.length >= 1, 'liste boş');
  ok(d.production.lines[0].indexOf('Açılacak konektör / uç:') === 0, 'ilk satır özet değil');
  ok(d.production.recrimp.length >= 1, 'yeniden kıvrılacak kontak yok');
  ok(d.production.recrimp.every((r) => r.refDes && r.cavity), 'kontak kaydı eksik');
});

t('AWG değişikliği kontağı yeniden kıvırtıyor, gerekçesi yazılı', () => {
  const b = clone(base);
  b.wires[3].awg = '18';
  const d = HDiffProject.diff(base, b);
  const r = d.production.recrimp.find((x) => x.reason.indexOf('AWG') >= 0);
  ok(r, 'AWG gerekçeli kontak yok: ' + JSON.stringify(d.production.recrimp));
});

t('kontak parça no değişikliği pinyle birlikte raporlanıyor', () => {
  const b = clone(base);
  b.connectors[1].pins[0].contactPN = 'M39029/58-360';
  const d = HDiffProject.diff(base, b);
  const r = d.production.recrimp.find((x) => x.refDes === 'J2');
  ok(r, 'J2 kontağı listelenmemiş');
  ok(r.cavity, 'pin yok');
  ok(r.reason.indexOf('Kontak parça no') >= 0, 'gerekçe: ' + r.reason);
});

t('eklenen ve sökülen damar üretim özetinde ayrı satırlarda', () => {
  const b = clone(base);
  b.wires.splice(0, 1);
  const j = b.connectors[0], k = b.connectors[2];
  HSchema.addWire(b, {
    endA: { kind: 'connector', refId: j.id, pinId: HSchema.signalPins(j)[1].id },
    endB: { kind: 'connector', refId: k.id, pinId: HSchema.signalPins(k)[0].id },
    lengthMm: 400
  });
  const d = HDiffProject.diff(base, b);
  ok(d.production.lines.some((l) => l.indexOf('Eklenecek damar') === 0), 'ekleme satırı yok');
  ok(d.production.lines.some((l) => l.indexOf('Sökülecek damar') === 0), 'sökme satırı yok');
  ok(d.production.wires.some((w) => w.change === 'eklendi'), 'eklenen damar kaydı yok');
  ok(d.production.wires.some((w) => w.change === 'söküldü'), 'sökülen damar kaydı yok');
});

t('aynı kontak birden çok kez listelenmiyor', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  b.wires[2].sleeveType = 'braid';
  const d = HDiffProject.diff(base, b);
  const anahtar = d.production.recrimp.map((r) => r.refDes + '|' + r.cavity + '|' + r.reason);
  eq(anahtar.length, new Set(anahtar).size, 'tekrarlı kontak kaydı: ' + anahtar.join(' / '));
});

t('antet alanı değişiklikleri ayrı listede', () => {
  const b = clone(base);
  b.meta.revision = 'B';
  b.meta.projectName = 'Örnek Harness — Rev B';
  const d = HDiffProject.diff(base, b);
  eq(d.meta.length, 2, 'antet farkı:');
  eq(d.identical, true, 'antet değişikliği içerik farkı sayılmış:');
});

console.log('\n=== Dayanıklılık ===');

t('bozuk / eksik veride çökmüyor', () => {
  const girdiler = [
    [null, null], [undefined, {}], [{}, null], [{ wires: 'abc' }, { connectors: 5 }],
    [{ wires: [{}] }, { wires: [{}] }], [{ wires: [null, 3, 'x'] }, {}],
    [{ connectors: [{ id: 'a' }] }, { connectors: [{ id: 'a', pins: 'yok' }] }],
    [base, {}], [{}, base]
  ];
  girdiler.forEach((g, i) => {
    const d = HDiffProject.diff(g[0], g[1]);
    ok(d && d.counts && Array.isArray(d.production.lines), 'girdi ' + i + ': sonuç eksik');
  });
});

t('uçları çözülemeyen damar çökertmiyor', () => {
  const a = { wires: [{ id: 'w1', endA: { kind: 'connector', refId: 'yok', pinId: 'yok' }, endB: null, lengthMm: 100 }] };
  const b = { wires: [{ id: 'w1', endA: { kind: 'connector', refId: 'yok', pinId: 'yok' }, endB: null, lengthMm: 200 }] };
  const d = HDiffProject.diff(a, b);
  eq(d.byKind.wire.changed.length, 1, 'değişiklik:');
});

t('çağıranın proje nesneleri değiştirilmiyor', () => {
  const a = { wires: [] }, b = { wires: [] };
  HDiffProject.diff(a, b);
  eq(Object.keys(a).length, 1, 'eski durum değiştirilmiş:');
  eq(Object.keys(b).length, 1, 'yeni durum değiştirilmiş:');
});

t('boş proje ile dolu proje arasındaki fark tam listeleniyor', () => {
  const bos = HSchema.createEmpty();
  const d = HDiffProject.diff(bos, base);
  eq(d.counts.removed, 0, 'silinen:');
  eq(d.byKind.connector.added.length, base.connectors.length, 'konektör:');
  eq(d.byKind.wire.added.length, base.wires.length, 'damar:');
  ok(d.production.openConnectors.length >= base.connectors.length, 'açılacak uç sayısı düşük');
});

t('değişiklik yönü doğru: from eski, to yeni', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  const d = HDiffProject.diff(base, b);
  const f = d.byKind.wire.changed[0].fields[0];
  eq(f.from, String(base.wires[2].lengthMm), 'eski değer:');
  eq(f.to, '999', 'yeni değer:');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
