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
 * arka taraftan bağlanır; eşleşme yüzü (pin yüzü) serbest kalır.
 *
 * v2.12.0: sembol YATAY ya da DİK durabilir (gövdeden yukarı / aşağı çıkan
 * dik sap). data-axis bunu bildirir; dik sembolde arka uç ile eşleşme yüzü
 * aynı x'te, farklı y'dedir (data-rear-y / data-face-y). Denetim ekseni
 * `axisOf` ile seçilir — kural iki eksende de AYNI sıkılıkta uygulanır. */
function symbolsOf(svg) {
  const numOf = (tag, name) => {
    const m = new RegExp(name + '="([^"]*)"').exec(tag);
    return m ? parseFloat(m[1]) : null;
  };
  return (svg.match(/<g class="as-sym"[^>]*>/g) || []).map((tag) => {
    const ax = /data-axis="([^"]*)"/.exec(tag);
    const y = numOf(tag, 'data-y');
    const ry = numOf(tag, 'data-rear-y'), fy = numOf(tag, 'data-face-y');
    return {
      ref: /data-ref="([^"]*)"/.exec(tag)[1],
      rear: numOf(tag, 'data-rear'),
      face: numOf(tag, 'data-face'),
      y,
      axis: ax ? ax[1] : 'h',
      rearY: ry != null ? ry : y,
      faceY: fy != null ? fy : y
    };
  });
}
/* Sembolün ekseni: hangi koordinat "hat boyu", hangisi "hizada mı" ölçüsüdür.
 *   on(p)    : nokta sembolün hizasında mı
 *   at(p)    : noktanın eksen üzerindeki konumu
 *   rear     : arka ucun eksen konumu
 *   beyond   : eşleşme yüzünün arka uca göre yönü (+1 / -1) */
function axisOf(s) {
  if (s.axis === 'v') {
    return {
      on: (p) => Math.abs(p.x - s.rear) <= 2, at: (p) => p.y,
      rear: s.rearY, beyond: s.faceY > s.rearY ? 1 : -1, ad: 'y'
    };
  }
  return {
    on: (p) => Math.abs(p.y - s.y) <= 2, at: (p) => p.x,
    rear: s.rear, beyond: s.face > s.rear ? 1 : -1, ad: 'x'
  };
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
/* Bir sembolün hizasındaki demet uçları (yatayda aynı y, dikte aynı x) */
function endsAt(svg, sym) {
  const A = axisOf(sym);
  return bundleEnds(svg).filter(A.on);
}
/* Eşleşme yüzü tarafından bağlanan demet uçları — hepsi kural ihlalidir. */
function faceViolations(svg) {
  const ends = bundleEnds(svg), bad = [];
  symbolsOf(svg).forEach((s) => {
    const A = axisOf(s);
    ends.forEach((p) => {
      if (!A.on(p)) return;
      const v = A.at(p);
      if (A.beyond > 0 ? v > A.rear + 0.6 : v < A.rear - 0.6) {
        bad.push(s.ref + ' eşleşme yüzünde demet ucu ' + A.ad + '=' + v + ' (arka=' + A.rear + ')');
      }
    });
  });
  return bad;
}
const symOf = (svg, ref) => symbolsOf(svg).find((s) => s.ref === ref);
/* Bir sembolün arka ucundan demet gerçekten çıkıyor mu + ihlal yok mu */
function checkRearOnly(svg, ref, enAz) {
  const s = symOf(svg, ref);
  ok(s, ref + ' çizimde yok');
  const A = axisOf(s);
  const near = endsAt(svg, s);
  ok(near.length >= (enAz || 1), ref + ' hizasında demet ucu yok');
  near.forEach((p) => {
    const v = A.at(p);
    ok(A.beyond > 0 ? v <= A.rear + 0.6 : v >= A.rear - 0.6,
      ref + ' eşleşme yüzünden demet çıkıyor: ' + A.ad + '=' + v + ' arka=' + A.rear);
  });
  return s;
}
/* Gövdenin iki ucu: sola bakan (kök) ve sağa bakan en uzak yatay sembol */
function trunkEnds(svg) {
  const syms = symbolsOf(svg).filter((s) => s.axis !== 'v');
  const sol = syms.filter((s) => s.face < s.rear).sort((a, b) => a.face - b.face)[0];
  const sag = syms.filter((s) => s.face > s.rear).sort((a, b) => b.face - a.face)[0];
  return { sol, sag };
}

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
/* GÜNCELLENDİ (v2.12.0 — ana hat kuralı): bu test eskiden "en yüklü parça
 * KÖKTEN çıkar" diyordu. Ölçütü doğru kılan şey eski kök kuralıydı: kök EN ÇOK
 * BAĞLANTILI konektördü, yani demetin göbeğiydi ve ana demet doğal olarak
 * oradan çıkıyordu. Artık kök, gövdenin BİR UCUDUR (en uzun koşunun sol ucu);
 * bir uçtan çıkan parçanın en yüklü parça olması diye bir kural yoktur ve
 * olmamalıdır — 30 pinli konektör hattın ortasında da durabilir.
 * Ölçüt, hâlâ geçerli olan asıl güvenceye çevrildi: her parçanın damar sayısı
 * YALNIZ kendi kenarındaki kablo sayısıdır (v2.11.0 model kuralı), yani hiçbir
 * kablo başka bir parçadan geçirilerek yükünü şişirmez. */
t('parça yükü yalnız kendi kenarının kablolarıdır (yük şişmesi yok)', () => {
  const { g, tree } = treeOf(demo);
  const load = HAssembly.loadSegments(demo, g, tree);
  let toplam = 0;
  Object.keys(load).forEach((k) => {
    const e = load[k].edge;
    if (!e) return;                       /* sap: konektörde biten tüm kablolar */
    eq(load[k].count, e.wires.length, k + ' parçasının damar sayısı');
    toplam += load[k].count;
  });
  eq(toplam, demo.wires.length, 'damar toplamı kablo sayısına eşit olmalı');
});
t('kalınlık damar sayısıyla artar, tek damar demet değildir', () => {
  eq(HAssembly.halfWidth(1), 0, 'tek damar demet olarak çizilmemeli');
  ok(HAssembly.halfWidth(6) > HAssembly.halfWidth(2), 'kalınlık artmalı');
  ok(HAssembly.halfWidth(200) <= 15, 'kalınlık sınırlanmalı');
});
t('uç parçası yalnızca o uca giden kabloları taşır', () => {
  const { g, tree } = treeOf(demo);
  const load = HAssembly.loadSegments(demo, g, tree);
  /* E1 halka ucu artık gövdenin SOL ucu (kök) olabiliyor; o zaman parça, E1'in
   * anahtarında değil KOMŞUSUNUN anahtarında durur. Bu yüzden derecesi 1 olan
   * varlığın TEK KENARI aranır ve o kenarın parçası ölçülür. */
  const uc = g.nodes.find((k) => (g.adj[k] || []).length === 1);
  ok(uc, 'tek dallı uç yok — test anlamsız olurdu');
  const kenar = g.edges[g.adj[uc][0]];
  const anahtar = Object.keys(load).find((k) => load[k].edge === kenar);
  ok(anahtar, 'tek dallı uca giden parça çizilmemiş');
  eq(load[anahtar].count, kenar.wires.length, 'uç parçası fazladan damar taşıyor');
  eq(load[anahtar].count, 1, 'tek dallı uca giden parçada 1 damar olmalı');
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
  /* ANA HAT (gövde) düğümleri tanım gereği aynı hatta, baseY'dedir; şerit
   * denetimi gövde DIŞINDAKİ dallar içindir. */
  const dal = Object.keys(lay.y).filter((k) => lay.mainPath.indexOf(k) < 0);
  const ys = dal.map((k) => lay.y[k]);
  ok(ys.length >= 4, 'denetlenecek dal yok');
  eq(new Set(ys).size, ys.length, 'iki dal aynı y konumunda');
  ys.forEach((v) => ok(Math.abs(v - 0) > 1, 'dal ana hattın üzerine düşmüş'));
});

/* GÜNCELLENDİ (v2.12.0): eski ölçüt "kök = EN ÇOK BAĞLANTILI konektör" idi ve
 * kullanıcının bildirdiği yerleşim bozukluğunun kaynağı tam olarak buydu —
 * çizimdeki x konumu köke uzaklıktır, bir yıldızın merkezinden ölçülen
 * uzaklık ise hep küçüktür; öğeler sayfanın orta bandında birikiyordu.
 * Yeni ölçüt: kök, demetin EN UZUN KOŞUSUNUN bir ucudur. */
t('kök, demetin en uzun koşusunun ucudur (ana hat kuralı)', () => {
  const g = HAssembly.buildGraph(demo);
  const tr = HAssembly.pickTrunk(demo, g, g.nodes);
  ok(tr && tr.path.length >= 2, 'ana hat bulunamadı');
  eq(tr.path[0], tr.root, 'ana hat kökten başlamalı');
  eq(tr.path[tr.path.length - 1], tr.far, 'ana hat uzak uçta bitmeli');
  eq(HAssembly.pickRoot(demo, g, g.nodes), tr.root, 'pickRoot ana hattın kökünü vermeli');

  /* Seçilen koşu gerçekten en uzunu mu? Hiçbir düğüm çiftinin arası daha
   * fazla adım olmamalı. */
  const uzaklik = (a, b) => {
    const d = { [a]: 0 };
    const q = [a];
    while (q.length) {
      const c = q.shift();
      if (c === b) return d[c];
      (g.adj[c] || []).forEach((eid) => {
        const e = g.edges[eid];
        const o = e.a === c ? e.b : e.a;
        if (d[o] === undefined) { d[o] = d[c] + 1; q.push(o); }
      });
    }
    return -1;
  };
  const secilen = tr.path.length - 1;
  g.nodes.forEach((a) => g.nodes.forEach((b) => {
    if (a !== b) ok(uzaklik(a, b) <= secilen, a + '—' + b + ' ana hattan uzun');
  }));
  ok(secilen >= 4, 'örnek projede gövde en az 4 parça olmalıydı: ' + secilen);
});

t('ana hat seçimi ve çizim deterministiktir', () => {
  const g = HAssembly.buildGraph(demo);
  deq(HAssembly.pickTrunk(demo, g, g.nodes).path,
    HAssembly.pickTrunk(demo, g, g.nodes).path, 'aynı grafta iki ayrı ana hat');
  /* Kimlikler her kurulumda yeniden üretilir; çizim onlara BAĞLI OLMAMALIDIR. */
  eq(HAssembly.build(HDemo.build()).svg, HAssembly.build(HDemo.build()).svg,
    'aynı proje iki ayrı çizim verdi');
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
  ['ÖRGÜ KORUMA KILIFI', 'KÖRÜKLÜ KORUMA BORUSU', 'SPİRAL SARIM', 'KABLO BANDI', 'EMI EKRAN ÖRGÜSÜ']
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

/* GÜNCELLENDİ (v2.12.0): eskiden ölçüm 'J1' üzerinde yapılıyordu, çünkü kök
 * hep en çok bağlantılı konektördü. Kural DEĞİŞMEDİ, yalnız hangi varlığın
 * gövdenin ucu olduğu artık projeden okunuyor: gövdenin İKİ ucu da DIŞA bakar
 * (soldaki sola, sağdaki sağa) ve ikisinde de demet YALNIZ arkadan çıkar. */
t('gövdenin iki ucu dışa bakar ve tüm parçaları arka taraftan çıkar', () => {
  const uc = trunkEnds(res.svg);
  ok(uc.sol, 'gövdenin sola bakan ucu yok');
  ok(uc.sag, 'gövdenin sağa bakan ucu yok');
  ok(uc.sol.ref !== uc.sag.ref, 'iki uç aynı varlık');
  ok(uc.sol.face < uc.sol.rear, 'sol ucun eşleşme yüzü solda olmalı');
  ok(uc.sag.face > uc.sag.rear, 'sağ ucun eşleşme yüzü sağda olmalı');
  ok(uc.sag.rear > uc.sol.rear + 200, 'iki uç birbirine çok yakın (gövde yayılmamış)');
  checkRearOnly(res.svg, uc.sol.ref, 1);
  checkRearOnly(res.svg, uc.sag.ref, 1);
});

t('uç konektörde kablo yalnızca arkadan girer', () => {
  const j2 = symOf(res.svg, 'J2');
  ok(j2, 'J2 çizimde yok');
  checkRearOnly(res.svg, 'J2', 1);
});

t('ARA konumdaki konektörde de kural geçerli', () => {
  const s = midConnectorProject();
  const { tree } = treeOf(s);
  const midKey = Object.keys(tree.children)
    .find((k) => k.indexOf('connector') === 0 && k !== tree.rootKey && tree.children[k].length > 0);
  ok(midKey, 'kurgu ara konumda konektör üretmiyor — test anlamsız olurdu');
  const r = HAssembly.build(s);
  deq(faceViolations(r.svg), []);
  /* Ara konektör dik de durabilir; denetim ekseni sembolün kendi bildirdiği
   * eksendir (data-axis), ama kural aynıdır: demet yalnız arkadan. */
  checkRearOnly(r.svg, 'J2', 1);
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

/* GÜNCELLENDİ (v2.12.0 — kurgu): eski kurgu E1 halka ucunu ÜÇ düğümün merkezi
 * yapıyordu ve eski kural (en çok bağlantılı = kök) onu köke taşıyordu. Yeni
 * kuralda bir yıldızın MERKEZİ hiçbir zaman gövdenin ucu olamaz — gövde en uzun
 * koşudur ve o koşu merkezden GEÇER. Kurgu, terminalin gerçekten gövdenin ucu
 * olduğu bir zincire çevrildi; sınanan kural (kök terminalde halka ucu dışa
 * bakar, kablo yalnız kıvırma namlusundan çıkar) aynen korunuyor.
 * Merkezdeki terminalin sapa alınması ayrı bir testte ('ara terminalde kablo
 * yalnızca kıvırma namlusundan girer') zaten denetleniyor. */
t('kök TERMİNAL ise de uç serbest, kablolar namludan çıkar', () => {
  const s = HSchema.createEmpty();
  const e1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  const nodes = ['SP1', 'SP2', 'BP1'].map((ref, i) =>
    HSchema.addNode(s, { refDes: ref, type: i === 2 ? 'breakout' : 'splice' }));
  HSchema.addWire(s, {
    endA: { kind: 'terminal', refId: e1.id },
    endB: { kind: 'node', refId: nodes[0].id }, lengthMm: 100
  });
  for (let i = 0; i < nodes.length - 1; i++) {
    HSchema.addWire(s, {
      endA: { kind: 'node', refId: nodes[i].id },
      endB: { kind: 'node', refId: nodes[i + 1].id }, lengthMm: 120 + i * 20
    });
  }
  const { g, tree } = treeOf(s);
  eq(HAssembly.pickRoot(s, g, g.nodes), tree.rootKey);
  ok(tree.rootKey.indexOf('terminal') === 0,
    'kurgu kök olarak terminal seçtirmiyor: ' + tree.rootKey);
  const r = HAssembly.build(s);
  deq(faceViolations(r.svg), []);
  const t1 = symOf(r.svg, 'E1');
  ok(t1.face < t1.rear, 'kök terminalin halka ucu solda (demetten uzakta) olmalı');
  checkRearOnly(r.svg, 'E1', 1);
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

/* GÜNCELLENDİ (v2.12.0 — ÖLÇÜM YERİ, ölçüt değil): JA—HUB—JB üç düğümlü bir
 * ZİNCİRDİR; ana hat kuralıyla artık gerçekten zincir olarak çizilir (JA solda,
 * HUB ortada dik sapta, JB sağda) — eskiden HUB kök olduğu için iki dal
 * kardeşti ve karşılaştırma sembol konumları üzerinden yapılıyordu.
 * Ölçüt AYNI ve daha keskin: iki parçanın ÇİZİLEN GENİŞLİĞİ doğrudan ölçülür.
 * Sembol payı telafisi de böyle sınanmaya devam eder — JB'nin kalın EMI
 * backshell'i + kalıplı buşonu payı yutuyor olsaydı 450 mm'lik koşu 290 mm'lik
 * koşudan geniş çıkmazdı (hatanın ilk hâli tam olarak buydu). */
t('çizimde 450 mm\'lik parça, 290 mm\'likten daha geniş çizilir', () => {
  const r = HAssembly.build(twoBranchProject(290, 450));
  const runs = runsAtY(r.svg, 300).sort((a, b) => a.x1 - b.x1);
  eq(runs.length, 2, 'ana hatta iki koşu olmalı');
  ok(runs[1].w > runs[0].w + 20,
    '450 mm koşusu (' + runs[1].w + ' px) 290 mm koşusundan (' + runs[0].w + ' px) geniş değil');
  const rows = segRows(r.svg).filter((x) => !x.stub && !x.ret).sort((a, b) => a.mm - b.mm);
  deq(rows.map((x) => x.mm), [290, 450]);
  ok(rows[1].px > rows[0].px, 'bildirilen çizim genişliği boy sırasını izlemiyor');
});
t('boy sırası değişince çizim sırası da değişir (kırpma kalmadı)', () => {
  const r = HAssembly.build(twoBranchProject(450, 290));
  const runs = runsAtY(r.svg, 300).sort((a, b) => a.x1 - b.x1);
  eq(runs.length, 2, 'ana hatta iki koşu olmalı');
  ok(runs[0].w > runs[1].w + 20,
    'boylar takas edilince koşu genişlikleri dönmüyor: ' + runs[0].w + ' / ' + runs[1].w);
  /* Ortadaki konektör de kaymalı: 450 mm önce gelince dallanma noktası sağa gider. */
  const duz = symOf(HAssembly.build(twoBranchProject(290, 450)).svg, 'HUB');
  const ters = symOf(r.svg, 'HUB');
  ok(ters.rear > duz.rear + 20,
    'hat üstündeki konektör boy sırasıyla kaymıyor: ' + duz.rear + ' / ' + ters.rear);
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
  /* K0→K1→K2→K3 boyları karışık (300, 120, 500). K0'a iki halka uç eklenir;
   * ana hat kuralıyla gövde bunlardan UZUN olanından (900 mm, EK1) başlayıp
   * zincirin sonuna (K3) kadar gider — dört parçanın dördü de ana hatta
   * (baseY=300) çizilir ve ölçüme girer. Ara konektörler dik sapla asılı
   * olduğu için yatay koşuyu kesmezler.
   *
   * GÜNCELLENDİ (v2.12.0): eskiden kök K0 idi ve ana hatta yalnız 3 koşu
   * vardı; 900 mm'lik dal başka bir şeritte kalıyordu. Ölçüt aynı, kapsam
   * bir parça daha geniş. */
  const zincir = [300, 120, 500];
  const s = HSchema.createEmpty();
  const items = [];
  for (let i = 0; i < 4; i++) items.push(HSchema.addConnector(s, { refDes: 'K' + i, pinCount: 4 }));
  zincir.forEach((L, i) => {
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
  /* Ana hat: K3 (500) — K2 (120) — K1 (300) — K0 (900) — EK1 */
  const r = HAssembly.build(s);
  const runs = runsAtY(r.svg, 300).sort((a, b) => a.x1 - b.x1);
  eq(runs.length, 4, 'ana hatta 4 koşu olmalı');

  /* Hangi koşunun hangi boya ait olduğu ana hattın YÖNÜNE bağlıdır; eşleme
   * parçanın kendi bildiriminden (data-len / data-draw) yapılır. Bildirimin
   * çizilen geometriyle tuttuğu ayrıca doğrulanır — bildirim tek başına
   * kanıt sayılmaz. */
  const px = {};
  segRows(r.svg).filter((x) => !x.stub && !x.ret).forEach((x) => { px[x.mm] = x.px; });
  const lens = [900, 500, 300, 120, 60];
  lens.forEach((L) => ok(px[L] != null, L + ' mm parçası çizimde yok'));
  const yuvarla = (v) => Math.round(v * 10) / 10;
  deq(runs.map((x) => yuvarla(x.w)).sort((a, b) => a - b),
    [900, 500, 300, 120].map((L) => yuvarla(px[L])).sort((a, b) => a - b),
    'ana hat koşu genişlikleri bildirimle uyuşmuyor');

  ok(px[120] < px[300], '120 mm parça 300 mm parçadan uzun çizilmiş');
  ok(px[500] > px[300], '500 mm parça 300 mm parçadan kısa çizilmiş');
  ok(px[900] > px[500], '900 mm parça 500 mm parçadan kısa çizilmiş');
  checkMonotone(lens, lens.map((L) => px[L]), 'zincir koşu genişlikleri:');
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
  /* GÜNCELLENDİ (v2.12.0): eskiden sıra, dalların SEMBOL KONUMUNDAN okunuyordu
   * — bu yalnız hepsi aynı kökten çıkarken anlamlıydı. Yıldızın iki uzun dalı
   * artık gövdeyi kuruyor ve gövdenin SOL ucu solda başlıyor; konum sırası
   * doğal olarak farklı. Ölçüt yerleşimden bağımsız asıl garantiye çevrildi:
   * ÇİZİLEN GENİŞLİK (data-draw) gerçek boy (data-len) sırasını izler. */
  const rows = segRows(r.svg).filter((x) => !x.stub && !x.ret).sort((a, b) => a.mm - b.mm);
  eq(rows.length, 5, 'yıldızın beş dalı da ölçülendirilmeli');
  deq(rows.map((x) => x.mm), [0, 10, 50, 500, 5000]);
  for (let i = 1; i < rows.length; i++) {
    ok(rows[i].px > rows[i - 1].px, 'yıldız dallarında boy sırası bozuk: ' +
      JSON.stringify(rows.map((x) => x.mm + 'mm=' + x.px + 'px')));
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


/* Explicit saved routing and incomplete engineering input must remain visible. */
function routeFixture() {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J-A', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'J-B', pinCount: 2 });
  const n = HSchema.addNode(s, { refDes: 'BP-X', type: 'breakout' });
  const ra = { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id };
  const rb = { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id };
  const rn = { kind: 'node', refId: n.id };
  const w = HSchema.addWire(s, { endA: ra, endB: rb, route: [n.id], lengthMm: 999, lengthMode: 'segment' });
  return { s, a, b, n, ra, rb, rn, w };
}
t('Kayıtlı ara güzergâh noktası atlanmaz; tel toplamı parçalara kopyalanmaz', () => {
  const f = routeFixture(), g = HAssembly.buildGraph(f.s);
  eq(Object.keys(g.edges).length, 2);
  ok(g.nodes.includes('node:' + f.n.id));
  Object.values(g.edges).forEach(e => { eq(e.lengthMm, 0); eq(e.known, false); });
  const r = HAssembly.build(f.s);
  ok(r.svg.includes('BP-X')); ok(r.svg.includes('Hesaplanamadı')); ok(!r.svg.includes('999 mm'));
  ok(r.warnings.length > 0);
});
t('Parça boyu ve kılıfı montaj çizimine girer, eski tel önbelleği kullanılmaz', () => {
  const f = routeFixture();
  HSchema.addSegment(f.s, { fromRef: f.ra, toRef: f.rn, lengthMm: 120, sleeveType: 'braid' });
  HSchema.addSegment(f.s, { fromRef: f.rn, toRef: f.rb, lengthMm: 230 });
  const r = HAssembly.build(f.s);
  const g = HAssembly.buildGraph(f.s);
  deq(Object.values(g.edges).map(e => e.lengthMm).sort((a,b) => a-b), [120,230]);
  ok(r.svg.includes('350 mm')); ok(r.svg.includes('as-cover-braid')); ok(!r.svg.includes('999 mm'));
  eq(r.warnings.length, 0);
});
function siblingWire(f, route) {
  return HSchema.addWire(f.s, {
    endA: { ...f.ra, pinId: HSchema.signalPins(f.a)[1].id },
    endB: { ...f.rb, pinId: HSchema.signalPins(f.b)[1].id },
    route
  });
}

function sharedCoverMarks(svg) {
  return [...svg.matchAll(/class="as-shared-cover" data-cover-groups="([^"]+)" data-cover-a="([^"]+)" data-cover-b="([^"]+)" data-cover-scope="([^"]+)"/g)]
    .map((m) => [m[1], [m[2], m[3]].sort().join('–'), m[4]]).sort((a, b) => a[1].localeCompare(b[1]));
}

t('Kaplamasız demet adı yalnız iki damarın ortak güzergâhında okunur', () => {
  const f = routeFixture();
  const sibling = siblingWire(f, [f.n.id]);
  HSchema.addWireGroup(f.s, { type: 'bundle', refDes: 'DM7', wireIds: [f.w.id, sibling.id] });
  const r = HAssembly.build(f.s);
  eq((r.svg.match(/DM7 demet/g) || []).length, 2);
  eq(sharedCoverMarks(r.svg).length, 0);
});

t('Ortak makaron her ortak parça üzerinde tek katman ve kılavuz girdisi üretir', () => {
  const f = routeFixture();
  const sibling = siblingWire(f, [f.n.id]);
  HSchema.addSegment(f.s, { fromRef: f.ra, toRef: f.rn, lengthMm: 123 });
  HSchema.addSegment(f.s, { fromRef: f.rn, toRef: f.rb, lengthMm: 367 });
  const g = HSchema.addWireGroup(f.s, { type: 'bundle', refDes: 'DM7', wireIds: [f.w.id, sibling.id] });
  g.sleeveType = 'heatshrink';
  const before = JSON.stringify(f.s);
  const r = HAssembly.build(f.s);
  deq(sharedCoverMarks(r.svg), [['DM7', 'BP-X–J-A', 'full'], ['DM7', 'BP-X–J-B', 'full']]);
  ok(r.svg.includes('DM7 ortak kaplama'));
  eq((r.svg.match(/as-shared-cover-fill/g) || []).length, 2);
  eq((r.svg.match(/as-cover-line/g) || []).length, 4);
  eq((HAssembly.buildCoveringGuide(f.s).match(/ISIYLA DARALAN MAKARON/g) || []).length, 1);
  eq(JSON.stringify(f.s), before);
  eq(r.warnings.length, 0);
});

t('Grup ve ayrı parça kılıfı aynı kenarda farklı anlamlarla gösterilir', () => {
  const f = routeFixture();
  const sibling = siblingWire(f, [f.n.id]);
  const g = HSchema.addWireGroup(f.s, { type: 'bundle', refDes: 'DM7', wireIds: [f.w.id, sibling.id] });
  g.sleeveType = 'heatshrink';
  HSchema.addSegment(f.s, { fromRef: f.ra, toRef: f.rn, lengthMm: 123, sleeveType: 'braid' });
  HSchema.addSegment(f.s, { fromRef: f.rn, toRef: f.rb, lengthMm: 367 });
  const third = HSchema.addConnector(f.s, { refDes: 'J-C', pinCount: 1 });
  const rc = { kind: 'connector', refId: third.id, pinId: HSchema.signalPins(third)[0].id };
  HSchema.addWire(f.s, { endA: f.ra, endB: rc, route: [f.n.id], lengthMm: 290 });
  HSchema.addSegment(f.s, { fromRef: f.rn, toRef: rc, lengthMm: 220 });
  const r = HAssembly.build(f.s);
  deq(sharedCoverMarks(r.svg), [['DM7', 'BP-X–J-A', 'marked'], ['DM7', 'BP-X–J-B', 'full']]);
  ok(r.svg.includes('DM7 (2/3 damar) ortak kaplama'));
  ok(r.svg.includes('as-cover-braid'));
});

t('Ortak yolu çizilemeyen demet, ilgisiz hatlara kılıf eklemez ve belge dilinde uyarır', () => {
  const f = routeFixture();
  const sibling = siblingWire(f, []);
  const g = HSchema.addWireGroup(f.s, { type: 'bundle', refDes: 'DM7', wireIds: [f.w.id, sibling.id] });
  g.sleeveType = 'braid';
  const r = HAssembly.build(f.s, { lang: 'en' });
  eq(sharedCoverMarks(r.svg).length, 0);
  ok(r.warnings.some((message) => message.includes('DM7') && message.includes('no recorded route segment in common')));
  ok(!HAssembly.buildCoveringGuide(f.s, { lang: 'en' }).includes('BRAIDED SLEEVING'));
});

t('Ölçülmemiş ortak parçada örgü çizilir, kaplama boyu için uyarı verilir', () => {
  const f = routeFixture();
  const sibling = siblingWire(f, [f.n.id]);
  const g = HSchema.addWireGroup(f.s, { type: 'bundle', refDes: 'DM7', wireIds: [f.w.id, sibling.id] });
  g.sleeveType = 'braid';
  const r = HAssembly.build(f.s, { lang: 'en', trace: true });
  ok(r.svg.includes('DM7 shared covering'));
  ok(/<g class="as-shared-cover"[^>]+>.*?class="as-cover-braid"/.test(r.svg));
  ok(r.warnings.some((message) => message.includes('DM7') && message.includes('measurements')));
  ok(!(r.svg.match(/<path[^>]*class="as-shared-cover-[^>]*>/g) || []).some((path) => path.includes('data-segment-key')));
});

t('Açıkça girilmiş 0 mm parça, telin eski boyuyla doldurulmaz', () => {
  const f = routeFixture(); f.w.route = []; f.w.lengthMode = 'manual';
  HSchema.addSegment(f.s, { fromRef: f.ra, toRef: f.rb, lengthMm: 0 });
  const r = HAssembly.build(f.s); ok(r.svg.includes('Boy eksik')); ok(!r.svg.includes('999 mm'));
});
t('Bir demetteki farklı tel boyları kesin demet boyu gibi sunulmaz', () => {
  const f = routeFixture(); f.w.route = []; f.w.lengthMode = 'manual'; f.w.lengthMm = 120;
  HSchema.addWire(f.s, { endA: f.ra, endB: f.rb, lengthMm: 170 });
  const r = HAssembly.build(f.s);
  ok(r.svg.includes('En uzun tel: 170 mm')); ok(r.svg.includes('Hesaplanamadı'));
  ok(r.warnings.some(w => w.includes('farklı tel uzunlukları')));
});
t('Tek bir telin eksik boyu, başka telin boyuyla gizlenmez', () => {
  const f = routeFixture(); f.w.route = []; f.w.lengthMode = 'manual'; f.w.lengthMm = 120;
  HSchema.addWire(f.s, { endA: f.ra, endB: f.rb, lengthMm: 0 });
  const r = HAssembly.build(f.s); ok(r.svg.includes('Boy eksik')); ok(r.svg.includes('Hesaplanamadı'));
});
t('Montaj görünümü projeyi ve eksik dizileri değiştirmez', () => {
  const f = routeFixture(); delete f.s.segments;
  const before = JSON.stringify(f.s);
  HAssembly.build(f.s); eq(JSON.stringify(f.s), before);
});
t('Güzergâh toplamları konektör yüzleri arasına ölçü oku olarak çizilmez', () => {
  const r = HAssembly.build(HDemo.build());
  ok(r.svg.includes('KESİM BOYU DEĞİLDİR')); ok(!r.svg.includes('class="as-dim"'));
  ok(r.svg.includes('as-route-total'));
});
t('Uzun açıklama montajı gereksiz büyütmez ve tam metin korunur', () => {
  const f = routeFixture(); f.w.route = []; f.w.lengthMode = 'manual';
  const short = HAssembly.build(f.s);
  f.a.name = 'GENİŞ KONEKTÖR '.repeat(50).trim(); f.b.name = 'UZUN PARÇA '.repeat(50).trim();
  const r = HAssembly.build(f.s);
  ok(r.diagramBounds.width < short.diagramBounds.width + 350, 'uzun metin çizimi yatayda gereksiz büyüttü');
  ok(r.svg.includes('<title>' + f.b.name + '</title>'), 'tam açıklama çizime eklenmedi');
  ok(r.labels.some((x) => x.text.includes(f.a.name)), 'balon listesinde tam açıklama yok');
  deq(symbolsOf(r.svg), symbolsOf(short.svg));
});
t('Montajın çizim sınırı notları ve güzergâh toplamı kuşağını dışarıda bırakır', () => {
  const r = HAssembly.build(HDemo.build());
  const firstNote = Number(/<text[^>]*y="([^"]+)" class="as-note as-doc-note"/.exec(r.svg)[1]);
  const firstTotal = Number(/<text[^>]*y="([^"]+)" class="as-route-total"/.exec(r.svg)[1]);
  ok(/<g class="as-diagram-content">/.test(r.svg), 'çizim grubu eksik');
  ok(r.diagramBounds.width > 0 && r.diagramBounds.height > 0, 'geçersiz çizim sınırı');
  ok(r.diagramBounds.y + r.diagramBounds.height < Math.min(firstNote, firstTotal), 'belge notları odak alanına girdi');
  eq(HAssembly.build(HSchema.createEmpty()).diagramBounds, null);
});
t('Ayrı uzun dal grubu önceki özetin ve sembollerin üzerine çıkmaz', () => {
  const f = routeFixture(); f.w.route = []; f.w.lengthMode = 'manual';
  let previous = f.b;
  for (const name of ['J-C', 'J-D']) {
    const c = HSchema.addConnector(f.s, { refDes: name, pinCount: 2 });
    HSchema.addWire(f.s, {
      endA: { kind: 'connector', refId: previous.id, pinId: HSchema.signalPins(previous)[1].id },
      endB: { kind: 'connector', refId: c.id, pinId: HSchema.signalPins(c)[0].id }, lengthMm: 120
    });
    previous = c;
  }
  const center = HSchema.addConnector(f.s, { refDes: 'K0', pinCount: 14 });
  const centerPins = HSchema.signalPins(center);
  for (let i = 0; i < 14; i++) {
    const c = HSchema.addConnector(f.s, { refDes: 'K' + (i + 1), pinCount: 1 });
    HSchema.addWire(f.s, {
      endA: { kind: 'connector', refId: center.id, pinId: centerPins[i].id },
      endB: { kind: 'connector', refId: c.id, pinId: HSchema.signalPins(c)[0].id }, lengthMm: 120
    });
  }
  const svg = HAssembly.build(f.s).svg;
  const above = Math.max(...[...svg.matchAll(/<text[^>]*y="([^"]+)" class="as-route-total">J-[^<]+/g)].map(x => Number(x[1])));
  const secondTop = Math.min(...symbolsOf(svg).filter(x => /^K/.test(x.ref)).map(x => x.y));
  ok(Number.isFinite(above) && Number.isFinite(secondTop), 'deneme demetlerinin geometrisi bulunamadı');
  ok(secondTop > above + 40, 'ayrı demetler arası dikey boşluk kayboldu');
});
t('Dil değişikliği aynı örnekte J3 ve SP1 çizim geometrisini değiştirmez', () => {
  const s=HDemo.build(), a=HAssembly.build(s), b=HAssembly.build(s,{lang:'en'});
  deq(symbolsOf(a.svg), symbolsOf(b.svg));
  const returnPath = (svg) => (svg.match(/<path[^>]+data-ret="1"[^>]*>/g)||[])
    .find(x=>x.includes('data-a="J1"')&&x.includes('data-b="SP1"'));
  eq(returnPath(a.svg),returnPath(b.svg));
});
t('Büküm notu gerçek adımın sembolden ölçülemeyeceğini açıklar', () => {
  const s = HDemo.build(), r = HAssembly.build(s);
  ok(r.svg.includes('gerçek büküm adımı değildir'));
  ok(!r.svg.includes('büküm adımı parça etiketindedir'));
});


t('Montajda konektörler yatay kalır; J3 sağa bakar ve kablo arkadan girer', () => {
  const svg=HAssembly.build(HDemo.build()).svg;
  symbolsOf(svg).forEach(s=>eq(s.axis,'h',s.ref+' dik çevrilmiş'));
  const j3=symOf(svg,'J3');ok(j3.face>j3.rear,'J3 sağa bakmıyor');
  checkRearOnly(svg,'J3',1);deq(faceViolations(svg),[]);
});
t('J1–SP1 hattı ana demeti alttan dolaşmaz; SP1 sağ ucuna üstten gelir', () => {
  const svg=HAssembly.build(HDemo.build()).svg;
  const tag=(svg.match(/<path[^>]+data-ret="1"[^>]*>/g)||[])
    .find(t=>t.includes('data-a="J1"')&&t.includes('data-b="SP1"'));
  ok(tag,'J1–SP1 gerçek parçası çizilmedi');
  const points=HAssembly.routePoints(/d="([^"]+)"/.exec(tag)[1]);
  const sp=/<g class="as-part" data-ref="SP1"[^>]*data-out="([^"]+)"[^>]*data-y="([^"]+)"/.exec(svg);
  const x=Number(sp[1]),y=Number(sp[2]),last=points[points.length-1],before=points[points.length-2];
  ok(Math.abs(last.x-x)<0.1&&Math.abs(last.y-y)<0.1,'SP1 sağ uç bağlantısı kopuk');
  ok(before.y<y,'SP1 alttan bağlanıyor');ok(points.every(p=>p.y<=y+0.1),'ana demetin altından dolaşıyor');
});
t('Örnek projede çevrim hatları sıfır kesişmeli adaylardan seçilir', () => {
  const svg=HAssembly.build(HDemo.build()).svg;
  const tags=svg.match(/<path[^>]+data-ret="1"[^>]*>/g)||[];
  eq(tags.length,3);tags.forEach(t=>ok(t.includes('data-crossings="0"'),'kesişmeli aday seçildi: '+t));
});
t('Yol seçimi engelli alt taraf yerine açık üst tarafı kullanır ve uçları korur', () => {
  const a={x:0,y:0,side:0},b={x:200,y:0,side:0};
  const box={x1:-100,y1:20,x2:300,y2:200};
  const r=HAssembly.planReturnRoute(a,b,[],[box],{top:-20,bottom:200});
  const points=HAssembly.routePoints(r.d);
  ok(r.y<0);eq(r.hits,0);eq(r.crosses,0);
  deq(points[0],{x:0,y:0});deq(points[points.length-1],{x:200,y:0});
  ok(points.every(p=>!(p.x>box.x1&&p.x<box.x2&&p.y>box.y1&&p.y<box.y2)),'yol sembolün içinden geçiyor');
});


console.log('\n=== Elle montaj yerleşimi ===');

function placementOf(svg, key) {
  const tags = [...svg.matchAll(/<g class="as-(?:sym|part)"[^>]*data-assembly-key="([^"]+)"[^>]*data-assembly-x="([^"]+)"[^>]*data-assembly-y="([^"]+)"[^>]*>/g)];
  const item = tags.find((tag) => tag[1] === key);
  ok(item, 'Montaj düzenleme konumu yok: ' + key);
  return { x: Number(item[2]), y: Number(item[3]) };
}

function tracedPaths(svg, key) {
  return [...svg.matchAll(/<path d="([^"]+)" class="(?:as-wire|as-bundle-edge)"[^>]*data-segment-key="([^"]+)"[^>]*>/g)]
    .filter((tag) => tag[2] === key).map((tag) => HAssembly.routePoints(tag[1]));
}

t('Elle taşıma tek çizim konumunu değiştirir; kablo ve Blok Şema ölçüsü sabit kalır', () => {
  const f = routeFixture();
  const node = 'node:' + f.n.id;
  const connector = 'connector:' + f.b.id;
  const automatic = HAssembly.build(f.s, { editable: true }).svg;
  const orig = placementOf(automatic, node);
  const beforeModel = JSON.stringify({ nodes: f.s.nodes, connectors: f.s.connectors, wires: f.s.wires });
  const dest = { x: orig.x + 40, y: orig.y - 166 };
  HSchema.setAssemblyPosition(f.s, node, dest);
  const updated = HAssembly.build(f.s, { editable: true }).svg;
  deq(placementOf(updated, node), dest);
  deq(placementOf(updated, connector), placementOf(automatic, connector));
  eq(JSON.stringify({ nodes: f.s.nodes, connectors: f.s.connectors, wires: f.s.wires }), beforeModel);
  ok(!HAssembly.build(f.s).svg.includes('data-assembly-key='));
  ok(HAssembly.build(f.s).svg !== HAssembly.build(HMigrate.migrate({ ...f.s, assemblyLayout: {} })).svg);
});

t('Sola geçen sağ konektör kopmadan arka ucuna bağlanır', () => {
  const f = routeFixture();
  f.w.route = [];
  f.w.lengthMode = 'manual';
  f.w.lengthMm = 255;
  const svg0 = HAssembly.build(f.s, { editable: true }).svg;
  const left = placementOf(svg0, 'connector:' + f.a.id);
  HSchema.setAssemblyPosition(f.s, 'connector:' + f.b.id, { x: left.x - 310, y: left.y });
  const res = HAssembly.build(f.s, { editable: true, trace: true });
  const a = symOf(res.svg, f.a.refDes);
  const b = symOf(res.svg, f.b.refDes);
  const paths = tracedPaths(res.svg, HSchema.segmentPairKey(f.ra, f.rb));
  eq(paths.length, 1);
  deq(paths[0][0], { x: a.rear, y: a.rearY });
  deq(paths[0].at(-1), { x: b.rear, y: b.rearY });
  ok(paths[0][1].x > a.rear && paths[0].at(-2).x < b.rear, 'bağlı yüzlerin arkasındaki kısa demet yok');
  ok(a.face < a.rear && b.face > b.rear, 'konektörün yönelimi oynadı');
  ok(res.svg.includes('255 mm · 1 damar'));
  ok(!res.svg.includes('NaN'));
});

t('Yukarı taşınan hat düğümü tüm kayıtlı kenarları ve desenleri korur', () => {
  const f = routeFixture();
  const s1 = HSchema.addSegment(f.s, { fromRef: f.ra, toRef: f.rn, lengthMm: 100, sleeveType: 'tape' });
  const s2 = HSchema.addSegment(f.s, { fromRef: f.rn, toRef: f.rb, lengthMm: 140, sleeveType: 'braid' });
  const initial = HAssembly.build(f.s, { editable: true });
  const p = placementOf(initial.svg, 'node:' + f.n.id);
  HSchema.setAssemblyPosition(f.s, 'node:' + f.n.id, { x: p.x, y: p.y - 600 });
  const r = HAssembly.build(f.s, { editable: true, trace: true });
  for (const [segment, len] of [[s1, 100], [s2, 140]]) {
    const points = tracedPaths(r.svg, HSchema.segmentKey(segment)).flat();
    ok(points.some((q) => Math.abs(q.y - (p.y - 600)) < 0.1 && Math.abs(q.x - p.x) < 24), 'hattın ucu taşınan düğümde değil');
    ok(r.svg.includes(len + ' mm · 1 damar'));
  }
  ok(r.svg.includes('class="as-cover-braid"') && r.svg.includes('class="as-cover-rib"'));
  ok(r.diagramBounds.y < initial.diagramBounds.y, 'yerleşim sayfa sınırını genişletmedi');
  const restored = HMigrate.migrate(JSON.parse(JSON.stringify(f.s)));
  eq(HAssembly.build(f.s).svg, HAssembly.build(restored).svg, 'kaydet/aç çizim koordinatlarını değiştirdi');
  HSchema.resetAssemblyPositions(restored);
  eq(HAssembly.build(restored,{ editable: true }).svg, initial.svg, 'otomatik düzen ilk konumlara dönmedi');
});

t('Ayrı demetlere de uygulanan mutlak konum ve çakışma uyarısı', () => {
  const f = routeFixture();
  const c = HSchema.addConnector(f.s, { refDes: 'K1', pinCount: 1 });
  const d = HSchema.addConnector(f.s, { refDes: 'K2', pinCount: 1 });
  HSchema.addWire(f.s, {
    endA: { kind: 'connector', refId: c.id, pinId: HSchema.signalPins(c)[0].id },
    endB: { kind: 'connector', refId: d.id, pinId: HSchema.signalPins(d)[0].id }, lengthMm: 250
  });
  const svg = HAssembly.build(f.s, { editable: true }).svg;
  const locA = placementOf(svg, 'connector:' + f.a.id);
  const locB = placementOf(svg, 'connector:' + f.b.id);
  HSchema.setAssemblyPosition(f.s, 'connector:' + c.id, locA);
  HSchema.setAssemblyPosition(f.s, 'connector:' + d.id, { x: locB.x + 10, y: locB.y + 840 });
  const r = HAssembly.build(f.s, { editable: true });
  deq(placementOf(r.svg, 'connector:' + c.id), locA);
  deq(placementOf(r.svg, 'connector:' + d.id), { x: locB.x + 10, y: locB.y + 840 });
  // En az bir uç aynı yerdeki sembolün gövdesine oturur.
  ok(r.warnings.some((warning) => warning.includes('üst üste') && warning.includes('K1')), 'çakışma görünmedi');
});

t('Uzak elle konumlarda kılıf taraması SVG boyunu sınırlı tutar', () => {
  const f = routeFixture();
  const seg = HSchema.addSegment(f.s, { fromRef: f.ra, toRef: f.rn, lengthMm: 100, sleeveType: 'braid' });
  HSchema.setAssemblyPosition(f.s, 'connector:' + f.a.id, { x: -800000, y: 300 });
  const r = HAssembly.build(f.s, { trace: true });
  ok(tracedPaths(r.svg, HSchema.segmentKey(seg)).length);
  ok(r.svg.includes('class="as-cover-braid"'));
  ok(r.svg.length < 85000, 'uzun kılıf taraması SVG boyunu aşırı büyüttü: ' + r.svg.length);
});

t('Konektör başlangıcı ters seçildiğinde fiziksel güzergâh yönü ters çevrilir', () => {
  const f = routeFixture();
  HSchema.addSegment(f.s, { fromRef: f.ra, toRef: f.rn, lengthMm: 100 });
  HSchema.addSegment(f.s, { fromRef: f.rn, toRef: f.rb, lengthMm: 140 });
  const a = 'connector:' + f.a.id;
  const b = 'connector:' + f.b.id;
  const start = HAssembly.build(f.s);
  eq(start.startKey, a);
  deq(start.startOptions.map((item) => item.key).sort(), [a, b].sort());
  HSchema.setAssemblyStart(f.s, b);
  const drawing = HAssembly.build(f.s, { editable: true });
  eq(drawing.startKey, b);
  ok(drawing.svg.includes('J-B → BP-X → J-A : 240 mm'));
  ok(!drawing.svg.includes('J-A → BP-X → J-B : 240 mm'));
  ok(placementOf(drawing.svg, b).x < placementOf(drawing.svg, a).x);
});

t('Dört yüz yönü de kabloyu gerçek arka noktaya bağlar', () => {
  const f = routeFixture();
  f.w.route = [];
  f.w.lengthMode = 'manual';
  f.w.lengthMm = 255;
  const a = 'connector:' + f.a.id;
  const b = 'connector:' + f.b.id;
  const edge = HSchema.segmentPairKey(f.ra, f.rb);
  for (const [faceA, faceB] of [['up', 'left'], ['right', 'down']]) {
    HSchema.setAssemblyDirection(f.s, a, faceA);
    HSchema.setAssemblyDirection(f.s, b, faceB);
    const result = HAssembly.build(f.s, { editable: true, trace: true });
    const source = symOf(result.svg, f.a.refDes);
    const last = symOf(result.svg, f.b.refDes);
    const paths = tracedPaths(result.svg, edge);
    eq(paths.length, 1);
    const p = paths[0];
    deq(p[0], { x: source.rear, y: source.rearY });
    deq(p.at(-1), { x: last.rear, y: last.rearY });
    const leadOf = (sym, point) => sym.axis === 'v'
      ? (point.y - sym.rearY) * Math.sign(sym.rearY - sym.faceY)
      : (point.x - sym.rear) * Math.sign(sym.rear - sym.face);
    ok(leadOf(source, p[1]) > 0, faceA + ' arka çıkış yönü hatalı');
    ok(leadOf(last, p.at(-2)) > 0, faceB + ' arka giriş yönü hatalı');
    if (faceB === 'left') ok(result.svg.includes('text-anchor="end" class="as-conn-ref">J-B'));
    ok(!result.svg.includes('class="as-note">J-A</text>'), 'konektör etiketi yineleniyor');
    ok(!result.warnings.some((warning) => warning.includes('sembol üzerinden')));
    ok(result.svg.includes('J-A → J-B : 255 mm'));
  }
});

t('Dört çizim koridoru yalnız görünümü değiştirir ve seçilen taraftan geçer', () => {
  const f = routeFixture();
  f.w.route = [];
  f.w.lengthMode = 'manual';
  f.w.lengthMm = 255;
  const edge = HSchema.segmentPairKey(f.ra, f.rb);
  const original = JSON.stringify({ wires: f.s.wires, segments: f.s.segments });
  for (const corridor of ['upper', 'lower', 'left', 'right']) {
    HSchema.setAssemblyRoute(f.s, edge, corridor);
    const result = HAssembly.build(f.s, { editable: true, trace: true });
    ok(result.routeOptions.some((route) => route.key === edge));
    ok(result.svg.includes('data-route-corridor="' + corridor + '"'), result.warnings.join('\n'));
    const [p] = tracedPaths(result.svg, edge);
    const axis = corridor === 'upper' || corridor === 'lower' ? 'y' : 'x';
    const sign = corridor === 'upper' || corridor === 'left' ? -1 : 1;
    ok(Math.max(...p.map((point) => sign * point[axis])) >
      Math.max(sign * p[0][axis], sign * p.at(-1)[axis]) + 20, corridor + ' koridoru çizime yansımadı');
    ok(result.svg.includes('J-A → J-B : 255 mm'));
    ok(!result.warnings.some((warning) => warning.includes('sembol üzerinden')));
  }
  eq(JSON.stringify({ wires: f.s.wires, segments: f.s.segments }), original);
});

t('Dengeli şeritler simetriktir ve elle sabitlenmiş nokta korunur', () => {
  const s = HSchema.createEmpty();
  const connector = HSchema.addConnector(s, { refDes: 'J1', pinCount: 5 });
  const root = 'connector:' + connector.id;
  const ends = HSchema.signalPins(connector).map((pin, i) => {
    const terminal = HSchema.addTerminal(s, { refDes: 'E' + (i + 1), type: 'loose' });
    const endA = { kind: 'terminal', refId: terminal.id };
    const endB = { kind: 'connector', refId: connector.id, pinId: pin.id };
    HSchema.addWire(s, { endA, endB, lengthMm: 200 });
    return 'terminal:' + terminal.id;
  });
  HSchema.setAssemblyStrategy(s, 'balanced');
  const first = HAssembly.build(s, { editable: true });
  eq(first.startKey, root);
  const center = placementOf(first.svg, root).y;
  const coords = ends.map((key) => placementOf(first.svg, key)).sort((a, b) => a.y - b.y);
  for (let i = 0; i < coords.length; i++) {
    eq(coords[i].x, coords[0].x);
    eq(coords[i].y + coords[coords.length - 1 - i].y, 2 * center);
  }
  const pos = { x: coords[0].x + 80, y: coords[0].y - 100 };
  HSchema.setAssemblyPosition(s, ends[0], pos);
  HSchema.setAssemblyStrategy(s, 'classic');
  HSchema.setAssemblyStrategy(s, 'balanced');
  deq(placementOf(HAssembly.build(s, { editable: true }).svg, ends[0]), pos);
});

function fanoutFixture() {
  const state = HSchema.createEmpty();
  const connector = HSchema.addConnector(state, { refDes: 'J1', pinCount: 5 });
  const connectorKey = 'connector:' + connector.id;
  const wires = HSchema.signalPins(connector).map((pin, index) => {
    const terminal = HSchema.addTerminal(state, { refDes: 'E' + (index + 1), type: 'loose' });
    const from = { kind: 'connector', refId: connector.id, pinId: pin.id };
    const to = { kind: 'terminal', refId: terminal.id };
    return HSchema.addWire(state, index % 2 === 0
      ? { endA: to, endB: from, lengthMm: 300 }
      : { endA: from, endB: to, lengthMm: 300 });
  });
  const group = HSchema.addWireGroup(state, {
    type: 'bundle', refDes: 'DM1', wireIds: wires.map((wire) => wire.id), sleeveType: 'heatshrink'
  });
  return { state, connectorKey, group, wires, junctionKey: 'fanout:' + group.id };
}

function fanoutTraceAttrs(svg) {
  return [...svg.matchAll(/<path[^>]* data-fanout-keys="([^"]*)"[^>]* data-fanout-order="([^"]*)"[^>]*>/g)]
    .map((match) => ({
      keys: JSON.parse(match[1].replace(/&quot;/g, '"')), order: match[2]
    }));
}

console.log('\n=== Ortak kaplamalı beş serbest uç ===');

t('Bir konektör ve beş serbest uçta tek ortak gövde ve beş gerçek güzergâh kalır', () => {
  const { state, connectorKey, junctionKey, wires } = fanoutFixture();
  const original = JSON.stringify(state);
  const drawing = HAssembly.build(state, { editable: true, trace: true });
  const g = HAssembly.buildGraph(state);
  const keys = wires.map((wire) => HSchema.segmentPairKey(wire.endA, wire.endB)).sort();

  eq(Object.values(g.edges).filter((edge) => edge.fanoutTrunk).length, 1);
  eq(Object.values(g.edges).filter((edge) => edge.fanoutLeg).length, 5);
  deq(Object.keys(g.physical.edges).sort(), keys);
  ok(Object.values(g.physical.edges).every((edge) => edge.lengthMm === 300));
  eq((drawing.svg.match(/class="as-shared-cover"/g) || []).length, 1);
  ok(drawing.svg.includes('class="as-fanout-junction"'));
  ok(placementOf(drawing.svg, junctionKey).x > placementOf(drawing.svg, connectorKey).x);
  ok(drawing.warnings.some((warning) => /DM1.*[Kk]aplama boyu/.test(warning)));
  const totals = [...drawing.svg.matchAll(/class="as-route-total">([^<]+)</g)].map((match) => match[1]);
  eq(totals.length, 5);
  for (let end = 1; end <= 5; end++) {
    ok(totals.some((text) => new RegExp('^J1 → E' + end + '\\s*:\\s*300 mm$').test(text)),
      'yanlış güzergâh: ' + totals.join(', '));
  }
  const trace = fanoutTraceAttrs(drawing.svg);
  ok(trace.some((fragment) => fragment.order === '0'));
  ok(trace.filter((fragment) => fragment.order === '0').every((fragment) =>
    JSON.stringify(fragment.keys.sort()) === JSON.stringify(keys)));
  deq([...new Set(trace.filter((fragment) => fragment.order === '1').flatMap((fragment) => fragment.keys))].sort(), keys);
  const terminalOrder = new Map(state.terminals.map((terminal) =>
    [terminal.refDes, placementOf(drawing.svg, 'terminal:' + terminal.id).y]));
  for (let end = 1; end < 5; end++) {
    ok(terminalOrder.get('E' + end) < terminalOrder.get('E' + (end + 1)), 'uç sıralaması karışık');
  }
  const terminalYs = [...drawing.svg.matchAll(/data-assembly-key="terminal:[^"]*" data-assembly-x="[^"]*" data-assembly-y="([^"]*)"/g)]
    .map((match) => +match[1]).sort((a, b) => a - b);
  eq(terminalYs.length, 5);
  deq(terminalYs.map((y) => y - terminalYs[2]), [terminalYs[0] - terminalYs[2], terminalYs[1] - terminalYs[2], 0,
    terminalYs[2] - terminalYs[1], terminalYs[2] - terminalYs[0]], 'eşit boylu kollar simetrik dağıtılmadı');
  eq(JSON.stringify(state), original);
});

t('Ortak makaron boyu fiziksel kablo toplamlarına eklenmez ve PDF verisi etkileşim içermez', () => {
  const { state, group } = fanoutFixture();
  group.fanoutLengthMm = 160;
  const drawing = HAssembly.build(state, { lang: 'en' });
  ok(drawing.svg.includes('shared covering length 160 mm'));
  eq((drawing.svg.match(/class="as-route-total">J1 → E\d\s*:\s*300 mm</g) || []).length, 5);
  ok(!drawing.svg.includes('data-fanout-keys=') && !drawing.svg.includes('data-assembly-key='));
  ok(!drawing.warnings.some((warning) => /enter the shared covering length/i.test(warning)));
  ok(HAssembly.buildCoveringGuide(state, { lang: 'en' }).includes('HEAT SHRINK TUBE'));
});

t('Konektörle taşınan ortak gövde, ayrı sabitlenmiş ayrılma noktasını korur', () => {
  const { state, connectorKey, junctionKey } = fanoutFixture();
  const initial = HAssembly.build(state, { editable: true }).svg;
  const source = placementOf(initial, connectorKey);
  const junction = placementOf(initial, junctionKey);
  HSchema.setAssemblyPosition(state, connectorKey, { x: source.x + 23, y: source.y + 61 });
  const moved = HAssembly.build(state, { editable: true });
  deq(placementOf(moved.svg, junctionKey), { x: junction.x + 23, y: junction.y + 61 });
  const pinned = { x: junction.x + 49, y: junction.y - 35 };
  HSchema.setAssemblyPosition(state, junctionKey, pinned);
  const rerouted = HAssembly.build(state, { editable: true, trace: true });
  deq(placementOf(rerouted.svg, junctionKey), pinned);
  eq((rerouted.svg.match(/class="as-shared-cover"/g) || []).length, 1);
  eq(new Set(fanoutTraceAttrs(rerouted.svg).filter((fragment) => fragment.order === '1')
    .flatMap((fragment) => fragment.keys)).size, 5);
  const migrated = HMigrate.migrate(JSON.parse(JSON.stringify(state)));
  deq(placementOf(HAssembly.build(migrated, { editable: true }).svg, junctionKey), pinned);
});

t('Çakışan demet çıkışlarında kaplamalı demet seçilir ve diğer demet belirtilir', () => {
  const { state, group, wires } = fanoutFixture();
  delete group.sleeveType;
  const smaller = HSchema.addWireGroup(state, {
    type: 'bundle', refDes: 'DM2', wireIds: wires.slice(0, 3).map((wire) => wire.id), sleeveType: 'braid'
  });
  const first = HAssembly.build(state, { lang: 'en' });
  ok(first.warnings.some((warning) => warning.includes('DM1 · The shared exit overlaps DM2')));
  ok(first.svg.includes('Some overlapping bundle trunks could not be drawn'));
  eq((first.svg.match(/class="as-shared-cover"/g) || []).length, 1);
  eq((first.svg.match(/class="as-route-total">J1 → E\d\s*:\s*300 mm</g) || []).length, 5);

  group.sleeveType = 'heatshrink';
  state.wireGroups.reverse();
  const largerCovered = HAssembly.buildGraph(state);
  deq(Object.keys(largerCovered.fanouts), ['fanout:' + group.id]);
  deq(largerCovered.fanoutConflicts.get('fanout:' + smaller.id), [group.refDes]);
  const guide = HAssembly.buildCoveringGuide(state, { lang: 'en' });
  ok(guide.includes('HEAT SHRINK TUBE') && !guide.includes('BRAIDED SLEEVING'));
});

t('Konektör çevrilip taşınınca açık taraftaki beş kol ayrı eğrilerde kalır', () => {
  const { state, connectorKey } = fanoutFixture();
  const initial = HAssembly.build(state, { editable: true }).svg;
  const source = placementOf(initial, connectorKey);
  HSchema.setAssemblyPosition(state, connectorKey, { x: source.x + 70, y: source.y - 115 });
  HSchema.setAssemblyDirection(state, connectorKey, 'right');
  const drawing = HAssembly.build(state, { trace: true });
  const curves = [...drawing.svg.matchAll(/<path d="([^"]* C [^"]*)"[^>]* data-fanout-order="1"[^>]*>/g)];
  eq(curves.length, 5, 'açık koridordaki fanout kolları ayrı ayrı eğilmedi');
  for (const curve of curves) {
    ok(!curve[1].includes(' Q '), 'kol gereksiz dik dönüş yapıyor');
  }
  eq((drawing.svg.match(/class="as-shared-cover"/g) || []).length, 1);
});

t('Güzergâh yönü eş dal ayrıntılarını çoğaltmaz ve ara nokta farklıysa dal ayrılır', () => {
  const { state, wires } = fanoutFixture();
  const first = wires[0];
  const sibling = HSchema.addWire(state, { endA: first.endB, endB: first.endA, lengthMm: 300 });
  const via = HSchema.addNode(state, { type: 'breakout', refDes: 'BP-QA' });
  const indirect = HSchema.addWire(state, { endA: first.endB, endB: first.endA,
    route: [via.id], lengthMm: 400 });
  const details = HAssembly.branchDetails(state, 'tr');
  eq(details.length, 6);
  const direct = details.find((d) => d.wireIds.includes(first.id));
  deq(direct.wireIds, [first.id, sibling.id]);
  ok(details.find((d) => d.wireIds.includes(indirect.id)).label.includes('BP-QA'));
});

t('Genel görünüşte tüm izler ve ortak kaplama kalır, tam çizimde balonlar vardır', () => {
  const { state } = fanoutFixture();
  const before = JSON.stringify(state);
  const full = HAssembly.build(state, { editable: true, trace: true });
  const overview = HAssembly.build(state, { editable: true, trace: true, compact: true });
  deq(fanoutTraceAttrs(overview.svg), fanoutTraceAttrs(full.svg));
  ok(overview.svg.includes('class="as-shared-cover"'));
  eq(overview.labels.length, full.labels.length);
  ok(full.svg.includes('class="as-callout"'));
  ok(!overview.svg.includes('class="as-callout"'));
  ok(overview.svg.length < full.svg.length);
  eq(JSON.stringify(state), before);
});

t('Kesit modeli ortak kaplama ve beş teli gösterir, sanal uzunluğu ölçüye karıştırmaz', () => {
  const { state, group } = fanoutFixture();
  const branches = HAssembly.sectionRoutes(state, 'tr');
  eq(branches.length, 5);
  ok(branches.every(branch => branch.label.startsWith('J1 → E')));
  for (const { sections: [common, own] } of branches) {
    eq(common.sharedVirtual, true);
    eq(common.wires.length, 5);
    eq(common.covers.length, 1);
    eq(common.covers[0].ref, group.refDes);
    eq(common.mm, null);
    eq(own.wires.length, 1);
  }
});

t('Kapsamlı yerleşim taslağı kilitleri, diğer dalı ve elektriksel modeli korur', () => {
  const { state, connectorKey, wires } = fanoutFixture();
  const a = 'terminal:' + wires[0].endA.refId;
  const b = 'terminal:' + wires[1].endB.refId;
  ok(HAssembly.setLayoutLock(state, connectorKey, { x: 170, y: 340 }, true));
  ok(HSchema.setAssemblyPosition(state, a, { x: 430, y: 133 }));
  ok(HSchema.setAssemblyPosition(state, b, { x: 450, y: 370 }));
  const prior = JSON.stringify(state);
  const electrical = JSON.stringify(state.wires);
  const plan = HAssembly.layoutPlan(state, [connectorKey, a], 'classic');
  eq(plan.moved, 1);
  eq(JSON.stringify(state), prior);
  eq(HAssembly.commitLayoutPlan(state, plan), true);
  eq(HAssembly.commitLayoutPlan(state, plan), false);
  eq(state.assemblyLayout.positions[a], undefined);
  eq(state.assemblyLayout.positions[b].x, 450);
  eq(state.assemblyLayout.positions[connectorKey].x, 170);
  eq(JSON.stringify(state.wires), electrical);
});

t('Simetri aksına yalnız açıkça seçilmiş kilitsiz parçalar yansıtılır', () => {
  const { state, connectorKey, wires } = fanoutFixture();
  const a = 'terminal:' + wires[0].endA.refId;
  const b = 'terminal:' + wires[1].endB.refId;
  ok(HAssembly.setLayoutLock(state, connectorKey, { x: 110, y: 250 }, true));
  const plan = HAssembly.layoutPlan(state, [connectorKey, a], {
    type: 'mirror', axisX: 300, points: [
      [connectorKey, { x: 110, y: 250 }], [a, { x: 390, y: 222 }], [b, { x: 440, y: 405 }]
    ]
  });
  eq(plan.moved, 1);
  eq(HAssembly.commitLayoutPlan(state, plan), true);
  eq(state.assemblyLayout.positions[a].x, 210);
  eq(state.assemblyLayout.positions[a].y, 222);
  eq(state.assemblyLayout.positions[b], undefined);
  eq(state.assemblyLayout.positions[connectorKey].x, 110);
});

t('Açık yerleşim taslağı geometri verisi aynı nesnede değiştiğinde uygulanmaz', () => {
  const { state, connectorKey, wires } = fanoutFixture();
  ok(HSchema.setAssemblyPosition(state, connectorKey, { x: 110, y: 250 }));
  const plan = HAssembly.layoutPlan(state, null, 'balanced');
  wires[0].lengthMm = 999;
  eq(HAssembly.commitLayoutPlan(state, plan), false);
  eq(state.assemblyLayout.positions[connectorKey].x, 110);
});

t('Yerleşim karşılaştırması bağımsız kesişen çizgileri ve ortak temas noktalarını ayırır', () => {
  const count = HAssembly.layoutCrossings([
    'M0 0 L80 80', 'M0 80 L80 0', 'M80 0 L120 0', 'M0 160 L80 160'
  ]);
  eq(count.pairs, 1);
  deq(count.dense.slice().sort(), [0, 1]);
});

t('Kayıtlı iki paralel güzergâh çevrimde aynı kalır ve doğru ölçüleri gösterir', () => {
  const state = HSchema.createEmpty();
  const start = HSchema.addConnector(state, { refDes: 'J1', pinCount: 2 });
  const end = HSchema.addConnector(state, { refDes: 'J2', pinCount: 2 });
  const upper = HSchema.addNode(state, { type: 'breakout', refDes: 'BP1' });
  const lower = HSchema.addNode(state, { type: 'breakout', refDes: 'BP2' });
  for (const [index, point] of [upper, lower].entries()) {
    const endA = { kind: 'connector', refId: start.id, pinId: start.pins[index].id };
    const endB = { kind: 'connector', refId: end.id, pinId: end.pins[index].id };
    const middle = { kind: 'node', refId: point.id };
    HSchema.addWire(state, { endA, endB, route: [point.id], lengthMode: 'segment' });
    HSchema.addSegment(state, { fromRef: endA, toRef: middle, lengthMm: 50 + index * 25 });
    HSchema.addSegment(state, { fromRef: middle, toRef: endB, lengthMm: 100 });
  }
  HSchema.setAssemblyStart(state, 'connector:' + start.id);
  const drawing = HAssembly.build(state);
  ok(drawing.multipleRoutes);
  ok(drawing.svg.includes('J1 → BP1 → J2 : 150 mm'));
  ok(drawing.svg.includes('J1 → BP2 → J2 : 175 mm'));
  const reordered = HAssembly.build({ ...state, wires: state.wires.slice().reverse() });
  const totals = svg => [...svg.matchAll(/class="as-route-total">([^<]+)/g)].map(match => match[1]);
  deq(totals(reordered.svg), totals(drawing.svg));
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
