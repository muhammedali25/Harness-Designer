/* "Proje tek parça olmalı" kuralı testleri
 *
 * Blok şemadaki tüm kablajlar birbirine bağlı olmak zorundadır. İki ayrı,
 * birbirine bağlanmamış kablaj varsa kullanıcı bunu net biçimde görmelidir.
 *
 *   core/drc.js  — harness-split kuralı (severity 'error') + HDrc.harnessGroups
 *   ui/drc.js    — HDrcUi.splitSummary(state) (DOM'dan bağımsız saf mantık)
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

/* ui/drc.js bir arayüz modülüdür ama yalnızca çizim fonksiyonları DOM'a
 * dokunur; splitSummary saf mantıktır, sandbox'ta document olmadan yüklenir. */
['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js', 'core/drc.js',
  'ui/drc.js'].forEach(load);

const { HSchema, HDrc, HDrcUi, HDemo } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ---- kurulum yardımcıları ---- */

function findings(state) { return HDrc.checkRule(state, 'harness-split'); }
function has(state, ruleId) {
  return HDrc.check(state).findings.some((f) => f.ruleId === ruleId);
}
function conn(s, refDes, pinCount) {
  return HSchema.addConnector(s, { refDes: refDes, pinCount: pinCount || 4 });
}
function wire(s, a, ai, b, bi) {
  return HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[ai].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[bi].id },
    lengthMm: 250
  });
}

/* J1–J2–J3 zinciri: tek parça proje */
function onePiece() {
  const s = HSchema.createEmpty();
  const j1 = conn(s, 'J1'), j2 = conn(s, 'J2'), j3 = conn(s, 'J3');
  wire(s, j1, 0, j2, 0);
  wire(s, j2, 1, j3, 0);
  return { s, j1, j2, j3 };
}

/* J1–J2 (ana demet, 2 kablo) + P1–P2 (kopuk hazır kablaj takımı) */
function twoPieces() {
  const s = HSchema.createEmpty();
  const j1 = conn(s, 'J1'), j2 = conn(s, 'J2'), p1 = conn(s, 'P1'), p2 = conn(s, 'P2');
  wire(s, j1, 0, j2, 0);
  wire(s, j1, 1, j2, 1);
  wire(s, p1, 0, p2, 0);
  return { s, j1, j2, p1, p2 };
}

console.log('\n=== Kural tanımı ===');
t('harness-split kuralı profil belirtilmediyse uyarı seviyesinde', () => {
  const r = HDrc.ruleById('harness-split');
  ok(r, 'kural bulunamadı');
  eq(r.severity, 'warning');
  eq(r.category, 'topology');
  ok(/tek parça/i.test(r.tr), 'kural metni tek parça kuralını anlatmıyor: ' + r.tr);
});

console.log('\n=== harness-split — tetiklenme ===');
t('tek parça projede kural tetiklenmez', () => {
  eq(findings(onePiece().s).length, 0);
});
t('boş projede kural tetiklenmez', () => {
  const s = HSchema.createEmpty();
  eq(findings(s).length, 0);
  eq(HDrc.harnessGroups(s).length, 0, 'boş projede grup olmamalı');
});
t('tek konektörlü, kablosuz projede kural tetiklenmez', () => {
  const s = HSchema.createEmpty();
  conn(s, 'J1');
  eq(findings(s).length, 0);
});
t('ikiye ayrılmış projede kapsam verilmemişse uyarı üretir', () => {
  const f = findings(twoPieces().s);
  ok(f.length >= 1, 'kopuk demet yakalanmadı');
  f.forEach(x => eq(x.severity, 'warning'));
});
t('tek demet olarak işaretlenen iki parçalı proje hata üretir', () => {
  const {s} = twoPieces();
  s.electricalSettings = { harnessScope:'single' };
  const errs = HDrc.check(s).findings.filter(x => x.severity === 'error');
  ok(errs.some((x) => x.ruleId === 'harness-split'), 'hata listesinde harness-split yok');
});

t('ayrı montaj kimlikleri çoklu demet profilinde aynı demet sayılmaz', () => {
  const { s, j1, j2, p1, p2 } = twoPieces();
  s.electricalSettings = { harnessScope:'multiple' };
  j1.assemblyId = j2.assemblyId = 'A';
  p1.assemblyId = p2.assemblyId = 'B';
  eq(findings(s).length,0);
  eq(HDrcUi.splitSummary(s).intentional,true);
  delete p2.assemblyId;
  eq(HDrcUi.splitSummary(s).intentional,false);
  p2.assemblyId = 'B';
  p1.assemblyId = p2.assemblyId = 'A';
  eq(findings(s)[0].severity,'error');
});

console.log('\n=== harness-split — bulgu içeriği ===');
t('bulgu metni her iki grubun Ref Des\'lerini içerir', () => {
  const f = findings(twoPieces().s);
  eq(f.length, 1, 'kopuk grup başına bir bulgu bekleniyor');
  const m = f[0].message;
  ['J1', 'J2', 'P1', 'P2'].forEach((rd) => ok(m.indexOf(rd) >= 0, rd + ' mesajda yok: ' + m));
  ok(/2 ayrı fiziksel kablo takımı/.test(m), 'parça sayısı mesajda yok: ' + m);
});
t('bulgu kopuk gruptaki varlığa işaret eder', () => {
  const { s, p1, p2 } = twoPieces();
  const f = findings(s)[0];
  ok(f.entity && f.entity.kind === 'connector', 'entity eksik');
  ok(f.entity.refId === p1.id || f.entity.refId === p2.id,
    'bulgu ana demete işaret ediyor, kopuk gruba değil');
  ok(f.refDes === 'P1' || f.refDes === 'P2', 'refDes yanlış: ' + f.refDes);
});
t('bulgu ipucu hem çözümü hem hazır kablaj notunu içerir', () => {
  const f = findings(twoPieces().s)[0];
  ok(/ana demete bağlayın/.test(f.hint), 'çözüm önerisi yok: ' + f.hint);
  ok(/ayrı bir proje/.test(f.hint), 'ayrı proje seçeneği yok: ' + f.hint);
  ok(/hazır kablaj/.test(f.hint), 'hazır kablaj notu yok: ' + f.hint);
  ok(/engellemez/.test(f.hint), 'engelleyici olmadığı belirtilmemiş: ' + f.hint);
});
t('uzun grup listesi kısaltılır', () => {
  const s = HSchema.createEmpty();
  const main = [];
  for (let i = 1; i <= 9; i++) main.push(conn(s, 'J' + i));
  for (let i = 1; i < main.length; i++) wire(s, main[i - 1], 0, main[i], 1);
  const p1 = conn(s, 'P1'), p2 = conn(s, 'P2');
  wire(s, p1, 0, p2, 0);
  const m = findings(s)[0].message;
  ok(m.indexOf('(+3)') >= 0, '9 varlıklı grup kısaltılmadı: ' + m);
});

console.log('\n=== harness-split — grup sayısı ===');
t('üç parçalı projede grup sayısı doğru', () => {
  const s = HSchema.createEmpty();
  const a1 = conn(s, 'J1'), a2 = conn(s, 'J2'), a3 = conn(s, 'J3');
  wire(s, a1, 0, a2, 0);
  wire(s, a2, 1, a3, 0);
  const b1 = conn(s, 'P1'), b2 = conn(s, 'P2');
  wire(s, b1, 0, b2, 0);
  const c1 = conn(s, 'X1'), c2 = conn(s, 'X2');
  wire(s, c1, 0, c2, 0);

  const groups = HDrc.harnessGroups(s);
  eq(groups.length, 3, 'grup sayısı');
  eq(groups[0].size, 3, 'en büyük grup başta olmalı');
  eq(groups[0].main, true, 'ilk grup ana demet olarak işaretlenmeli');
  eq(groups[1].main, false);
  eq(findings(s).length, 2, 'ana demet dışındaki her grup için bir bulgu');
  findings(s).forEach((f) => ok(/3 ayrı fiziksel kablo takımı/.test(f.message), 'mesaj: ' + f.message));
});
t('harnessGroups grup içeriğini Ref Des sıralı verir', () => {
  const groups = HDrc.harnessGroups(twoPieces().s);
  eq(groups.length, 2);
  eq(groups[0].refDesList.join(','), 'J1,J2');
  eq(groups[1].refDesList.join(','), 'P1,P2');
  eq(groups[0].label, '2 varlık (J1, J2)');
  groups.forEach((g) => {
    eq(g.entities.length, g.size, 'size ile entities uyumsuz');
    g.entities.forEach((e) => ok(e.kind && e.refId && e.refDes, 'entity alanı eksik'));
  });
});

console.log('\n=== entity-unconnected ile ayrım ===');
t('tek başına duran varlık entity-unconnected ile raporlanır, harness-split ile değil', () => {
  const { s } = onePiece();
  conn(s, 'J9');                                  // hiçbir kabloya bağlı değil
  ok(has(s, 'entity-unconnected'), 'bağlantısız varlık raporlanmadı');
  eq(findings(s).length, 0, 'bağlantısız tekil varlık harness-split tetiklememeli');
  eq(HDrc.harnessGroups(s).length, 1, 'gruplama bağlantısız varlığı saymamalı');
});
t('birden fazla bağlantısız varlık da harness-split tetiklemez', () => {
  const s = HSchema.createEmpty();
  conn(s, 'J1'); conn(s, 'J2'); conn(s, 'J3');
  eq(findings(s).length, 0);
  ok(has(s, 'entity-unconnected'));
});
t('örnek proje tek parçadır', () => {
  const demo = HDemo.build();
  eq(findings(demo).length, 0, 'örnek projede kopuk demet çıktı');
  eq(HDrc.harnessGroups(demo).length, 1);
});

console.log('\n=== HDrcUi.splitSummary ===');
t('tek parça projede split=false', () => {
  const sum = HDrcUi.splitSummary(onePiece().s);
  eq(sum.split, false);
  eq(sum.groupCount, 1);
  eq(sum.title, 'Proje tek parça');
  ok(sum.text.length > 0, 'metin boş');
});
t('boş projede split=false', () => {
  const sum = HDrcUi.splitSummary(HSchema.createEmpty());
  eq(sum.split, false);
  eq(sum.groupCount, 0);
});
t('ikiye ayrılmış projede özet doğru', () => {
  const sum = HDrcUi.splitSummary(twoPieces().s);
  eq(sum.split, true);
  eq(sum.groupCount, 2);
  eq(sum.groups.length, 2);
  eq(sum.title, 'Proje 2 ayrı kablaja bölünmüş');
  eq(sum.detail.length, 2);
  ok(/^Ana demet: /.test(sum.detail[0]), 'ilk satır ana demet değil: ' + sum.detail[0]);
  ok(/^Kopuk grup 1: /.test(sum.detail[1]), 'ikinci satır kopuk grup değil: ' + sum.detail[1]);
  ['J1', 'J2', 'P1', 'P2'].forEach((rd) => ok(sum.text.indexOf(rd) >= 0, rd + ' özet metninde yok'));
  ok(/2 ayrı fiziksel grup/.test(sum.text));
  ok(/montaj kapsamını/.test(sum.advice));
  eq(sum.intentional,false);
});
t('üç parçalı projede özet grup sayısını doğru verir', () => {
  const s = HSchema.createEmpty();
  const pairs = [['J1', 'J2'], ['P1', 'P2'], ['X1', 'X2']];
  pairs.forEach((p) => { const a = conn(s, p[0]), b = conn(s, p[1]); wire(s, a, 0, b, 0); });
  const sum = HDrcUi.splitSummary(s);
  eq(sum.split, true);
  eq(sum.groupCount, 3);
  eq(sum.detail.length, 3);
  eq(sum.groups.filter((g) => g.main).length, 1, 'tek bir ana demet olmalı');
});
t('splitSummary bozuk durumda çökmez', () => {
  const sum = HDrcUi.splitSummary(null);
  eq(sum.split, false);
  eq(sum.groupCount, 0);
});
t('splitSummary durumu değiştirmez', () => {
  const { s } = twoPieces();
  const before = JSON.stringify(s);
  HDrcUi.splitSummary(s);
  eq(JSON.stringify(s), before, 'durum değişti');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);
