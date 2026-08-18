/* Montaj çizimi topoloji testleri
 *
 * v2.2.0'da bulunan hata: çizim yıldız topolojisi varsayıyordu; yalnızca ana
 * konektöre DOĞRUDAN bağlı kablolar dallanıyor, ikinci ve daha derin seviyedeki
 * bağlantılar (BP1→D1, D1→J3, SP1→J3, GND1→E1 …) çizime hiç girmiyordu.
 * Bu paket, her bağlantının ve her varlığın çizimde yer aldığını doğrular.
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

['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/numbering.js',
  'render/symbols.js', 'render/face.js', 'data/library.js', 'core/migrate.js', 'core/derive.js',
  'core/demo.js', 'render/assembly.js'].forEach(load);

const { HSchema, HAssembly, HDemo } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* Çizimdeki parça bilgi etiketlerini ("450 mm · 2 damar") çıkarır */
function segLabels(svg) {
  return (svg.match(/>(\d+) mm · (\d+) damar</g) || []).map((x) => x.slice(1, -1));
}
/* Balon etiketlerindeki referansları çıkarır */
function drawnRefs(res) {
  return res.labels.map((l) => l.text.split(' ')[0]);
}

console.log('\n=== Bağlantı grafiği ===');
const demo = HDemo.build();
const graph = HAssembly.buildGraph(demo);

t('aynı iki varlık arasındaki kablolar tek parçada toplanır', () => {
  /* J1–J2 arasında 2 kablo var (koaks + bükümlü çift) -> tek parça */
  const ids = Object.keys(graph.edges);
  eq(ids.length, 10, 'demet parçası sayısı');
  const j1j2 = Object.values(graph.edges).find((e) => {
    const a = e.a + '|' + e.b;
    return /conn/.test(a) && e.wires.length === 2;
  });
  ok(j1j2, 'J1–J2 iki damarlı parça bulunamadı');
});
t('grafikte tüm varlıklar var', () => eq(graph.nodes.length, 8));
t('kablosuz varlık grafiğe girmez', () => {
  const s = HDemo.build();
  HSchema.addConnector(s, { refDes: 'JX', pinCount: 2 });
  eq(HAssembly.buildGraph(s).nodes.length, 8, 'bağlantısız konektör grafiğe girdi');
});

console.log('\n=== Çizim kapsamı (asıl hata) ===');
const res = HAssembly.build(demo);

t('her demet parçası çizimde bir hat olarak yer alır', () => {
  const drawn = segLabels(res.svg);
  eq(drawn.length, Object.keys(graph.edges).length,
    'çizilen parça sayısı grafikteki parça sayısıyla eşleşmiyor');
});
t('her parçanın uzunluğu ve damar sayısı çizimde doğru', () => {
  const drawn = segLabels(res.svg).slice().sort();
  const expected = Object.values(graph.edges)
    .map((e) => (e.lengthMm || 0) + ' mm · ' + e.wires.length + ' damar').sort();
  eq(JSON.stringify(drawn), JSON.stringify(expected), 'parça bilgileri eşleşmiyor');
});
t('BP1 → D1 bağlantısı çizimde (bildirilen hata)', () => {
  const e = Object.values(graph.edges).find((x) => /node/.test(x.a + x.b) && /comp/.test(x.a + x.b));
  ok(e, 'BP1–D1 parçası grafikte yok');
  ok(segLabels(res.svg).indexOf(e.lengthMm + ' mm · ' + e.wires.length + ' damar') >= 0,
    'BP1–D1 çizimde yok');
});
t('D1 ve J3 çizimde görünür (bildirilen hata)', () => {
  const refs = drawnRefs(res);
  ok(refs.indexOf('D1') >= 0, 'D1 çizimde yok');
  ok(refs.indexOf('J3') >= 0, 'J3 çizimde yok');
});
t('grafikteki her varlık çizimde balonlanır', () => {
  const refs = drawnRefs(res);
  ['J1', 'J2', 'J3', 'BP1', 'SP1', 'GND1', 'E1', 'D1'].forEach((r) => {
    ok(refs.indexOf(r) >= 0, r + ' çizimde yok');
  });
  eq(res.labels.length, 8, 'etiket sayısı varlık sayısıyla eşleşmiyor');
});
t('çizimde NaN / undefined yok', () => {
  ok(!/NaN|undefined/.test(res.svg), 'çizimde NaN veya undefined var');
});

console.log('\n=== Çevrimli topoloji ===');
t('çevrim kenarları da çizilir, atlanmaz', () => {
  /* Demo grafiği 8 düğüm / 10 kenar -> kapsayan ağaç 7 kenar, 3 çevrim */
  const nodes = graph.nodes.length, edges = Object.keys(graph.edges).length;
  eq(edges - (nodes - 1), 3, 'beklenen çevrim sayısı');
  eq(segLabels(res.svg).length, edges, 'çevrim kenarları çizilmemiş');
});
t('çevrim bilgi notu üretilir', () => {
  ok(res.warnings.some((w) => /ana dal yapısının dışında/.test(w)), 'bilgi notu yok');
});

console.log('\n=== Kopuk demetler ===');
t('birbirine bağlı olmayan demetler ayrı çizilir', () => {
  const s = HDemo.build();
  const a = HSchema.addConnector(s, { refDes: 'JA', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'JB', pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id },
    lengthMm: 500
  });
  const r2 = HAssembly.build(s);
  const refs = r2.labels.map((l) => l.text.split(' ')[0]);
  ok(refs.indexOf('JA') >= 0 && refs.indexOf('JB') >= 0, 'ikinci demet çizilmemiş');
  ok(r2.warnings.some((w) => /ayrı demet/.test(w)), 'ayrı demet uyarısı yok');
  ok(/AYRI DEMET 2/.test(r2.svg), 'ayrı demet başlığı yok');
  ok(segLabels(r2.svg).indexOf('500 mm · 1 damar') >= 0, 'ikinci demetin hattı çizilmemiş');
});

console.log('\n=== Sınır durumları ===');
t('boş proje çökmez', () => {
  const r = HAssembly.build(HSchema.createEmpty());
  ok(r.svg.indexOf('<svg') === 0);
  eq(r.labels.length, 0);
});
t('tek kablolu proje', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 1 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id },
    lengthMm: 300
  });
  const r = HAssembly.build(s);
  eq(r.labels.length, 2);
  eq(segLabels(r.svg).length, 1);
});
t('uzun zincir (5 seviye) tamamen çizilir', () => {
  const s = HSchema.createEmpty();
  const items = [];
  for (let i = 0; i < 6; i++) items.push(HSchema.addConnector(s, { refDes: 'K' + i, pinCount: 2 }));
  for (let i = 0; i < 5; i++) {
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: items[i].id, pinId: HSchema.signalPins(items[i])[1].id },
      endB: { kind: 'connector', refId: items[i + 1].id, pinId: HSchema.signalPins(items[i + 1])[0].id },
      lengthMm: 100 * (i + 1)
    });
  }
  const r = HAssembly.build(s);
  eq(r.labels.length, 6, 'zincirdeki tüm konektörler çizilmeli');
  eq(segLabels(r.svg).length, 5, 'zincirdeki tüm parçalar çizilmeli');
});
t('yıldız topoloji (10 dal) çizilir', () => {
  const s = HSchema.createEmpty();
  const hub = HSchema.addConnector(s, { refDes: 'HUB', pinCount: 10 });
  for (let i = 0; i < 10; i++) {
    const t2 = HSchema.addTerminal(s, { refDes: 'E' + i, type: 'ring' });
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: hub.id, pinId: HSchema.signalPins(hub)[i].id },
      endB: { kind: 'terminal', refId: t2.id },
      lengthMm: 100 + i * 20
    });
  }
  const r = HAssembly.build(s);
  eq(r.labels.length, 11);
  eq(segLabels(r.svg).length, 10);
  ok(!/NaN/.test(r.svg));
});
t('aynı varlık içinde köprü kablo çizimi bozmaz', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 3 });
  const p = HSchema.signalPins(c);
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.id, pinId: p[0].id },
    endB: { kind: 'connector', refId: c.id, pinId: p[1].id },
    lengthMm: 50
  });
  const t2 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.id, pinId: p[2].id },
    endB: { kind: 'terminal', refId: t2.id }, lengthMm: 120
  });
  const r = HAssembly.build(s);
  ok(r.svg.indexOf('<svg') === 0);
  eq(segLabels(r.svg).length, 1, 'köprü kablo ayrı parça olmamalı');
});
t('taşınmış v1 projesi çizilebilir', () => {
  const v1 = {
    connectors: [
      { id: 'c1', refDes: 'J1', gender: 'Erkek (Pin)', symbol: 'dsub', x: 0, y: 0, pinCount: 2, pins: [{ id: 'p1', num: 1 }, { id: 'p2', num: 2 }] },
      { id: 'c2', refDes: 'J2', gender: 'Disi (Socket)', symbol: 'dsub', x: 500, y: 0, pinCount: 2, pins: [{ id: 'p3', num: 1 }, { id: 'p4', num: 2 }] }
    ],
    looseEnds: [{ id: 'l1', refDes: 'FE1', terminationType: 'Ring Terminal', x: 200, y: 300 }],
    wires: [
      { id: 'w1', endA: { kind: 'connector', refId: 'c1', pinId: 'p1' }, endB: { kind: 'connector', refId: 'c2', pinId: 'p3' }, lengthMm: 400 },
      { id: 'w2', endA: { kind: 'connector', refId: 'c1', pinId: 'p2' }, endB: { kind: 'looseEnd', refId: 'l1' }, lengthMm: 150 }
    ]
  };
  const m = sandbox.HMigrate.migrate(v1);
  const r = HAssembly.build(m);
  eq(r.labels.length, 3);
  eq(segLabels(r.svg).length, 2);
});

console.log('\n=== Yerleşim sağlığı ===');
t('dallar çakışmayan şeritlere yerleşir', () => {
  const s = HSchema.createEmpty();
  const hub = HSchema.addConnector(s, { refDes: 'HUB', pinCount: 6 });
  for (let i = 0; i < 6; i++) {
    const t2 = HSchema.addTerminal(s, { refDes: 'E' + i, type: 'ring' });
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: hub.id, pinId: HSchema.signalPins(hub)[i].id },
      endB: { kind: 'terminal', refId: t2.id }, lengthMm: 200
    });
  }
  const g = HAssembly.buildGraph(s);
  const visited = {};
  const root = HAssembly.pickRoot(s, g, g.nodes);
  const tree = HAssembly.buildTree(g, root, visited);
  const lay = HAssembly.layoutTree(tree, 0);
  const ys = Object.keys(lay.y).filter((k) => k !== root).map((k) => lay.y[k]);
  eq(new Set(ys).size, ys.length, 'iki dal aynı y konumunda');
});
t('kök en çok bağlantılı konektör seçilir', () => {
  const g = HAssembly.buildGraph(demo);
  const root = HAssembly.pickRoot(demo, g, g.nodes);
  const e = HSchema.findEntity(demo, root.split(':')[0], root.slice(root.indexOf(':') + 1));
  eq(e.refDes, 'J1');
});
t('konektör yoksa da kök seçilebilir', () => {
  const s = HSchema.createEmpty();
  const n1 = HSchema.addNode(s, { refDes: 'SP1', type: 'splice' });
  const t1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  HSchema.addWire(s, { endA: { kind: 'node', refId: n1.id }, endB: { kind: 'terminal', refId: t1.id }, lengthMm: 100 });
  const r = HAssembly.build(s);
  ok(r.svg.indexOf('<svg') === 0);
  eq(r.labels.length, 2);
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
