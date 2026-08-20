/* Montaj çizimi topoloji testleri
 *
 * v2.2.0 hatası: çizim yıldız topolojisi varsayıyordu; yalnızca ana konektöre
 * DOĞRUDAN bağlı kablolar dallanıyor, daha derin bağlantılar (BP1→D1, D1→J3,
 * SP1→J3, GND1→E1 …) çizime hiç girmiyordu.
 *
 * v2.4.0 modeli: demet FİZİKSEL olarak bir ağaçtır; kablolar bu ağaç üzerinde
 * yol alır ve geçtikleri her parçanın damar sayısını artırır. Bu paket hem
 * kapsamı (hiçbir varlık/kablo düşmüyor) hem de damar yükü hesabını doğrular.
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

const { HSchema, HAssembly, HDemo, HMigrate } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function deq(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' beklenen=' + y + ' gelen=' + x); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* Çizimdeki parça bilgi etiketleri ("450 mm · 3 damar …") */
function segLabels(svg) {
  return (svg.match(/>(\d+) mm · (\d+) damar/g) || []).map((x) => x.slice(1));
}
function drawnRefs(res) {
  return res.labels.map((l) => l.text.split(' ')[0]);
}

/* --- Eşleşme yüzü denetimi ---------------------------------------------
 * Çizilen her konektör / terminal sembolü, arka (kablo) tarafını ve eşleşme
 * yüzünü data-rear / data-face ile bildirir. Fiziksel kural: demet YALNIZCA
 * arka taraftan bağlanır; eşleşme yüzü (pin yüzü) serbest kalır. */
function symbolsOf(svg) {
  return (svg.match(/<g class="as-sym"[^>]*>/g) || []).map((tag) => ({
    ref: /data-ref="([^"]*)"/.exec(tag)[1],
    rear: parseFloat(/data-rear="([^"]*)"/.exec(tag)[1]),
    face: parseFloat(/data-face="([^"]*)"/.exec(tag)[1]),
    y: parseFloat(/data-y="([^"]*)"/.exec(tag)[1])
  }));
}
/* Çizilmiş demet parçalarının (düz ve eğri) uç noktaları */
function bundleEnds(svg) {
  const out = [];
  const re = /<path d="([^"]+)" class="(as-wire|as-bundle-edge)"/g;
  let m;
  while ((m = re.exec(svg))) {
    const n = m[1].match(/-?\d+(\.\d+)?/g).map(Number);
    out.push({ x: n[0], y: n[1] });
    out.push({ x: n[n.length - 2], y: n[n.length - 1] });
  }
  return out;
}
/* Bir sembolün hizasındaki demet uçları (aynı y kuşağında olanlar) */
function endsAt(svg, sym) {
  return bundleEnds(svg).filter((p) => Math.abs(p.y - sym.y) <= 2);
}
/* Eşleşme yüzü tarafından bağlanan demet uçları — hepsi kural ihlalidir. */
function faceViolations(svg) {
  const ends = bundleEnds(svg), bad = [];
  symbolsOf(svg).forEach((s) => {
    const faceRight = s.face > s.rear;
    ends.forEach((p) => {
      if (Math.abs(p.y - s.y) > 2) return;
      if (faceRight ? p.x > s.rear + 0.6 : p.x < s.rear - 0.6) {
        bad.push(s.ref + ' eşleşme yüzünde demet ucu x=' + p.x + ' (arka=' + s.rear + ')');
      }
    });
  });
  return bad;
}
const symOf = (svg, ref) => symbolsOf(svg).find((s) => s.ref === ref);

/* HUB → J2 → {J3, J4}: J2 ağaçta ARA düğümdür (bildirilen hatanın kaynağı). */
function midConnectorProject() {
  const s = HSchema.createEmpty();
  const hub = HSchema.addConnector(s, { refDes: 'HUB', pinCount: 8 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 6, symbol: 'dsub' });
  const j3 = HSchema.addConnector(s, { refDes: 'J3', pinCount: 3 });
  const j4 = HSchema.addConnector(s, { refDes: 'J4', pinCount: 3 });
  const hp = HSchema.signalPins(hub), jp = HSchema.signalPins(j2);
  [0, 1, 2].forEach((i) => HSchema.addWire(s, {
    endA: { kind: 'connector', refId: hub.id, pinId: hp[i].id },
    endB: { kind: 'connector', refId: j2.id, pinId: jp[i].id }, lengthMm: 400
  }));
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j2.id, pinId: jp[3].id },
    endB: { kind: 'connector', refId: j3.id, pinId: HSchema.signalPins(j3)[0].id }, lengthMm: 250
  });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j2.id, pinId: jp[4].id },
    endB: { kind: 'connector', refId: j4.id, pinId: HSchema.signalPins(j4)[0].id }, lengthMm: 300
  });
  [5, 6, 7].forEach((i, k) => {
    const t = HSchema.addTerminal(s, { refDes: 'E' + k, type: 'ring' });
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: hub.id, pinId: hp[i].id },
      endB: { kind: 'terminal', refId: t.id }, lengthMm: 120
    });
  });
  return s;
}
/* Fiziksel demet ağacı */
function treeOf(state) {
  const g = HAssembly.buildGraph(state);
  const visited = {};
  const root = HAssembly.pickRoot(state, g, g.nodes);
  return { g, tree: HAssembly.buildTree(g, root, visited) };
}
function segCountOf(tree) {
  return Object.keys(tree.children).reduce((a, k) => a + tree.children[k].length, 0);
}

console.log('\n=== Bağlantı grafiği ===');
const demo = HDemo.build();
const graph = HAssembly.buildGraph(demo);

t('aynı iki varlık arasındaki kablolar tek parçada toplanır', () => {
  eq(Object.keys(graph.edges).length, 10, 'grafik kenar sayısı');
  const j1j2 = Object.values(graph.edges).find((e) => e.wires.length === 2);
  ok(j1j2, 'J1–J2 iki damarlı parça bulunamadı');
});
t('grafikte tüm varlıklar var', () => eq(graph.nodes.length, 8));
t('kablosuz varlık grafiğe girmez', () => {
  const s = HDemo.build();
  HSchema.addConnector(s, { refDes: 'JX', pinCount: 2 });
  eq(HAssembly.buildGraph(s).nodes.length, 8, 'bağlantısız konektör grafiğe girdi');
});

console.log('\n=== Çizim kapsamı (bildirilen hata) ===');
const res = HAssembly.build(demo);

/* GÜNCELLENDİ (model düzeltmesi): bu test eskiden "çizilen parça sayısı =
 * KAPSAYAN AĞAÇ parçası sayısı" diyordu; yani çevrim kapatan kenarların
 * çizilmemesini DOĞRU kabul ediyordu. Demet fiziksel olarak bir graftır:
 * örnek projede 10 kenar var, ağaç yalnız 7'sini içeriyordu ve D1—J3 (150 mm),
 * J2—BP1 (210 mm), SP1—GND1 (280 mm) parçaları çizime hiç girmiyordu.
 * Doğru ölçüt: çizilen parça sayısı = GRAFİN kenar sayısı. */
t('çizilen parça sayısı grafın kenar sayısına eşittir (çizilmeyen kenar yok)', () => {
  const { g, tree } = treeOf(demo);
  eq(segCountOf(tree), g.nodes.length - 1, 'ağaç parça sayısı düğüm-1 olmalı');
  eq(segLabels(res.svg).length, Object.keys(g.edges).length,
    'çizilen parça sayısı graf kenarlarıyla eşleşmiyor');
  ok(Object.keys(g.edges).length > segCountOf(tree),
    'örnek proje çevrimli olmalıydı — test anlamsız olurdu');
});
t('her varlık çizimde balonlanır', () => {
  const refs = drawnRefs(res);
  ['J1', 'J2', 'J3', 'BP1', 'SP1', 'GND1', 'E1', 'D1'].forEach((r) => {
    ok(refs.indexOf(r) >= 0, r + ' çizimde yok');
  });
  eq(res.labels.length, 8, 'etiket sayısı varlık sayısıyla eşleşmiyor');
});
t('D1 ve J3 çizimde görünür', () => {
  const refs = drawnRefs(res);
  ok(refs.indexOf('D1') >= 0, 'D1 çizimde yok');
  ok(refs.indexOf('J3') >= 0, 'J3 çizimde yok');
});
t('diyoda giden parça çizimde ve damar taşıyor', () => {
  const { g, tree } = treeOf(demo);
  const load = HAssembly.loadSegments(demo, g, tree);
  const compKey = Object.keys(load).find((k) => k.indexOf('component') === 0);
  ok(compKey, 'diyota giden parça yok');
  ok(load[compKey].count >= 1, 'diyot parçasında damar yok');
});
t('çizimde NaN / undefined yok', () => {
  ok(!/NaN|undefined/.test(res.svg), 'çizimde NaN veya undefined var');
});

console.log('\n=== Damar yükü (demet kalınlığı) ===');
t('hiçbir kablo düşmez — her kablo en az bir parçadan geçer', () => {
  const { g, tree } = treeOf(demo);
  const load = HAssembly.loadSegments(demo, g, tree);
  const seen = new Set();
  Object.keys(load).forEach((k) => load[k].wires.forEach((w) => seen.add(w.id)));
  eq(seen.size, demo.wires.length, 'bazı kablolar hiçbir parçaya yüklenmemiş');
});
t('damar sayıları parçadan parçaya değişir', () => {
  const { g, tree } = treeOf(demo);
  const load = HAssembly.loadSegments(demo, g, tree);
  const counts = Object.keys(load).map((k) => load[k].count);
  ok(Math.max.apply(null, counts) > Math.min.apply(null, counts), 'tüm parçalar aynı damar sayısında');
});
t('en yüklü parça kökten çıkar (ana demet)', () => {
  const { g, tree } = treeOf(demo);
  const load = HAssembly.loadSegments(demo, g, tree);
  const rootKids = tree.children[tree.rootKey].map((c) => load[c.key].count);
  const all = Object.keys(load).map((k) => load[k].count);
  eq(Math.max.apply(null, rootKids), Math.max.apply(null, all), 'en yüklü parça kökten çıkmıyor');
});
t('kalınlık damar sayısıyla artar, tek damar demet değildir', () => {
  eq(HAssembly.halfWidth(1), 0, 'tek damar demet olarak çizilmemeli');
  ok(HAssembly.halfWidth(6) > HAssembly.halfWidth(2), 'kalınlık artmalı');
  ok(HAssembly.halfWidth(200) <= 15, 'kalınlık sınırlanmalı');
});
t('uç parçası yalnızca o uca giden kabloları taşır', () => {
  const { g, tree } = treeOf(demo);
  const load = HAssembly.loadSegments(demo, g, tree);
  const e1Key = Object.keys(load).find((k) => k.indexOf('terminal') === 0);
  ok(e1Key, 'terminale giden parça yok');
  eq(load[e1Key].count, 1, 'halka uca giden parçada 1 damar olmalı');
});

console.log('\n=== Ağaç yolu (kablo yönlendirme) ===');
t('iki uç arasındaki yol uçlardan başlar ve biter', () => {
  const { tree } = treeOf(demo);
  const keys = Object.keys(tree.depth);
  const a = keys[1], b = keys[keys.length - 1];
  const p = HAssembly.treePath(tree, a, b);
  eq(p[0], a, 'yol A ucundan başlamalı');
  eq(p[p.length - 1], b, 'yol B ucunda bitmeli');
  eq(new Set(p).size, p.length, 'yolda tekrar var');
});
t('aynı düğüm için yol tek elemanlı', () => {
  const { tree } = treeOf(demo);
  deq(HAssembly.treePath(tree, tree.rootKey, tree.rootKey), [tree.rootKey]);
});
t('yol üzerindeki ardışık düğümler ağaçta komşudur', () => {
  const { tree } = treeOf(demo);
  const keys = Object.keys(tree.depth);
  const p = HAssembly.treePath(tree, keys[keys.length - 1], keys[1]);
  for (let i = 0; i < p.length - 1; i++) {
    const u = p[i], v = p[i + 1];
    ok(tree.parent[u] === v || tree.parent[v] === u, u + ' ile ' + v + ' komşu değil');
  }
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
  const refs = drawnRefs(r2);
  ok(refs.indexOf('JA') >= 0 && refs.indexOf('JB') >= 0, 'ikinci demet çizilmemiş');
  ok(r2.warnings.some((w) => /ayrı demet/.test(w)), 'ayrı demet uyarısı yok');
  ok(/AYRI DEMET 2/.test(r2.svg), 'ayrı demet başlığı yok');
  ok(segLabels(r2.svg).some((l) => /^500 mm/.test(l)), 'ikinci demetin hattı çizilmemiş');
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
t('uzun zincir (6 düğüm) tamamen çizilir', () => {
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
    endB: { kind: 'connector', refId: c.id, pinId: p[1].id }, lengthMm: 50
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
  const m = HMigrate.migrate(v1);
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
  const { tree } = treeOf(s);
  const lay = HAssembly.layoutTree(tree, 0);
  const ys = Object.keys(lay.y).filter((k) => k !== tree.rootKey).map((k) => lay.y[k]);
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

console.log('\n=== Çorap / kılıf gösterimi ===');
t('kılıf tanımlı parçada desen çizilir', () => {
  ok(/as-cover-line|as-cover-braid|as-cover-rib/.test(res.svg), 'çorap deseni yok');
});
t('kılıf adı parça etiketinde görünür', () => {
  ok(/Isıyla Daralan Makaron/.test(res.svg), 'kılıf adı etikette yok');
});
t('kaplama kılavuzu tüm tipleri gösterir', () => {
  const guide = HAssembly.buildCoveringGuide();
  ['ÖRGÜ KILIF', 'KONVOLÜT BORU', 'SPİRAL SARIM', 'KABLO BANDI', 'EMI EKRAN ÖRGÜSÜ']
    .forEach((n) => ok(guide.indexOf(n) >= 0, n + ' kılavuzda yok'));
});

console.log('\n=== Konektör eşleşme yüzü (bildirilen hata) ===');
/* Konektörün iki ucu aynı değildir: eşleşme yüzü karşı konektöre takılır ve
 * oradan ASLA kablo çıkmaz; kablolar yalnızca arka (backshell/buşon) taraftan
 * çıkar. Yani konektör hattın SONUDUR, geçiş elemanı değildir. */

t('örnek projede hiçbir konektörün eşleşme yüzünden demet çıkmaz', () => {
  deq(faceViolations(res.svg), []);
  ok(symbolsOf(res.svg).length >= 4, 'denetlenecek sembol bulunamadı');
});

t('kök konektörün TÜM parçaları arka taraftan çıkar', () => {
  const j1 = symOf(res.svg, 'J1');
  ok(j1, 'kök konektör çizimde yok');
  ok(j1.face < j1.rear, 'kökün eşleşme yüzü solda olmalı');
  const near = endsAt(res.svg, j1);
  ok(near.length >= 2, 'kök hizasında demet ucu yok');
  near.forEach((p) => ok(p.x >= j1.rear - 0.6,
    'kök konektörün eşleşme yüzünden demet çıkıyor: x=' + p.x + ' < arka=' + j1.rear));
});

t('uç konektörde kablo yalnızca arkadan girer', () => {
  const j2 = symOf(res.svg, 'J2');
  ok(j2 && j2.face > j2.rear, 'uç konektörün eşleşme yüzü sağda olmalı');
  endsAt(res.svg, j2).forEach((p) => ok(p.x <= j2.rear + 0.6, 'uçtan sağa demet çıkıyor'));
});

t('ARA konumdaki konektörde de kural geçerli', () => {
  const s = midConnectorProject();
  const { tree } = treeOf(s);
  const midKey = Object.keys(tree.children)
    .find((k) => k.indexOf('connector') === 0 && k !== tree.rootKey && tree.children[k].length > 0);
  ok(midKey, 'kurgu ara konumda konektör üretmiyor — test anlamsız olurdu');
  const r = HAssembly.build(s);
  deq(faceViolations(r.svg), []);
  const j2 = symOf(r.svg, 'J2');
  ok(j2, 'ara konektör çizilmemiş');
  const near = endsAt(r.svg, j2);
  ok(near.length >= 1, 'ara konektöre bağlanan demet yok');
  near.forEach((p) => ok(p.x <= j2.rear + 0.6,
    'ara konektörün eşleşme yüzünden demet çıkıyor: x=' + p.x + ' > arka=' + j2.rear));
});

t('ara konektör demetin üstünde/altında ayrı şeritte gösterilir', () => {
  const r = HAssembly.build(midConnectorProject());
  const hub = symOf(r.svg, 'HUB'), j2 = symOf(r.svg, 'J2');
  ok(Math.abs(j2.y - hub.y) > 20, 'ara konektör hâlâ ana demetin üzerinde duruyor');
  ok(/class="as-breakout"/.test(r.svg), 'konektörün arkasında dallanma noktası yok');
});

t('ara konektör çizimde YAPRAK olur — arkasından demet devam etmez', () => {
  const r = HAssembly.build(midConnectorProject());
  const j2 = symOf(r.svg, 'J2');
  const beyond = bundleEnds(r.svg).filter((p) => Math.abs(p.y - j2.y) <= 2 && p.x > j2.rear + 0.6);
  eq(beyond.length, 0, 'konektörün ötesinde demet ucu var');
});

t('zincirdeki her konektör kuralı korur', () => {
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
  deq(faceViolations(r.svg), []);
  eq(symbolsOf(r.svg).length, 6, 'zincirdeki tüm konektörler çizilmeli');
  eq(segLabels(r.svg).length, 5, 'sap, ayrı bir demet parçası gibi ölçülendirilmemeli');
});

t('ara terminalde kablo yalnızca kıvırma namlusundan girer', () => {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4 });
  const e1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'terminal', refId: e1.id }, lengthMm: 300
  });
  HSchema.addWire(s, {
    endA: { kind: 'terminal', refId: e1.id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id }, lengthMm: 220
  });
  const { tree } = treeOf(s);
  const midKey = Object.keys(tree.children)
    .find((k) => k.indexOf('terminal') === 0 && tree.children[k].length > 0);
  ok(midKey, 'kurgu ara konumda terminal üretmiyor');
  const r = HAssembly.build(s);
  deq(faceViolations(r.svg), []);
  const t1 = symOf(r.svg, 'E1');
  endsAt(r.svg, t1).forEach((p) => ok(p.x <= t1.rear + 0.6, 'halka ucundan demet devam ediyor'));
});

t('hat üstü eleman (diyot) İSTİSNA: iki uçlu geçiş elemanı kalır', () => {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1', value: '1N4007' });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'component', refId: d1.id, pinId: d1.pins[0].id }, lengthMm: 180
  });
  HSchema.addWire(s, {
    endA: { kind: 'component', refId: d1.id, pinId: d1.pins[1].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id }, lengthMm: 160
  });
  const { tree } = treeOf(s);
  const compKey = Object.keys(tree.children)
    .find((k) => k.indexOf('component') === 0 && tree.children[k].length > 0);
  ok(compKey, 'diyot ağaçta ara düğüm değil — test anlamsız olurdu');
  const r = HAssembly.build(s);
  deq(faceViolations(r.svg), []);
  eq(r.labels.length, 3, 'diyot çizimden düşmemeli');
  eq(segLabels(r.svg).length, 2, 'diyotun iki ucu da hatta kalmalı');
  ok(!/class="as-breakout"/.test(r.svg), 'diyot için gereksiz dallanma noktası açılmış');
});

t('her konektör sembolü ara konumda kuralı korur', () => {
  Object.keys(sandbox.HSymbols.SYMBOLS).forEach((sym) => {
    const s = midConnectorProject();
    s.connectors.find((c) => c.refDes === 'J2').symbol = sym;
    const r = HAssembly.build(s);
    deq(faceViolations(r.svg), [], sym + ' sembolünde ihlal:');
  });
});

t('kök TERMİNAL ise de uç serbest, kablolar namludan çıkar', () => {
  const s = HSchema.createEmpty();
  const e1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  ['SP1', 'SP2', 'BP1'].forEach((ref, i) => {
    const nd = HSchema.addNode(s, { refDes: ref, type: i === 2 ? 'breakout' : 'splice' });
    HSchema.addWire(s, {
      endA: { kind: 'terminal', refId: e1.id },
      endB: { kind: 'node', refId: nd.id }, lengthMm: 100 + i * 20
    });
  });
  const { g, tree } = treeOf(s);
  eq(HAssembly.pickRoot(s, g, g.nodes), tree.rootKey);
  ok(tree.rootKey.indexOf('terminal') === 0, 'kurgu kök olarak terminal seçtirmiyor');
  const r = HAssembly.build(s);
  deq(faceViolations(r.svg), []);
  const t1 = symOf(r.svg, 'E1');
  ok(t1.face < t1.rear, 'kök terminalin halka ucu solda (demetten uzakta) olmalı');
});

t('yıldız ve kopuk demetlerde de ihlal yok', () => {
  const s = HDemo.build();
  const a = HSchema.addConnector(s, { refDes: 'JA', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'JB', pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id }, lengthMm: 500
  });
  deq(faceViolations(HAssembly.build(s).svg), []);
});

console.log('\n=== Boy ölçeği: monotonluk (bildirilen hata) ===');
/* Kullanıcı bildirimi: "450 mm olan kablaj, 290 mm olandan daha KISA görünüyor."
 * Eski kod her parçayı ayrı ayrı [170, 330] arasına KIRPIYORDU; farklı boylar
 * aynı çizim boyuna iniyor, sonra uçtaki backshell/buşon payı düşülünce sıra
 * tersine dönebiliyordu. Artık eşleme kesin artan ve sembol payları telafi
 * ediliyor. Saplar (stub) sabit boyludur; garanti onları kapsamaz. */

const S = HAssembly.segmentDrawLengths;
const LO = 170, HI = 330;      /* varsayılan bant (MIN_SEG … MAX_SEG) */

/* Bir çizim boyu dizisinin gerçek boylarla aynı sırada olduğunu doğrular. */
function checkMonotone(lens, out, m) {
  eq(out.length, lens.length, (m || '') + ' dizi boyu');
  out.forEach((v, i) => {
    ok(isFinite(v), (m || '') + ' sayısal olmayan çizim boyu: ' + v);
    ok(v >= LO - 0.001 && v <= HI + 0.001, (m || '') + ' bant dışı: ' + v);
  });
  for (let i = 0; i < lens.length; i++) {
    for (let j = 0; j < lens.length; j++) {
      const a = Number(lens[i]) > 0 ? Number(lens[i]) : 0;
      const b = Number(lens[j]) > 0 ? Number(lens[j]) : 0;
      if (a > b) {
        ok(out[i] > out[j], (m || '') + ' ' + a + ' mm (' + out[i] + ' px) ≤ ' +
          b + ' mm (' + out[j] + ' px)');
      } else if (a === b) {
        eq(out[i], out[j], (m || '') + ' eşit boylar farklı çizilmiş');
      }
    }
  }
}

t('kullanıcının vakası: 450 mm, 290 mm\'den kesinlikle daha uzun çizilir', () => {
  const out = S([290, 450]);
  ok(out[1] > out[0], '450 mm daha kısa çizilmiş: ' + JSON.stringify(out));
  ok(out[1] - out[0] > 20, 'fark gözle ayırt edilemeyecek kadar küçük: ' + JSON.stringify(out));
  checkMonotone([290, 450], out);
});

t('özellik testi: rastgele boy kümelerinde monotonluk hep sağlanır', () => {
  let seed = 20260820;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let it = 0; it < 300; it++) {
    const n = 1 + Math.floor(rnd() * 12);
    const lens = [];
    for (let i = 0; i < n; i++) {
      const r = rnd();
      /* karışım: sıfır/boş, küçük, orta, çok büyük ve yinelenen boylar */
      if (r < 0.12) lens.push(0);
      else if (r < 0.2) lens.push(null);
      else if (r < 0.5) lens.push(Math.round(rnd() * 400) + 5);
      else if (r < 0.85) lens.push(Math.round(rnd() * 2000) + 100);
      else lens.push(Math.round(rnd() * 8000) + 1000);
    }
    if (lens.length > 2 && rnd() < 0.5) lens.push(lens[0]);   /* yinelenen boy */
    checkMonotone(lens, S(lens), 'tur ' + it + ' ' + JSON.stringify(lens) + ':');
  }
});

t('kenar durumu: tüm boylar eşit', () => {
  const out = S([250, 250, 250, 250]);
  eq(new Set(out).size, 1, 'eşit boylar farklı çizilmiş');
  ok(out[0] >= LO && out[0] <= HI, 'bant dışı');
});
t('kenar durumu: tek parça', () => {
  const out = S([480]);
  eq(out.length, 1);
  ok(isFinite(out[0]) && out[0] >= LO && out[0] <= HI, 'tek parça bant dışı: ' + out[0]);
});
t('kenar durumu: boy girilmemiş parçalar (0 / null / undefined / metin)', () => {
  const lens = [0, null, undefined, '', -50, 300];
  const out = S(lens);
  ok(out.every((v) => isFinite(v)), 'NaN üretildi: ' + JSON.stringify(out));
  for (let i = 0; i < 5; i++) eq(out[i], out[0], 'boysuz parçalar aynı çizilmeli');
  ok(out[5] > out[0], '300 mm, boysuzdan uzun çizilmeli');
});
t('kenar durumu: 10 mm ↔ 5000 mm (500 kat oran) taşmaz', () => {
  const out = S([10, 5000]);
  checkMonotone([10, 5000], out);
  ok(out[1] <= HI + 0.001, '5000 mm bandı taşırdı: ' + out[1]);
  ok(out[0] >= LO - 0.001, '10 mm okunamayacak kadar kısaldı: ' + out[0]);
});
t('kenar durumu: boş dizi', () => { deq(S([]), []); deq(S(null), []); });
t('çok sayıda farklı boy banda sığar ve sıra korunur', () => {
  const lens = [];
  for (let i = 0; i < 120; i++) lens.push(10 + i * 7);
  const out = S(lens);
  checkMonotone(lens, out, '120 farklı boy:');
});
t('sıkıştırma gerçekten sıkıştırır: oran korunmaz ama sıra korunur', () => {
  const out = S([100, 200, 400, 800, 1600]);
  checkMonotone([100, 200, 400, 800, 1600], out);
  ok(out[4] / out[0] < 16 / 1, 'sıkıştırma yok — sayfa taşar');
  ok(out[1] - out[0] > 0 && out[4] - out[3] > 0, 'kesin artış yok');
});
t('bant sınırları dışarıdan verilebilir', () => {
  const out = S([100, 300, 900], { lo: 60, hi: 120 });
  ok(out[0] >= 60 - 0.001 && out[2] <= 120 + 0.001, 'verilen bant dışına çıktı: ' + JSON.stringify(out));
  ok(out[0] < out[1] && out[1] < out[2], 'verilen bantta sıra bozuldu');
});

console.log('\n=== Boy ölçeği: çizim üzerinde doğrulama ===');
/* SVG'den okunan gerçek geometri. Ölçüm iki yerden yapılır:
 *   - data-rear: sembolün demete bağlandığı x (aynı ebeveynden çıkan dallarda
 *     bu değerlerin sırası, çizilen parça boylarının sırasıdır),
 *   - düz demet koşuları: <path d="M x1 y L x2 y"> genişliği. */
function runsAtY(svg, y) {
  const out = [];
  const re = /<path d="M (-?[\d.]+) (-?[\d.]+) L (-?[\d.]+) (-?[\d.]+)" class="(as-wire|as-bundle-edge)"/g;
  let m;
  while ((m = re.exec(svg))) {
    const x1 = parseFloat(m[1]), y1 = parseFloat(m[2]), x2 = parseFloat(m[3]), y2 = parseFloat(m[4]);
    if (Math.abs(y1 - y2) > 0.5) continue;
    if (y != null && Math.abs(y1 - y) > 0.5) continue;
    out.push({ x1, x2, w: x2 - x1, y: y1 });
  }
  return out;
}

/* HUB'dan çıkan iki dal: 290 mm sade konektöre, 450 mm ise KALIN backshell +
 * buşonlu konektöre gidiyor. Hatanın en sinsi biçimi buydu: iki parça aynı
 * boya kırpılınca, kalın backshell 450 mm'lik dalı görsel olarak yiyordu. */
function twoBranchProject(lenA, lenB) {
  const s = HSchema.createEmpty();
  const hub = HSchema.addConnector(s, { refDes: 'HUB', pinCount: 4 });
  const a = HSchema.addConnector(s, { refDes: 'JA', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'JB', pinCount: 2 });
  b.accessories.backshell.type = 'emi-band';
  b.accessories.boot.type = 'molded';
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: hub.id, pinId: HSchema.signalPins(hub)[0].id },
    endB: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id }, lengthMm: lenA
  });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: hub.id, pinId: HSchema.signalPins(hub)[1].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id }, lengthMm: lenB
  });
  return s;
}

t('çizimde 450 mm\'lik dal, 290 mm\'likten daha ileride biter', () => {
  const r = HAssembly.build(twoBranchProject(290, 450));
  const ja = symOf(r.svg, 'JA'), jb = symOf(r.svg, 'JB');
  ok(ja && jb, 'dal konektörleri çizilmemiş');
  ok(jb.rear > ja.rear + 10,
    '450 mm dal (x=' + jb.rear + ') 290 mm dalı (x=' + ja.rear + ') geçmiyor');
});
t('boy sırası değişince çizim sırası da değişir (kırpma kalmadı)', () => {
  const r = HAssembly.build(twoBranchProject(450, 290));
  const ja = symOf(r.svg, 'JA'), jb = symOf(r.svg, 'JB');
  ok(ja.rear > jb.rear + 10,
    'boylar takas edilince çizim sırası dönmüyor: JA=' + ja.rear + ' JB=' + jb.rear);
});
t('çizimdeki ölçü METNİ gerçek mm değerini gösterir', () => {
  const r = HAssembly.build(twoBranchProject(290, 450));
  const labels = segLabels(r.svg).map((l) => l.split(' ')[0]).sort((x, y) => x - y);
  deq(labels, ['290', '450'], 'ölçü metinleri gerçek mm olmalı');
});
/* Notun VARLIĞI aranır, belirli bir cümlesi değil: metin teknik resim diline
 * çevrildi ("Ölçeksizdir; yazılı ölçüler geçerlidir"). Aranan asgari şart,
 * çizimin ölçeksiz olduğunun ve çakışmada yazılı ölçünün geçerli sayılacağının
 * yazması. */
t('çizimin ölçeksiz olduğu not olarak yazar', () => {
  const r = HAssembly.build(twoBranchProject(290, 450));
  ok(/Ölçeksizdir/i.test(r.svg), 'ölçek notu yok');
  ok(/yazılı ölçüler geçerlidir/i.test(r.svg), 'yazılı ölçünün geçerliliği belirtilmemiş');
});

t('notlar numaralı ve kısa', () => {
  const r = HAssembly.build(twoBranchProject(290, 450));
  const notlar = [...r.svg.matchAll(/class="as-note as-doc-note">([^<]*)</g)].map((m) => m[1]);
  ok(notlar.length >= 3, 'not sayısı: ' + notlar.length);
  notlar.forEach((t2, i) => {
    ok(t2.indexOf((i + 1) + '. ') === 0, 'not numarasız veya sırasız: ' + t2);
    /* Teknik resim notu tek hükümdür; uzun açıklama okunmuyor. */
    ok(t2.length <= 130, 'not fazla uzun (' + t2.length + '): ' + t2);
    ok(t2.indexOf('—') < 0, 'notta uzun tire var: ' + t2);
  });
});

t('zincirde çizilen koşu genişlikleri gerçek boy sırasını izler', () => {
  /* K0→K1→K2→K3 boyları karışık (300, 120, 500). K0'a iki halka uç eklenir ki
   * kök K0 olsun ve zincirin tamamı ana hatta (baseY=300) kalsın; saplar ile
   * uç dalları başka şeritlerde olduğu için ölçüme girmez. */
  const lens = [300, 120, 500];
  const s = HSchema.createEmpty();
  const items = [];
  for (let i = 0; i < 4; i++) items.push(HSchema.addConnector(s, { refDes: 'K' + i, pinCount: 4 }));
  lens.forEach((L, i) => {
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: items[i].id, pinId: HSchema.signalPins(items[i])[1].id },
      endB: { kind: 'connector', refId: items[i + 1].id, pinId: HSchema.signalPins(items[i + 1])[0].id },
      lengthMm: L
    });
  });
  [60, 900].forEach((L, i) => {
    const e = HSchema.addTerminal(s, { refDes: 'EK' + i, type: 'ring' });
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: items[0].id, pinId: HSchema.signalPins(items[0])[2 + i].id },
      endB: { kind: 'terminal', refId: e.id }, lengthMm: L
    });
  });
  const r = HAssembly.build(s);
  const runs = runsAtY(r.svg, 300).sort((a, b) => a.x1 - b.x1);
  eq(runs.length, 3, 'ana hatta 3 koşu olmalı');
  ok(runs[1].w < runs[0].w, '120 mm parça 300 mm parçadan uzun çizilmiş');
  ok(runs[2].w > runs[0].w, '500 mm parça 300 mm parçadan kısa çizilmiş');
  checkMonotone(lens, runs.map((x) => x.w), 'zincir koşu genişlikleri:');
});

t('ölçek AYRI DEMETLER arasında da ortaktır', () => {
  /* Aynı sayfada iki bağımsız demet: 200 mm'lik parça, öteki demetteki
   * 600 mm'lik parçadan kısa çizilmeli (her demet kendi ölçeğini kurarsa
   * ikisi de aynı boyda çıkar ve mantık hatası geri gelir). */
  const s = HSchema.createEmpty();
  const pair = (ra, rb, L) => {
    const a = HSchema.addConnector(s, { refDes: ra, pinCount: 2 });
    const b = HSchema.addConnector(s, { refDes: rb, pinCount: 2 });
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
      endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id }, lengthMm: L
    });
  };
  pair('J1', 'J2', 200);
  pair('JA', 'JB', 600);
  const r = HAssembly.build(s);
  const span = (root, leaf) => symOf(r.svg, leaf).rear - symOf(r.svg, root).rear;
  ok(span('JA', 'JB') > span('J1', 'J2') + 10,
    '600 mm demet 200 mm demetten uzun çizilmedi: ' +
    span('J1', 'J2') + ' / ' + span('JA', 'JB'));
});

t('sap (stub) sabit boyludur — monotonluk garantisinin dışındadır', () => {
  const r = HAssembly.build(midConnectorProject());
  ok(!/NaN|undefined/.test(r.svg), 'sap çizimi bozuldu');
  const j2 = symOf(r.svg, 'J2');
  ok(j2, 'sapa alınan konektör çizilmemiş');
  ok(segLabels(r.svg).every((l) => !/^0 mm/.test(l)), 'sap ölçülendirilmiş');
});

t('uç uca çizim: aşırı oran farkında bile taşma / çökme yok', () => {
  const s = HSchema.createEmpty();
  const hub = HSchema.addConnector(s, { refDes: 'HUB', pinCount: 6 });
  [10, 50, 500, 5000, 0].forEach((L, i) => {
    const e = HSchema.addTerminal(s, { refDes: 'E' + i, type: 'ring' });
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: hub.id, pinId: HSchema.signalPins(hub)[i].id },
      endB: { kind: 'terminal', refId: e.id }, lengthMm: L
    });
  });
  const r = HAssembly.build(s);
  ok(!/NaN|undefined/.test(r.svg), 'çizimde NaN var');
  const vb = /viewBox="([^"]+)"/.exec(r.svg)[1].split(' ').map(Number);
  ok(vb[2] > 0 && vb[2] <= 1800, 'tuval genişliği sınırı aşıldı: ' + vb[2]);
  const order = ['E4', 'E0', 'E1', 'E2', 'E3'].map((ref) => symOf(r.svg, ref).rear);
  for (let i = 1; i < order.length; i++) {
    ok(order[i] > order[i - 1], 'yıldız dallarında boy sırası bozuk: ' + JSON.stringify(order));
  }
});

/* ================= Çizilen boy sırası (data-len / data-draw) =================
 *
 * Saf ölçek fonksiyonu monotondur, ama asıl soru ÇİZİLEN genişliğin de monoton
 * olup olmadığıdır: uçlardaki sembol payları ve dal eğrileri araya girer.
 * `.as-seg-text` üzerindeki data-len (gerçek mm) / data-draw (çizilen px)
 * ikilisi bunu doğrudan ölçmeyi sağlar.
 *
 * DİKKAT: dal parçalarında etiketin x1'i eğri sonrasına kaydırılır; görünen boy
 * eğri dahil tüm yatay açıklıktır (`span`). data-draw bu açıklığı yazar —
 * yanlışlıkla yalnızca düz uç yazılırsa bu test 78 px'lik sabit değerlerle
 * düşer. Saplar (stub) sabit boyludur, sıra garantisinin dışındadır.
 */

function segRows(svg) {
  const rows = [];
  const re = /<text[^>]*class="as-seg-text"[^>]*>/g;
  let m;
  while ((m = re.exec(svg))) {
    const tag = m[0];
    const L = /data-len="([-\d.]+)"/.exec(tag);
    const D = /data-draw="([-\d.]+)"/.exec(tag);
    const S = /data-stub="([01])"/.exec(tag);
    const RT = /data-ret="([01])"/.exec(tag);
    if (L && D) {
      rows.push({
        mm: Number(L[1]), px: Number(D[1]),
        stub: !!(S && S[1] === '1'), ret: !!(RT && RT[1] === '1')
      });
    }
  }
  return rows;
}

t('Her demet parçası gerçek boyunu ve çizilen genişliğini bildirir', () => {
  const rows = segRows(HAssembly.build(HDemo.build()).svg);
  ok(rows.length >= 5, 'parça bildirimi eksik: ' + rows.length);
  rows.forEach((r) => {
    ok(isFinite(r.mm) && isFinite(r.px), 'sayısal olmayan boy: ' + JSON.stringify(r));
    ok(r.px > 0, 'sıfır/negatif genişlik: ' + JSON.stringify(r));
  });
});

/* GÜNCELLENDİ: geri dönüş (çevrim kapatan) parçaları saplar gibi KIRIK
 * güzergâhlıdır — iki dikey bacak + şerit koşusu. Yatay açıklıkları gerçek
 * boyla orantılı değildir, bu yüzden saplarla aynı gerekçeyle monotonluk
 * garantisinin dışındadır (çizim, ağaç yerleşimindeki parçalar için ölçek
 * sırasını korumaya devam eder). */
t('Örnek projede uzun parça daima daha uzun çizilir', () => {
  const rows = segRows(HAssembly.build(HDemo.build()).svg)
    .filter((r) => !r.stub && !r.ret)
    .sort((a, b) => a.mm - b.mm);
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    if (a.mm < b.mm) {
      ok(b.px > a.px, a.mm + ' mm = ' + a.px + ' px iken ' + b.mm + ' mm = ' + b.px + ' px');
    } else {
      ok(Math.abs(b.px - a.px) < 0.5, 'eşit boy farklı çizildi: ' + a.px + ' / ' + b.px);
    }
  }
});

t('Dal parçalarının genişliği düz uç sabitine çökmemiş', () => {
  /* Dal eğrisinin düz ucu 78 px'de sınırlıdır; farklı boydaki iki dal aynı
   * genişliği bildiriyorsa açıklık yerine düz uç ölçülüyor demektir. */
  const rows = segRows(HAssembly.build(HDemo.build()).svg).filter((r) => !r.stub && !r.ret);
  const gruplar = {};
  rows.forEach((r) => { (gruplar[r.px] = gruplar[r.px] || []).push(r.mm); });
  Object.keys(gruplar).forEach((px) => {
    const boylar = gruplar[px];
    const tekil = boylar.filter((v, i) => boylar.indexOf(v) === i);
    ok(tekil.length <= 1, px + ' px genişliği farklı boylarda paylaşılıyor: ' + tekil.join(', '));
  });
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
