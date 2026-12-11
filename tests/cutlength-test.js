/* Segment bazlı uzunluk + kesim uzunluğu testleri (DOM'suz)
 *
 * Kapsam:
 *   1) Demet parçası ↔ tel boyu türetmesi (tek ve çok parçalı yol)
 *   2) Elle girilen boyların KORUNMASI ve geriye dönük uyum
 *   3) Kesim boyu hesabı — hepsi ELLE DOĞRULANABİLİR vakalar
 *   4) Uç türüne göre paylar ve payın kaynağı
 *   5) Bozuk / eksik veride çökmeme
 *   6) CSV çıktısı ve HCutLength yokken bozulmama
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
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/numbering.js',
  'render/symbols.js', 'data/library.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js',
  'core/cutlength.js', 'core/demo.js', 'core/project-file.js', 'data/crimpspec.js', 'ui/crimp.js'].forEach(load);

const { HSchema, HMigrate, HCutLength, HDemo } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* --- Ortak kurgu: J1 ─(12 tel)─ BP1 ─(1 tel)─ J2 --- */
function build() {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 12 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 12 });
  const bp = HSchema.addNode(s, { refDes: 'BP1', type: 'breakout' });
  const wires = [];
  for (let i = 0; i < 12; i++) {
    wires.push(HSchema.addWire(s, {
      endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[i].id },
      endB: { kind: 'node', refId: bp.id, pinId: null },
      lengthMm: 260
    }));
  }
  return { s, j1, j2, bp, wires };
}

console.log('\n=== 1) Demet parçası ↔ tel boyu ===');

t('boş projede parça dizisi var ve boştur', () => {
  const s = HSchema.createEmpty();
  ok(Array.isArray(s.segments), 'segments dizi değil');
  eq(s.segments.length, 0);
});

t('parça anahtarı YÖNSÜZDÜR (J1,BP1) === (BP1,J1)', () => {
  const { s, j1, bp } = build();
  const a = { kind: 'connector', refId: j1.id };
  const b = { kind: 'node', refId: bp.id };
  eq(HSchema.segmentPairKey(a, b), HSchema.segmentPairKey(b, a));
  ok(HSchema.segmentPairKey(a, a) === '', 'aynı varlık için anahtar üretilmemeli');
  eq(HSchema.segmentPairKey(a, null), '');
});

t('syncSegments aynı iki varlık arasındaki 12 teli TEK parçada toplar', () => {
  const { s } = build();
  const rep = HSchema.syncSegments(s);
  eq(rep.created.length, 1, 'oluşan parça sayısı:');
  eq(s.segments.length, 1);
  eq(s.segments[0].lengthMm, 260, 'tohum boyu:');
  eq(rep.details[0].wireCount, 12, 'parçayı paylaşan tel:');
});

t('parçayı paylaşan teller wiresOnSegment ile bulunur', () => {
  const { s } = build();
  HSchema.syncSegments(s);
  eq(HSchema.wiresOnSegment(s, s.segments[0]).length, 12);
});

t('tek parçalı yolda boy parçadan türetilir', () => {
  const { s, wires } = build();
  HSchema.syncSegments(s);
  const w = wires[0];
  const res = HSchema.setWireLengthMode(s, w, 'segment');
  ok(res.ok, res.reason);
  eq(w.lengthMode, 'segment');
  eq(HSchema.segmentLengthSum(s, w), 260);
  eq(w.lengthMm, 260, 'yansıtılan boy:');
});

t('parça boyu değişince PAYLAŞAN TÜM tellerin boyu birlikte değişir', () => {
  const { s, wires } = build();
  HSchema.syncSegments(s);
  wires.forEach((w) => HSchema.setWireLengthMode(s, w, 'segment'));
  s.segments[0].lengthMm = 275;
  const n = HSchema.syncWireLengths(s);
  eq(n, 12, 'güncellenen tel sayısı:');
  ok(wires.every((w) => w.lengthMm === 275), 'tüm teller 275 mm olmalı');
});

t('çok parçalı yol: J1 → BP1 → J2 boyu parçaların TOPLAMIDIR', () => {
  const { s, j1, j2, bp, wires } = build();
  /* BP1 ile J2 arasında da tel olsun ki o parça da doğsun */
  HSchema.addWire(s, {
    endA: { kind: 'node', refId: bp.id, pinId: null },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id },
    lengthMm: 140
  });
  HSchema.syncSegments(s);
  eq(s.segments.length, 2, 'parça sayısı:');

  /* J1'den J2'ye BP1 üzerinden geçen tel */
  const through = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[11].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[1].id },
    lengthMm: 999,
    route: [bp.id]
  });
  eq(HSchema.wireSegmentPath(s, through).length, 2, 'yol parça sayısı:');
  HSchema.setWireLengthMode(s, through, 'segment');
  eq(through.lengthMm, 400, '260 + 140 = 400 olmalı:');
});

t('parça eksikse türetme SAYI ÜRETMEZ ve son değer korunur', () => {
  const { s, j1, j2 } = build();
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id },
    lengthMm: 512
  });
  const res = HSchema.setWireLengthMode(s, w, 'segment');
  ok(res.ok, 'kip değişmeli');
  eq(res.derivedMm, null, 'türetilen boy:');
  eq(w.lengthMm, 512, 'girilen boy korunmalı:');
  ok(res.reason.length > 0, 'gerekçe metni yok');
});

t('parça boyu 0 ise "girilmedi" sayılır, toplam üretilmez', () => {
  const { s, wires } = build();
  HSchema.syncSegments(s);
  s.segments[0].lengthMm = 0;
  eq(HSchema.segmentLengthSum(s, wires[0]), null);
});

t('kullanılmayan parça denetimde görünür', () => {
  const { s, wires } = build();
  HSchema.syncSegments(s);
  HSchema.removeWire(s, wires[0].id);
  const audit = HSchema.lengthAudit(s);
  eq(audit.unusedSegments.length, 0, '11 tel hâlâ geçiyor olmalı');
  wires.slice(1).forEach((w) => HSchema.removeWire(s, w.id));
  eq(HSchema.lengthAudit(s).unusedSegments.length, 1, 'artık hiçbir tel geçmiyor');
});

console.log('\n=== 2) Geriye dönük uyum ===');

t('yeni telin varsayılan kipi "manual"', () => {
  const { wires } = build();
  eq(wires[0].lengthMode, 'manual');
});

t('parça oluşturmak elle girilen boyları DEĞİŞTİRMEZ', () => {
  const { s, wires } = build();
  wires[3].lengthMm = 265;          /* yanlış girilmiş tel */
  HSchema.syncSegments(s);
  eq(wires[0].lengthMm, 260, 'diğer teller:');
  eq(wires[3].lengthMm, 265, 'yanlış girilen tel dokunulmadan kalmalı:');
});

t('elle kipte kalan telin boyu syncWireLengths ile değişmez', () => {
  const { s, wires } = build();
  HSchema.syncSegments(s);
  s.segments[0].lengthMm = 300;
  eq(HSchema.syncWireLengths(s), 0, 'hiçbir tel parça kipinde değil');
  ok(wires.every((w) => w.lengthMm === 260), 'boylar korunmalı');
});

t('tutarsızlık DENETÇİDE bildirilir, veri değiştirilmez', () => {
  const { s, wires } = build();
  wires[3].lengthMm = 265;
  HSchema.syncSegments(s);              /* tohum: en büyük = 265 */
  eq(s.segments[0].lengthMm, 265, 'tohum en büyük değer olmalı:');
  const iss = HSchema.lengthIssues(s, wires[0]);
  eq(iss.length, 1, 'uyarı sayısı:');
  eq(iss[0].id, 'mismatch');
  eq(wires[0].lengthMm, 260, 'veri değişmemeli:');
  /* Doğru girilmiş telde uyarı yok */
  eq(HSchema.lengthIssues(s, wires[3]).length, 0);
});

t('parça yokken elle kipte hiç uyarı üretilmez (sessiz varsayılan)', () => {
  const { s, wires } = build();
  eq(HSchema.lengthAudit(s).wireIssues.length, 0);
  eq(HSchema.lengthIssues(s, wires[0]).length, 0);
});

t('eski proje dosyası (segments/cutParams yok) taşınınca çökmez', () => {
  const old = {
    schemaVersion: 2,
    connectors: [{ id: 'c1', refDes: 'J1', pins: [{ id: 'p1', num: '1' }] }],
    wires: [{ id: 'w1', endA: { kind: 'connector', refId: 'c1', pinId: 'p1' }, endB: null, lengthMm: 180 }]
  };
  const s = HMigrate.migrate(old);
  ok(Array.isArray(s.segments), 'segments dizisi yok');
  eq(s.wires[0].lengthMode, 'manual', 'kip:');
  eq(s.wires[0].lengthMm, 180, 'boy korunmalı:');
  eq(HSchema.segmentLengthSum(s, s.wires[0]), null);
  eq(HSchema.lengthIssues(s, s.wires[0]).length, 0);
});

t('migrate edilen eski projede cutParams okunabilir (varsayılana düşer)', () => {
  const s = HMigrate.migrate({ schemaVersion: 2, connectors: [], wires: [] });
  const p = HCutLength.paramsOf(s);
  eq(p.freeEndMm, 0);
  eq(p.serviceLoopMm, null);
});

console.log('\n=== 3) Kesim boyu hesabı (elle doğrulanabilir) ===');

/* J1 (breakout 30, strip 6) — J2 (breakout 30, strip 6), güzergâh 260
 * pay A = 30 + 6 = 36 ; pay B = 36 ; servis yok
 * kesim = 260 + 36 + 36 = 332 */
function twoConnectors(lenMm) {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id },
    lengthMm: lenMm
  });
  return { s, j1, j2, w };
}

t('konektör–konektör: 260 + 36 + 36 = 332', () => {
  const { s, w } = twoConnectors(260);
  const r = HCutLength.forWire(s, w, null);
  eq(r.routeMm, 260);
  eq(r.ends[0].mm, 36, 'uç A payı:');
  eq(r.ends[1].mm, 36, 'uç B payı:');
  eq(r.allowanceMm, 72);
  eq(r.cutMm, 332);
  eq(r.missing.length, 0, 'eksik: ' + r.missing.join(' '));
});

t('konektör kaydındaki pay değişince kesim boyu değişir', () => {
  const { s, j1, w } = twoConnectors(260);
  j1.breakoutMm = 50;
  j1.stripLengthMm = 8;
  const r = HCutLength.forWire(s, w, null);
  eq(r.ends[0].mm, 58);
  eq(r.cutMm, 260 + 58 + 36);
});

t('tel ucu soyma ölçüsü seçilen uca uygulanır; 0 korunur ve alan boşaltılınca varsayılan geri gelir', () => {
  const { s, j1, j2, w } = twoConnectors(260);
  w.stripLengthAMm = 12.5;
  w.stripLengthBMm = 0;
  const changed = HCutLength.forWire(s, w);
  eq(changed.ends[0].parts[1].mm, 12.5);
  eq(changed.ends[1].parts[1].mm, 0);
  eq(changed.cutMm, 332.5);
  eq(j1.stripLengthMm, 6);
  eq(j2.stripLengthMm, 6);
  delete w.stripLengthAMm;
  eq(HCutLength.wireStripInfo(s, w, 'endA').inheritedMm, 6);
  eq(HCutLength.forWire(s, w).cutMm, 326);
});

t('uçları değiştirirken ve .mah açarken soyma ölçüsü aynı fiziksel uçta kalır', () => {
  const { s, j1, j2, w } = twoConnectors(260);
  w.stripLengthAMm = 11;
  w.stripLengthBMm = 0;
  HSchema.swapWireEnds(w);
  eq(w.endA.refId, j2.id);
  eq(w.endB.refId, j1.id);
  const restored = HMigrate.migrate(sandbox.HProjectFile.parse(sandbox.HProjectFile.stringify(s)));
  const wire = restored.wires[0];
  eq(HSchema.wireStripLengthMm(wire, 'endA'), 0);
  eq(HSchema.wireStripLengthMm(wire, 'endB'), 11);
  eq(HCutLength.forWire(restored, wire).cutMm, 331);
  eq(HSchema.addWire(s, { stripLengthAMm: 0, stripLengthBMm: 2.5 }).stripLengthAMm, 0);
});

t('terminal soyma ölçüsü kesim hesabında terminal ve proje değerlerine önceliklidir', () => {
  const { s, w } = twoConnectors(260);
  const terminal = HSchema.addTerminal(s, { type: 'ring', stripLengthMm: 9 });
  s.cutParams.terminalMm = 15;
  w.endB = { kind: 'terminal', refId: terminal.id };
  w.stripLengthBMm = 4;
  eq(HCutLength.forWire(s, w).ends[1].mm, 4);
  eq(sandbox.HCrimp.buildRows(s).find((row) => row.kind === 'terminal').strip, '4 mm');
  delete w.stripLengthBMm;
  eq(HCutLength.forWire(s, w).ends[1].mm, 9);
  eq(sandbox.HCrimp.buildRows(s).find((row) => row.kind === 'terminal').strip, '9 mm');
});

t('kıvırma ve CSV ilgili tel uçlarını ayrı okur; ölçü silinince kontak verisine dönülür', () => {
  const { s, j1, j2, w } = twoConnectors(260);
  HSchema.signalPins(j1)[0].contactStripLengthMm = 8;
  w.stripLengthAMm = 4.75;
  w.stripLengthBMm = 0;
  const rows = sandbox.HCrimp.buildRows(s);
  eq(rows.find((row) => row.refDes === 'J1').strip, '4.75 mm');
  eq(rows.find((row) => row.refDes === 'J2').strip, '0 mm');
  ok(sandbox.HCrimp.toCsv(s).includes('4.75 mm'));
  delete w.stripLengthAMm;
  eq(sandbox.HCrimp.buildRows(s).find((row) => row.refDes === 'J1').strip, '8 mm');
});

t('açık uç soyma alanı kesim payına eklenmez ve bozuk değer varsayılana döner', () => {
  const { s, w } = twoConnectors(260);
  const terminal = HSchema.addTerminal(s, { type: 'loose' });
  w.endB = { kind: 'terminal', refId: terminal.id };
  w.stripLengthAMm = -2;
  w.stripLengthBMm = 100;
  eq(HCutLength.wireStripInfo(s, w, 'endB').applicable, false);
  eq(HCutLength.forWire(s, w).cutMm, 296);
  ok(!sandbox.HCrimp.buildRows(s).some((row) => row.kind === 'terminal'));
});

t('servis kıvrımı BOŞKEN hesaba katılmaz ve bildirilir', () => {
  const { s, w } = twoConnectors(260);
  const r = HCutLength.forWire(s, w, null);
  eq(r.serviceApplied, false);
  eq(r.serviceMm, null);
  eq(r.cutMm, 332, 'servis payı sessizce eklenmemeli:');
});

t('servis kıvrımı girilince tel BAŞINA BİR kez eklenir', () => {
  const { s, w } = twoConnectors(260);
  s.cutParams.serviceLoopMm = 50;
  const r = HCutLength.forWire(s, w, null);
  eq(r.serviceApplied, true);
  eq(r.cutMm, 332 + 50, 'iki uç için iki kez eklenmemeli:');
});

t('güzergâh boyu girilmemişse kesim boyu üretilmez', () => {
  const { s, w } = twoConnectors(0);
  const r = HCutLength.forWire(s, w, null);
  eq(r.cutMm, null);
  ok(r.missing.join(' ').indexOf('Güzergâh') >= 0, 'gerekçe: ' + r.missing.join(' '));
});

t('demet parçası kipindeki tel kesim hesabında türetilen boyu kullanır', () => {
  const { s, wires } = build();
  HSchema.syncSegments(s);
  s.segments[0].lengthMm = 300;
  HSchema.setWireLengthMode(s, wires[0], 'segment');
  const r = HCutLength.forWire(s, wires[0], null);
  eq(r.lengthMode, 'segment');
  eq(r.routeMm, 300);
  /* uç B dallanma noktasıdır: pay 0 (geçiş noktası) */
  eq(r.ends[1].kindId, 'free');
  eq(r.cutMm, 300 + 36 + 0);
});

console.log('\n=== 4) Uç türüne göre paylar ===');

function endKindState() {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 6 });
  const ring = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  const loose = HSchema.addTerminal(s, { refDes: 'E2', type: 'loose' });
  const sp = HSchema.addNode(s, { refDes: 'SP1', type: 'splice' });
  const gnd = HSchema.addNode(s, { refDes: 'GND1', type: 'ground' });
  const bp = HSchema.addNode(s, { refDes: 'BP1', type: 'breakout' });
  const d1 = HSchema.addComponent(s, { refDes: 'D1', type: 'diode' });
  const mk = (end, i) => HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[i].id },
    endB: end, lengthMm: 200
  });
  return {
    s, j1,
    ring: mk({ kind: 'terminal', refId: ring.id, pinId: null }, 0),
    loose: mk({ kind: 'terminal', refId: loose.id, pinId: null }, 1),
    splice: mk({ kind: 'node', refId: sp.id, pinId: null }, 2),
    ground: mk({ kind: 'node', refId: gnd.id, pinId: null }, 3),
    breakout: mk({ kind: 'node', refId: bp.id, pinId: null }, 4),
    comp: mk({ kind: 'component', refId: d1.id, pinId: d1.pins[0].id }, 5),
    ringTerm: ring
  };
}

t('uç türleri doğru sınıflandırılır', () => {
  const x = endKindState();
  eq(HCutLength.endKindOf(x.s, x.ring.endB), 'terminal');
  eq(HCutLength.endKindOf(x.s, x.loose.endB), 'free', 'açık uç serbest uçtur');
  eq(HCutLength.endKindOf(x.s, x.splice.endB), 'splice');
  eq(HCutLength.endKindOf(x.s, x.ground.endB), 'terminal', 'topraklama pabuçla sonlanır');
  eq(HCutLength.endKindOf(x.s, x.breakout.endB), 'free', 'dallanma sonlandırma değildir');
  eq(HCutLength.endKindOf(x.s, x.comp.endB), 'component');
  eq(HCutLength.endKindOf(x.s, x.ring.endA), 'connector');
});

t('serbest uç payı 0 — kesim boyu hesaplanabilir', () => {
  const x = endKindState();
  const r = HCutLength.forWire(x.s, x.loose, null);
  eq(r.ends[1].mm, 0);
  eq(r.cutMm, 200 + 36);
});

t('halka uç payı GİRİLMEMİŞSE kesim boyu üretilmez', () => {
  const x = endKindState();
  const r = HCutLength.forWire(x.s, x.ring, null);
  eq(r.ends[1].mm, null);
  eq(r.cutMm, null);
  ok(r.missing.join(' ').includes('E1 için terminal uç payı'), 'gerekçe: ' + r.missing.join(' '));
});

t('halka uç payı girilince hesaplanır', () => {
  const x = endKindState();
  x.s.cutParams.terminalMm = 12;
  const r = HCutLength.forWire(x.s, x.ring, null);
  eq(r.ends[1].mm, 12);
  eq(r.cutMm, 200 + 36 + 12);
});

t('sentetik eski .mah: pindeki 8 mm soyma boyu kesimde, çizelgede ve denetçide aynı', () => {
  const s = HSchema.createEmpty();
  const conn = HSchema.addConnector(s, { refDes: 'QA-J1', pinCount: 1 });
  const pin = HSchema.signalPins(conn)[0];
  const term = HSchema.addTerminal(s, { type: 'ring', stripLengthMm: 3 });
  Object.assign(conn, { breakoutMm: 0, stripLengthMm: 2 });
  pin.contactStripLengthMm = 8;
  const wire = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: conn.id, pinId: pin.id },
    endB: { kind: 'terminal', refId: term.id }, lengthMm: 100
  });
  const old = { ...s, appVersion: '2.31.1' };
  const opened = sandbox.HProjectFile.prepare(sandbox.HProjectFile.parse(JSON.stringify(old)), HMigrate.migrate);
  const openedWire = opened.wires.find(item => item.id === wire.id);
  eq(HCutLength.forWire(opened, openedWire).cutMm, 111);
  eq(HCutLength.wireStripInfo(opened, openedWire, 'endA').inheritedMm, 8);
  eq(sandbox.HCrimp.buildRows(opened).find(row => row.refDes === conn.refDes).strip, '8 mm');
  openedWire.stripLengthAMm = 0;
  eq(HCutLength.forWire(opened, openedWire).cutMm, 103);
  eq(sandbox.HCrimp.buildRows(opened).find(row => row.refDes === conn.refDes).strip, '0 mm');
  delete openedWire.stripLengthAMm;
  delete HSchema.signalPins(opened.connectors[0])[0].contactStripLengthMm;
  delete opened.terminals[0].stripLengthMm;
  opened.cutParams = { terminalMm: 7 };
  eq(HCutLength.forWire(opened, openedWire).cutMm, 109);
  eq(sandbox.HCrimp.buildRows(opened).find(row => row.kind === 'terminal').strip, '7 mm');
});

t('terminalin KENDİ soyma boyu genel payı ezer', () => {
  const x = endKindState();
  x.s.cutParams.terminalMm = 12;
  x.ringTerm.stripLengthMm = 9;
  const r = HCutLength.forWire(x.s, x.ring, null);
  eq(r.ends[1].mm, 9);
  ok(r.ends[1].source.indexOf('Terminal kaydı') >= 0, 'kaynak: ' + r.ends[1].source);
});

t('ek noktası ve eleman payları ayrı parametrelerden gelir', () => {
  const x = endKindState();
  x.s.cutParams.spliceMm = 15;
  x.s.cutParams.componentMm = 20;
  eq(HCutLength.forWire(x.s, x.splice, null).cutMm, 200 + 36 + 15);
  eq(HCutLength.forWire(x.s, x.comp, null).cutMm, 200 + 36 + 20);
});

t('topraklama noktası terminal payını kullanır', () => {
  const x = endKindState();
  x.s.cutParams.terminalMm = 12;
  eq(HCutLength.forWire(x.s, x.ground, null).ends[1].mm, 12);
});

t('her uç türünün payı için KAYNAK metni tanımlı', () => {
  HCutLength.END_KINDS.forEach((k) => {
    ok(k.source && k.source.length > 10, k.id + ' kaynak metni eksik');
    ok(k.tr && k.tr.length > 2, k.id + ' Türkçe adı eksik');
  });
});

t('varsayılanı olmayan paylar gerçekten boş (uydurma veri yok)', () => {
  eq(HCutLength.DEFAULTS.serviceLoopMm, null);
  eq(HCutLength.DEFAULTS.terminalMm, null);
  eq(HCutLength.DEFAULTS.spliceMm, null);
  eq(HCutLength.DEFAULTS.componentMm, null);
  eq(HCutLength.DEFAULTS.freeEndMm, 0, 'serbest uçta pay yoktur, bu 0 gerekçelidir');
});

t('parametre tanımlarının hepsinde gerekçe metni var', () => {
  eq(HCutLength.PARAM_DEFS.length, 5);
  HCutLength.PARAM_DEFS.forEach((d) => {
    ok(d.hint && d.hint.length > 40, d.key + ' gerekçesi yok');
    ok(d.unit, d.key + ' birimi yok');
  });
});

t('normalizeParams bozuk değerleri sınırlar, boşu null bırakır', () => {
  const p = HCutLength.normalizeParams({ serviceLoopMm: '', terminalMm: 'abc', freeEndMm: -5, spliceMm: 99999 });
  eq(p.serviceLoopMm, null);
  eq(p.terminalMm, null, 'sayı olmayan değer boş sayılmalı');
  eq(p.freeEndMm, 0, 'alt sınıra çekilmeli');
  eq(p.spliceMm, 500, 'üst sınıra çekilmeli');
});

console.log('\n=== 5) Bozuk / eksik veride çökmeme ===');

t('uç varlığı yoksa "unknown" döner, çökmez', () => {
  const s = HSchema.createEmpty();
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: 'yok', pinId: 'yok' },
    endB: { kind: 'node', refId: 'yok2', pinId: null },
    lengthMm: 100
  });
  eq(HCutLength.endKindOf(s, w.endA), 'unknown');
  const r = HCutLength.forWire(s, w, null);
  eq(r.cutMm, null);
  eq(r.missing.length, 2);
});

t('uçsuz / bozuk telde yol ve toplam boş döner', () => {
  const s = HSchema.createEmpty();
  const w = HSchema.addWire(s, { endA: null, endB: null, lengthMm: 100 });
  eq(HSchema.wirePathRefs(s, w).length, 0);
  eq(HSchema.wireSegmentPath(s, w).length, 0);
  eq(HSchema.segmentLengthSum(s, w), null);
  const r = HCutLength.forWire(s, w, null);
  eq(r.cutMm, null);
});

t('iki ucu AYNI varlık olan telde parça üretilmez', () => {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[1].id },
    lengthMm: 80
  });
  eq(HSchema.syncSegments(s).created.length, 0);
});

t('route içindeki geçersiz kimlik sessizce atlanır', () => {
  const { s, j1, j2 } = build();
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id },
    lengthMm: 300,
    route: ['hayali-id', null]
  });
  eq(HSchema.wirePathRefs(s, w).length, 2, 'geçersiz ara noktalar düşmeli');
});

t('segments dizisi hiç yokken sorgular çökmez', () => {
  const s = HSchema.createEmpty();
  delete s.segments;
  eq(HSchema.segmentList(s).length, 0);
  ok(Array.isArray(s.segments), 'dizi geri kurulmalı');
});

t('null / tanımsız durumda analyze çökmez', () => {
  const r = HCutLength.analyze({}, null);
  eq(r.rows.length, 0);
  eq(r.summary.totalCutMm, null);
});

t('varlık silinince ona bağlı parça da düşer', () => {
  const { s, bp } = build();
  HSchema.syncSegments(s);
  eq(s.segments.length, 1);
  HSchema.removeEntity(s, 'node', bp.id);
  eq(s.segments.length, 0, 'BP1 silinince parça kalmamalı');
});

console.log('\n=== 6) Toplu analiz ve şema alanları ===');

t('analyze özet sayıları tutarlı', () => {
  const x = endKindState();
  const res = HCutLength.analyze(x.s, null);
  eq(res.summary.wireCount, 6);
  /* konektör + (serbest uç, dallanma) hesaplanır; halka/ek/eleman/toprak payı boş */
  eq(res.summary.computed, 2, 'hesaplananlar:');
  eq(res.summary.missing, 4);
  eq(res.summary.serviceApplied, false);
});

t('bütün paylar girilince tüm satırlar hesaplanır', () => {
  const x = endKindState();
  x.s.cutParams = { serviceLoopMm: 40, terminalMm: 12, spliceMm: 15, componentMm: 20, freeEndMm: 0 };
  const res = HCutLength.analyze(x.s, null);
  eq(res.summary.missing, 0);
  eq(res.summary.computed, 6);
  ok(res.summary.totalCutMm > 0, 'toplam:');
});

t('demo projesi kesim listesinde çökmeden işlenir', () => {
  const s = HDemo.build();
  const res = HCutLength.analyze(s, null);
  eq(res.rows.length, s.wires.length);
  res.rows.forEach((r) => ok(typeof r.label === 'string' && r.label.length > 0, 'etiket boş'));
});

t('Krokodil ve Banana için eksik uç payı gerçek terminal tipleriyle tutarlıdır', () => {
  const s = HSchema.createEmpty();
  const krokodil = HSchema.addTerminal(s, { type: 'alligator', refDes: 'E3' });
  const banana = HSchema.addTerminal(s, { type: 'banana', refDes: 'E4' });
  const wire = HSchema.addWire(s, {
    endA: { kind: 'terminal', refId: krokodil.id },
    endB: { kind: 'terminal', refId: banana.id },
    lengthMm: 250
  });
  const row = HCutLength.forWire(s, wire);
  ok(row.missing.join(' ').includes('E3 için terminal uç payı'));
  ok(row.missing.join(' ').includes('E4 için terminal uç payı'));
  ok(!row.missing.join(' ').includes('Halka / çatal'));
  wire.stripLengthAMm = 5;
  wire.stripLengthBMm = 7;
  eq(HCutLength.forWire(s, wire).cutMm, 262);
});

t('şema: diğer ajanların bekledigi alanlar var ve boş', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 2 });
  const tm = HSchema.addTerminal(s, {});
  const nd = HSchema.addNode(s, {});
  const cp = HSchema.addComponent(s, { type: 'diode' });
  eq(c.massG, null); eq(tm.massG, null); eq(nd.massG, null); eq(cp.massG, null);
  eq(c.testAdapter.adapterId, '');
  eq(typeof c.testAdapter.pointMap, 'object');
  eq(cp.test.forwardV, ''); eq(cp.test.expectedOhm, '');
  eq(cp.test.tolerancePct, ''); eq(cp.test.note, '');
  eq(tm.stripLengthMm, null, 'terminal soyma boyu varsayılanı boş olmalı');
});

t('1000 mm dört damarlı kablo bir gövde kesimi ve dört hazırlık üretir', () => {
  const s=HSchema.createEmpty();
  const body=HSchema.addCable(s,{refDes:'QA-BODY',conductorCount:4,partNumber:'QA-FLAT'});
  body.lengthMm=1000;
  for (const d of body.conductors) {
    const a=HSchema.addTerminal(s,{type:'ring'});
    const b=HSchema.addTerminal(s,{type:'ring'});
    const w=HSchema.addWire(s,{endA:{kind:'terminal',refId:a.id},endB:{kind:'terminal',refId:b.id},
      cableId:body.id,conductorId:d.id,lengthMm:960});
    w.stripLengthAMm=5; w.stripLengthBMm=7;
  }
  const result=HCutLength.analyze(s);
  eq(result.rows.length,4);
  eq(result.standalones.length,0);
  eq(result.summary.jobCount,1);
  eq(result.summary.totalCutMm,1000);
  eq(result.summary.bodyPurchaseMm,1000);
  eq(result.bodies[0].routeMm,960);
  eq(result.bodies[0].preparation.length,4);
  ok(result.bodies[0].preparation.every(w=>w.stripA===5&&w.stripB===7));
  delete body.lengthMm;
  const noFixed=HCutLength.analyze(s);
  eq(noFixed.bodies[0].purchaseMm,960);
  eq(noFixed.bodies[0].cutMm,null);
});

console.log('\n=== 7) CSV çıktısı ===');

/* ui/bom.js'yi ayrı bir bağlamda, HCutLength OLMADAN da sınarız. */
function loadBom(withCut) {
  const sb = {
    console, document: { createElement: () => ({ appendChild() {}, addEventListener() {}, style: {}, classList: { add() {}, toggle() {} } }) },
    Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite,
    Blob: function () {}, URL: { createObjectURL: () => '' }
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  const ld = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sb, { filename: rel });
  ['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/numbering.js',
    'render/symbols.js', 'data/library.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js'].forEach(ld);
  if (withCut) ld('core/cutlength.js');
  ld('ui/bom.js');
  return sb;
}

t('CSV kesim listesi bölümünü içerir', () => {
  const sb = loadBom(true);
  const st = sb.HSchema.createEmpty();
  const j1 = sb.HSchema.addConnector(st, { refDes: 'J1', pinCount: 2 });
  const j2 = sb.HSchema.addConnector(st, { refDes: 'J2', pinCount: 2 });
  sb.HSchema.addWire(st, {
    endA: { kind: 'connector', refId: j1.id, pinId: sb.HSchema.signalPins(j1)[0].id },
    endB: { kind: 'connector', refId: j2.id, pinId: sb.HSchema.signalPins(j2)[0].id },
    lengthMm: 260
  });
  sb.HDerive.syncBom(st);
  const csv = sb.HBom.toCsv(st);
  ok(csv.indexOf('# KESİM LİSTESİ') >= 0, 'kesim listesi başlığı yok');
  ok(csv.indexOf('Kesim Boyu (mm)') >= 0, 'kesim boyu sütunu yok');
  ok(csv.indexOf('"332"') >= 0, 'hesaplanan kesim boyu CSV\'de yok');
  ok(csv.indexOf('girilmedi — uygulanmadı') >= 0, 'boş payın gerekçesi CSV\'de yok');
});

t('HCutLength YOKKEN BOM CSV eskisi gibi çalışır', () => {
  const sb = loadBom(false);
  const st = sb.HSchema.createEmpty();
  sb.HSchema.addConnector(st, { refDes: 'J1', pinCount: 2 });
  sb.HDerive.syncBom(st);
  const csv = sb.HBom.toCsv(st);
  ok(csv.indexOf('# KESİM LİSTESİ') < 0, 'kesim bölümü olmamalı');
  ok(csv.split('\r\n')[0].indexOf('Kalem') >= 0, 'BOM başlığı bozulmuş');
  eq(sb.HBom.cutCsvLines(st).length, 0);
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);
