/* Blok şema ↔ Montaj çizimi ÇAPRAZ DENETİMİ
 *
 * Bildirilen hatalar (kullanıcı, birebir):
 *   "montaj çiziminde kırmızı balonlar doğru yerlerde değiller"
 *   "sp ve bp'ler gerçekten bir şeyleri dallandırmıyor; dallanmış olan blok
 *    şemadakini montaj çiziminde göremiyoruz"
 *   "diyot var blok şemada iki ucu da bir yere bağlı ama montaj çiziminde
 *    böyle görünmüyor"
 *
 * KÖK NEDEN: demet FİZİKSEL OLARAK ÇEVRİMLİ BİR GRAFTIR, ama çizim onu bir
 * kapsayan ağaca indiriyor, çevrimi kapatan kenarları HİÇ ÇİZMİYOR ve o
 * kabloları ağaç üzerindeki (gerçekte var olmayan) yol boyunca "geçiriyordu".
 * Örnek projede graf 10 kenar içerirken çizimde yalnız 7 parça vardı:
 * J2—BP1 210 mm, SP1—GND1 280 mm ve D1—J3 150 mm çizime hiç girmiyordu —
 * "diyodun ikinci ucu" şikâyeti tam olarak buydu.
 *
 * BU PAKET, çizimi blok şema VERİSİYLE karşılaştırır. Çizim, denetlenebilmek
 * için kendini bildirir (assembly.js başındaki "ÇİZİM BİLDİRİMLERİ" notu):
 *   .as-sym  data-ref/data-kind/data-rear/data-face/data-y   (konektör, terminal)
 *   .as-part data-ref/data-kind/data-in/data-out/data-y      (düğüm, bileşen)
 *   demet yolu  data-a / data-b / data-stub / data-ret
 * Testler bu bildirimleri ÇİZİLEN GEOMETRİYLE de karşılaştırır; yani bir parça
 * "J1—J2'yim" diyorsa, uçlarının gerçekten J1 ve J2 üzerinde olduğu ayrıca
 * doğrulanır. Bildirim tek başına kanıt sayılmaz.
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
function deq(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' beklenen=' + y + ' gelen=' + x); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ================= BLOK ŞEMA TARAFI ================= */

/* Blok şemanın (proje verisinin) kendisinden türetilen doğruluk kaynağı:
 * varlıklar, kenarlar (uç çifti başına tek parça), dereceler. */
function blockModel(state) {
  const g = HAssembly.buildGraph(state);
  const refOf = (key) => {
    const i = key.indexOf(':');
    const e = HSchema.findEntity(state, key.slice(0, i), key.slice(i + 1));
    return e ? e.refDes : key;
  };
  const kindOf = (key) => key.slice(0, key.indexOf(':'));
  const pairKey = (a, b) => [a, b].sort().join('~');

  const entities = {};
  g.nodes.forEach((k) => { entities[refOf(k)] = { key: k, kind: kindOf(k), deg: (g.adj[k] || []).length }; });

  const edges = {};
  Object.keys(g.edges).forEach((id) => {
    const e = g.edges[id];
    edges[pairKey(refOf(e.a), refOf(e.b))] = {
      a: refOf(e.a), b: refOf(e.b), lengthMm: e.lengthMm, count: e.wires.length
    };
  });
  return { g, refOf, entities, edges, pairKey };
}

/* ================= ÇİZİM TARAFI ================= */

const num = (tag, name) => {
  const m = new RegExp(name + '="([-\\d.]+)"').exec(tag);
  return m ? parseFloat(m[1]) : null;
};
const str = (tag, name) => {
  const m = new RegExp(name + '="([^"]*)"').exec(tag);
  return m ? m[1] : null;
};

/* Sembolün sınır kutusu: data-box="x1 y1 x2 y2" */
const boxOf = (tag) => {
  const m = /data-box="([-\d. ]+)"/.exec(tag);
  if (!m) return null;
  const n = m[1].trim().split(/\s+/).map(Number);
  return { x1: n[0], y1: n[1], x2: n[2], y2: n[3] };
};

function parseDrawing(svg) {
  /* Konektör / terminal sembolleri (eşleşme yüzü kuralı olanlar).
   * v2.12.0: sembol YATAY ya da DİK durabilir (data-axis). Dik sembolde arka
   * uç ile eşleşme yüzü aynı x'te, farklı y'dedir. */
  const syms = (svg.match(/<g class="as-sym"[^>]*>/g) || []).map((tag) => {
    const y = num(tag, 'data-y');
    const ry = num(tag, 'data-rear-y'), fy = num(tag, 'data-face-y');
    return {
      ref: str(tag, 'data-ref'), kind: str(tag, 'data-kind'),
      rear: num(tag, 'data-rear'), face: num(tag, 'data-face'), y,
      axis: str(tag, 'data-axis') || 'h',
      rearY: ry != null ? ry : y, faceY: fy != null ? fy : y,
      box: boxOf(tag)
    };
  });
  /* Düğüm / hat üstü eleman (gerçek geçiş elemanları) */
  const parts = (svg.match(/<g class="as-part"[^>]*>/g) || []).map((tag) => ({
    ref: str(tag, 'data-ref'), kind: str(tag, 'data-kind'),
    inX: num(tag, 'data-in'), outX: num(tag, 'data-out'), y: num(tag, 'data-y'),
    box: boxOf(tag)
  }));
  /* Demet yolları: uç noktaları + hangi iki varlığı birleştirdikleri */
  const paths = [];
  const pre = /<path d="([^"]+)" class="(as-wire|as-bundle-edge)"([^>]*)\/>/g;
  let m;
  while ((m = pre.exec(svg))) {
    const n = (m[1].match(/-?\d+(\.\d+)?/g) || []).map(Number);
    if (n.length < 4) continue;
    paths.push({
      d: m[1], attrs: m[3],
      a: str(m[3], 'data-a'), b: str(m[3], 'data-b'),
      stub: str(m[3], 'data-stub') === '1', ret: str(m[3], 'data-ret') === '1',
      p1: { x: n[0], y: n[1] }, p2: { x: n[n.length - 2], y: n[n.length - 1] }
    });
  }
  /* Parça bilgi etiketleri */
  const segs = [];
  const sre = /<text[^>]*class="as-seg-text"([^>]*)>([^<]*)<\/text>/g;
  while ((m = sre.exec(svg))) {
    segs.push({
      a: str(m[1], 'data-a'), b: str(m[1], 'data-b'),
      len: num(m[1], 'data-len'), draw: num(m[1], 'data-draw'),
      stub: str(m[1], 'data-stub') === '1', ret: str(m[1], 'data-ret') === '1',
      text: m[2],
      count: (/·\s*(\d+)\s*damar/.exec(m[2]) || [])[1]
    });
  }
  /* Balonlar + kılavuz çizgileri + uç noktaları */
  const balloons = [];
  const bre = /<circle cx="([-\d.]+)" cy="([-\d.]+)" r="13\.5" class="as-balloon" \/><text[^>]*class="as-balloon-text">(\d+)</g;
  while ((m = bre.exec(svg))) balloons.push({ x: +m[1], y: +m[2], no: +m[3] });

  const leaders = [];
  const lre = /<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)" class="as-leader" \/><circle cx="([-\d.]+)" cy="([-\d.]+)" r="2\.4" class="as-leader-dot" \/>/g;
  while ((m = lre.exec(svg))) {
    leaders.push({
      x1: +m[1], y1: +m[2], x2: +m[3], y2: +m[4], dot: { x: +m[5], y: +m[6] },
      len: Math.sqrt(Math.pow(+m[3] - +m[1], 2) + Math.pow(+m[4] - +m[2], 2))
    });
  }
  return { syms, parts, paths, segs, balloons, leaders };
}

const NEAR_X = 1.5, NEAR_Y = 2.0;
const same = (p, q) => Math.abs(p.x - q.x) <= NEAR_X && Math.abs(p.y - q.y) <= NEAR_Y;

/* Bir varlığın demetin bağlanabileceği FİZİKSEL noktaları.
 *   konektör / terminal : yalnız ARKA taraf (rear). Ara konumdaysa arkasında
 *     bir dallanma noktası (sap) vardır; o nokta da varlığın bağlantı bölgesi
 *     sayılır, çünkü sap onu demete bağlayan gerçek parçadır.
 *   düğüm / bileşen     : iki uç (in / out) — gerçek geçiş elemanı. */
function attachPoints(dw, ref) {
  const s = dw.syms.find((x) => x.ref === ref);
  if (s) {
    /* Dik duran sembolde arka uç aynı x'te ama farklı y'dedir. */
    const pts = [{ x: s.rear, y: s.axis === 'v' ? s.rearY : s.y }];
    const stub = dw.paths.filter((p) => p.stub && p.a === ref);
    if (stub.length) pts.push({ x: stub[0].p1.x, y: stub[0].p1.y });   /* sapın dallanma ucu */
    return pts;
  }
  const q = dw.parts.find((x) => x.ref === ref);
  if (q) return [{ x: q.inX, y: q.y }, { x: q.outX, y: q.y }];
  return [];
}

/* Varlığa DOKUNAN demet yolu uçlarının sayısı = çizimdeki dal sayısı */
function branchCount(dw, ref) {
  const pts = attachPoints(dw, ref);
  const s = dw.syms.find((x) => x.ref === ref);
  /* Sapa alınmış konektörde dallanma ARKADAKİ noktada olur; konektörün
   * kendisine yalnız sap bağlanır. Dal sayısı o dallanma noktasında sayılır. */
  const use = (s && pts.length > 1) ? [pts[1]] : pts;
  let n = 0;
  dw.paths.forEach((p) => {
    use.forEach((a) => {
      if (same(p.p1, a)) n++;
      if (same(p.p2, a)) n++;
    });
  });
  return { n, stubbed: !!(s && pts.length > 1) };
}

/* Sembolün denetim ekseni: yatayda x boyunca, dikte y boyunca ölçülür.
 * Kural iki eksende de aynı sıkılıkta uygulanır (bkz. assembly-test axisOf). */
function axisOf(s) {
  if (s.axis === 'v') {
    return { on: (p) => Math.abs(p.x - s.rear) <= 2, at: (p) => p.y,
      rear: s.rearY, beyond: s.faceY > s.rearY ? 1 : -1, ad: 'y' };
  }
  return { on: (p) => Math.abs(p.y - s.y) <= 2, at: (p) => p.x,
    rear: s.rear, beyond: s.face > s.rear ? 1 : -1, ad: 'x' };
}

/* Eşleşme yüzünden çıkan demet ucu (fiziksel kural ihlali) */
function faceViolations(dw) {
  const bad = [];
  dw.syms.forEach((s) => {
    const A = axisOf(s);
    dw.paths.forEach((p) => {
      [p.p1, p.p2].forEach((q) => {
        if (!A.on(q)) return;
        const v = A.at(q);
        if (A.beyond > 0 ? v > A.rear + 0.6 : v < A.rear - 0.6) {
          bad.push(s.ref + ' eşleşme yüzünde demet ucu ' + A.ad + '=' + v);
        }
      });
    });
  });
  return bad;
}

/* ================= Tüm değişmezlerin tek elden denetimi ================= */

function invariants(state, etiket) {
  const bm = blockModel(state);
  const res = HAssembly.build(state);
  const dw = parseDrawing(res.svg);
  const E = (m) => (etiket ? etiket + ': ' : '') + m;
  const sorun = [];

  if (/NaN|undefined|Infinity/.test(res.svg)) sorun.push(E('çizimde NaN / undefined / Infinity var'));

  /* 1) Blok şemadaki her varlık çizimde var mı? */
  const drawn = {};
  dw.syms.forEach((s) => { drawn[s.ref] = 'sym'; });
  dw.parts.forEach((p) => { drawn[p.ref] = 'part'; });
  Object.keys(bm.entities).forEach((ref) => {
    if (!drawn[ref]) sorun.push(E(ref + ' blok şemada var, çizimde yok'));
  });
  Object.keys(drawn).forEach((ref) => {
    if (!bm.entities[ref]) sorun.push(E(ref + ' çizimde var, blok şemada yok'));
  });

  /* 2) Grafın her kenarı bir parçaya karşılık geliyor mu? Çizilmeyen kenar
   *    ve karşılığı olmayan parça olmamalı. */
  const drawnEdges = {};
  dw.segs.filter((s) => !s.stub).forEach((s) => {
    const k = bm.pairKey(s.a, s.b);
    if (drawnEdges[k]) sorun.push(E(s.a + '—' + s.b + ' kenarı iki kez çizilmiş'));
    drawnEdges[k] = s;
  });
  Object.keys(bm.edges).forEach((k) => {
    const e = bm.edges[k];
    const d = drawnEdges[k];
    if (!d) { sorun.push(E(e.a + '—' + e.b + ' (' + e.lengthMm + ' mm) kenarı çizilmemiş')); return; }
    if (Number(d.len) !== Number(e.lengthMm)) {
      sorun.push(E(e.a + '—' + e.b + ' parçasının boyu yanlış: ' + d.len + ' ≠ ' + e.lengthMm));
    }
    /* 3) Damar sayısı = o kenardaki kablo sayısı. Bir kablo başka bir parçadan
     *    "geçirilmiş" olsaydı o parçanın damar sayısı şişerdi. */
    if (Number(d.count) !== e.count) {
      sorun.push(E(e.a + '—' + e.b + ' damar sayısı yanlış: ' + d.count + ' ≠ ' + e.count));
    }
  });
  Object.keys(drawnEdges).forEach((k) => {
    if (!bm.edges[k]) sorun.push(E(k + ' çizimde parça var, blok şemada kenar yok'));
  });

  /* 4) Her parça, uçlarını FİZİKSEL olarak birleştiriyor mu? */
  Object.keys(bm.edges).forEach((k) => {
    const e = bm.edges[k];
    const own = dw.paths.filter((p) => !p.stub && bm.pairKey(p.a, p.b) === k);
    if (!own.length) { sorun.push(E(e.a + '—' + e.b + ' için çizilmiş demet yolu yok')); return; }
    const ends = [];
    own.forEach((p) => { ends.push(p.p1); ends.push(p.p2); });
    [e.a, e.b].forEach((ref) => {
      const pts = attachPoints(dw, ref);
      const tut = ends.some((q) => pts.some((a) => same(q, a)));
      if (!tut) sorun.push(E(e.a + '—' + e.b + ' parçası ' + ref + ' üzerine oturmuyor'));
    });
  });

  /* 5) Her düğümün çizimdeki dal sayısı = blok şemadaki derecesi.
   *    Sapa alınmış konektörde dallanma arkadaki noktadadır; oraya bir de sapın
   *    kendisi bağlanır, bu yüzden beklenen sayı derece + 1'dir. */
  Object.keys(bm.entities).forEach((ref) => {
    const ent = bm.entities[ref];
    const bc = branchCount(dw, ref);
    const beklenen = bc.stubbed ? ent.deg + 1 : ent.deg;
    if (bc.n !== beklenen) {
      sorun.push(E(ref + ' çizimde ' + bc.n + ' dal, blok şemada derece ' + ent.deg +
        (bc.stubbed ? ' (sapla ' + beklenen + ' beklenirdi)' : '')));
    }
  });

  /* 6) Eşleşme yüzünden demet çıkmıyor (v2.7.0 kuralı korunuyor) */
  faceViolations(dw).forEach((v) => sorun.push(E(v)));

  /* 7) Balon sayısı = etiket listesi satır sayısı, numaralar tekil */
  if (dw.balloons.length !== res.labels.length) {
    sorun.push(E('balon ' + dw.balloons.length + ' ≠ etiket satırı ' + res.labels.length));
  }
  const nolar = dw.balloons.map((b) => b.no).sort((x, y) => x - y);
  const bekNo = res.labels.map((l) => l.no).sort((x, y) => x - y);
  if (JSON.stringify(nolar) !== JSON.stringify(bekNo)) {
    sorun.push(E('balon numaraları etiket listesiyle eşleşmiyor'));
  }

  /* 8) Balonlar birbirine binmiyor */
  for (let i = 0; i < dw.balloons.length; i++) {
    for (let j = i + 1; j < dw.balloons.length; j++) {
      const a = dw.balloons[i], b = dw.balloons[j];
      const d = Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
      if (d < 26.9) sorun.push(E('balon ' + a.no + ' ile ' + b.no + ' çakışıyor (d=' + d.toFixed(1) + ')'));
    }
  }

  /* 9) Her balonun kılavuz çizgisi var ve ucu bir VARLIĞIN gövdesinde bitiyor */
  if (dw.leaders.length !== dw.balloons.length) {
    sorun.push(E('kılavuz çizgisi ' + dw.leaders.length + ' ≠ balon ' + dw.balloons.length));
  }
  /* Hedef, sembolün kendi bildirdiği SINIR KUTUSUDUR (data-box); dik duran
   * sembolde kutu da diktir, uçları x değil y ekseninde ayrılır. */
  const govdeler = dw.syms.concat(dw.parts).map((s) => s.box).filter(Boolean);
  if (govdeler.length !== dw.syms.length + dw.parts.length) {
    sorun.push(E('bazı semboller sınır kutusu bildirmiyor'));
  }
  dw.leaders.forEach((L) => {
    const tut = govdeler.some((b) =>
      L.dot.x >= b.x1 - 3 && L.dot.x <= b.x2 + 3 && L.dot.y >= b.y1 - 3 && L.dot.y <= b.y2 + 3);
    if (!tut) sorun.push(E('kılavuz çizgisinin ucu (' + L.dot.x + ',' + L.dot.y + ') hiçbir varlığın üzerinde değil'));
    if (L.len > 130) sorun.push(E('kılavuz çizgisi çok uzun: ' + L.len.toFixed(0) + ' px'));
  });

  return { sorun, dw, bm, res };
}

/* ================= Kurgu projeler ================= */

const P = (c, i) => HSchema.signalPins(c)[i].id;
const C = (c, i) => ({ kind: 'connector', refId: c.id, pinId: P(c, i) });
const N = (n) => ({ kind: 'node', refId: n.id });
const T = (e) => ({ kind: 'terminal', refId: e.id });
const K = (d, i) => ({ kind: 'component', refId: d.id, pinId: d.pins[i].id });

/* Çevrimli, çok dallı, iki ucu bağlı bileşenli kurgu */
function cyclicProject() {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 8 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4, symbol: 'dsub' });
  const j3 = HSchema.addConnector(s, { refDes: 'J3', pinCount: 4 });
  const bp = HSchema.addNode(s, { refDes: 'BP1', type: 'breakout' });
  const sp = HSchema.addNode(s, { refDes: 'SP1', type: 'splice' });
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1', value: '1N4007' });
  const e1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  const W = (a, b, L) => HSchema.addWire(s, { endA: a, endB: b, lengthMm: L });
  W(C(j1, 0), N(bp), 300);
  W(C(j1, 1), N(bp), 300);
  W(N(bp), C(j2, 0), 220);
  W(N(bp), K(d1, 0), 160);
  W(K(d1, 1), C(j3, 0), 140);
  W(C(j2, 1), C(j3, 1), 400);          /* çevrimi kapatır */
  W(C(j1, 2), N(sp), 260);
  W(N(sp), C(j3, 2), 180);
  W(N(sp), T(e1), 120);
  W(C(j1, 3), T(e1), 500);             /* ikinci çevrim */
  return s;
}

/* Üçgen: en küçük çevrim */
function triangleProject() {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'JA', pinCount: 4 });
  const b = HSchema.addConnector(s, { refDes: 'JB', pinCount: 4 });
  const c = HSchema.addConnector(s, { refDes: 'JC', pinCount: 4 });
  const W = (x, y, L) => HSchema.addWire(s, { endA: x, endB: y, lengthMm: L });
  W(C(a, 0), C(b, 0), 300);
  W(C(b, 1), C(c, 0), 200);
  W(C(c, 1), C(a, 1), 400);
  return s;
}

/* Diyot köprüsü: bileşenin iki ucu da ayrı çevrimlerde */
function diodeLoopProject() {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4 });
  const d1 = HSchema.addComponent(s, { type: 'diode', refDes: 'D1', value: '1N4007' });
  const W = (x, y, L) => HSchema.addWire(s, { endA: x, endB: y, lengthMm: L });
  W(C(j1, 0), K(d1, 0), 180);
  W(K(d1, 1), C(j2, 0), 160);
  W(C(j1, 1), C(j2, 1), 500);          /* diyotu köprüleyen doğrudan hat */
  return s;
}

console.log('\n=== Örnek proje (bildirilen hatanın kaynağı) ===');
const demo = HDemo.build();
const dm = invariants(demo, 'örnek');

t('örnek projede blok şema ile montaj çizimi arasında tutarsızlık yok', () => {
  deq(dm.sorun, []);
});

t('örnek projede grafın 10 kenarının 10\'u da çizilmiş (önce 7 idi)', () => {
  eq(Object.keys(dm.bm.edges).length, 10, 'örnek proje 10 kenarlı olmalı');
  eq(dm.dw.segs.filter((s) => !s.stub).length, 10, 'çizilen parça sayısı');
});

/* GÜNCELLENDİ (v2.12.0): bu üç kenar v2.11.0'da ÇİZİLMİYORDU; test onların
 * çizildiğini ve geri dönüş şeridinde durduğunu sabitliyordu. Hangi kenarın
 * geri dönüş olduğu ise KAPSAYAN AĞACIN seçimine bağlıdır ve ana hat kuralıyla
 * ağaç değişti (SP1—GND1 artık gövdenin üzerinde). Sabitlenecek doğru
 * değişmez, kenarın hangi şeritte çizildiği değil ŞUDUR:
 *   (a) üç kenar da doğru boyuyla çizilir,
 *   (b) geri dönüş parçası sayısı = kenar sayısı − (düğüm sayısı − 1),
 *       yani çevrim sayısı kadar; ne eksik ne fazla. */
t('çevrimi kapatan kenarlar çizimde: J2—BP1, SP1—GND1, D1—J3', () => {
  const key = (a, b) => [a, b].sort().join('~');
  const set = {};
  dm.dw.segs.filter((s) => !s.stub).forEach((s) => { set[key(s.a, s.b)] = s; });
  [['J2', 'BP1', 210], ['SP1', 'GND1', 280], ['D1', 'J3', 150]].forEach(([a, b, L]) => {
    const s = set[key(a, b)];
    ok(s, a + '—' + b + ' parçası çizimde yok');
    eq(Number(s.len), L, a + '—' + b + ' boyu');
  });
  const kenar = Object.keys(dm.bm.edges).length;
  const dugum = Object.keys(dm.bm.entities).length;
  const geri = dm.dw.segs.filter((s) => !s.stub && s.ret).length;
  eq(geri, kenar - (dugum - 1), 'geri dönüş parçası sayısı çevrim sayısına eşit değil');
  ok(geri >= 1, 'örnek proje çevrimli olmalıydı');
});

t('diyodun İKİ UCU da çizimde bağlı', () => {
  const d1 = dm.dw.parts.find((p) => p.ref === 'D1');
  ok(d1, 'D1 çizimde yok');
  const uc = (x) => dm.dw.paths.filter((p) => same(p.p1, { x, y: d1.y }) || same(p.p2, { x, y: d1.y })).length;
  ok(uc(d1.inX) >= 1, 'diyodun birinci ucuna demet bağlı değil');
  ok(uc(d1.outX) >= 1, 'diyodun ikinci ucuna demet bağlı değil (bildirilen hata)');
  eq(uc(d1.inX) + uc(d1.outX), dm.bm.entities.D1.deg, 'diyodun dal sayısı derecesine eşit değil');
});

t('BP1 / SP1 / GND1 gerçekten derecesi kadar dallandırıyor', () => {
  ['BP1', 'SP1', 'GND1'].forEach((ref) => {
    const deg = dm.bm.entities[ref].deg;
    eq(branchCount(dm.dw, ref).n, deg, ref + ' dal sayısı');
    ok(deg >= 3, ref + ' örnek projede en az 3 dallı olmalıydı');
  });
});

t('hiçbir kablo izlemediği yoldan geçirilmiyor (damar sayıları şişmiyor)', () => {
  /* Eski modelde D1—J3 kablosu D1→BP1→J1→SP1→J3 yolundaki HER parçanın damar
   * sayısını 1 artırıyordu; J1—BP1 parçası 1 damar yerine 3 görünüyordu. */
  const key = (a, b) => [a, b].sort().join('~');
  const set = {};
  dm.dw.segs.filter((s) => !s.stub).forEach((s) => { set[key(s.a, s.b)] = Number(s.count); });
  eq(set[key('J1', 'BP1')], 1, 'J1—BP1 tek damarlıdır');
  eq(set[key('J1', 'SP1')], 1, 'J1—SP1 tek damarlıdır');
  eq(set[key('J1', 'J2')], 2, 'J1—J2 iki damarlıdır');
  const toplam = Object.keys(set).reduce((a, k) => a + set[k], 0);
  eq(toplam, demo.wires.length, 'damar toplamı kablo sayısına eşit olmalı');
});

t('çizimdeki her varlık blok şemada, her blok şema varlığı çizimde', () => {
  eq(dm.dw.syms.length + dm.dw.parts.length, Object.keys(dm.bm.entities).length);
  eq(dm.res.labels.length, Object.keys(dm.bm.entities).length);
});

console.log('\n=== Balonlar (bildirilen hata) ===');

t('balon sayısı = etiket listesi satır sayısı', () => {
  eq(dm.dw.balloons.length, dm.res.labels.length);
  eq(new Set(dm.dw.balloons.map((b) => b.no)).size, dm.dw.balloons.length, 'balon numarası tekrar ediyor');
});

t('balonlar birbirine binmiyor', () => {
  for (let i = 0; i < dm.dw.balloons.length; i++) {
    for (let j = i + 1; j < dm.dw.balloons.length; j++) {
      const a = dm.dw.balloons[i], b = dm.dw.balloons[j];
      const d = Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
      ok(d >= 26.9, 'balon ' + a.no + ' ile ' + b.no + ' çakışıyor (d=' + d.toFixed(1) + ')');
    }
  }
});

t('her balonun kılavuz çizgisi var ve ucu gösterdiği parçanın üzerinde', () => {
  eq(dm.dw.leaders.length, dm.dw.balloons.length, 'kılavuz çizgisi sayısı');
  const kutu = dm.dw.syms.concat(dm.dw.parts).map((s) => ({ ref: s.ref, b: s.box }));
  kutu.forEach((k) => ok(k.b, k.ref + ' sınır kutusu bildirmiyor'));
  dm.dw.leaders.forEach((L) => {
    const h = kutu.find((k) => L.dot.x >= k.b.x1 - 3 && L.dot.x <= k.b.x2 + 3 &&
      L.dot.y >= k.b.y1 - 3 && L.dot.y <= k.b.y2 + 3);
    ok(h, 'kılavuz ucu (' + L.dot.x + ',' + L.dot.y + ') hiçbir varlığın üzerinde değil');
  });
});

t('kılavuz çizgisi dairenin KENARINDAN başlar (merkezinden değil)', () => {
  dm.dw.balloons.forEach((b) => {
    const L = dm.dw.leaders.find((x) =>
      Math.abs(Math.sqrt(Math.pow(x.x1 - b.x, 2) + Math.pow(x.y1 - b.y, 2)) - 13.5) < 0.35);
    ok(L, 'balon ' + b.no + ' için daire kenarından başlayan kılavuz çizgisi yok');
  });
});

t('kılavuz çizgileri kısa: balon gösterdiği parçadan uzaklaşmıyor', () => {
  dm.dw.leaders.forEach((L) => ok(L.len <= 130, 'kılavuz çizgisi ' + L.len.toFixed(0) + ' px'));
});

console.log('\n=== Çevrimli / zor topolojiler ===');

t('çevrimli çok dallı kurgu: tüm değişmezler korunuyor', () => {
  const r = invariants(cyclicProject(), 'çevrimli');
  deq(r.sorun, []);
  ok(Object.keys(r.bm.edges).length > Object.keys(r.bm.entities).length - 1,
    'kurgu çevrimli değil — test anlamsız olurdu');
});

t('üçgen (en küçük çevrim): üç kenarın üçü de çizilir', () => {
  const r = invariants(triangleProject(), 'üçgen');
  deq(r.sorun, []);
  eq(r.dw.segs.filter((s) => !s.stub).length, 3, 'üçgenin üç kenarı da çizilmeli');
});

t('diyotu köprüleyen hat: bileşenin iki ucu da bağlı kalır', () => {
  const r = invariants(diodeLoopProject(), 'diyot köprüsü');
  deq(r.sorun, []);
  const d1 = r.dw.parts.find((p) => p.ref === 'D1');
  eq(branchCount(r.dw, 'D1').n, 2, 'diyodun iki ucu da bağlı olmalı');
  ok(d1.inX < d1.outX, 'diyodun uçları ayrık olmalı');
});

t('eşleşme yüzünden demet çıkmıyor (v2.7.0 kuralı çevrimlerde de geçerli)', () => {
  [demo, cyclicProject(), triangleProject(), diodeLoopProject()].forEach((s, i) => {
    deq(faceViolations(parseDrawing(HAssembly.build(s).svg)), [], 'proje ' + i + ':');
  });
});

t('geri dönüş parçası konektörün ARKASINDAKİ dallanma noktasına bağlanır', () => {
  /* Çevrim kapatan hat doğrudan konektör gövdesine bağlansaydı eşleşme yüzü
   * kuralı fiilen delinirdi; bu yüzden ara konektör sapa alınır. */
  const dw = parseDrawing(HAssembly.build(triangleProject()).svg);
  const ret = dw.paths.filter((p) => p.ret);
  ok(ret.length >= 1, 'geri dönüş parçası yok');
  ret.forEach((p) => {
    [p.a, p.b].forEach((ref) => {
      const s = dw.syms.find((x) => x.ref === ref);
      if (!s) return;
      const pts = attachPoints(dw, ref);
      const uc = [p.p1, p.p2].find((q) => pts.some((a) => same(q, a)));
      ok(uc, ref + ' geri dönüş ucu bağlantı bölgesinde değil');
      const faceRight = s.face > s.rear;
      ok(faceRight ? uc.x <= s.rear + 0.6 : uc.x >= s.rear - 0.6,
        ref + ' geri dönüş hattı eşleşme yüzüne bağlanmış');
    });
  });
});

console.log('\n=== Ağaç topolojiler (çevrimsiz) bozulmadı ===');

t('yıldız: kenar sayısı kadar parça, derece kadar dal', () => {
  const s = HSchema.createEmpty();
  const hub = HSchema.addConnector(s, { refDes: 'HUB', pinCount: 10 });
  for (let i = 0; i < 10; i++) {
    const e = HSchema.addTerminal(s, { refDes: 'E' + i, type: 'ring' });
    HSchema.addWire(s, { endA: C(hub, i), endB: T(e), lengthMm: 100 + i * 20 });
  }
  const r = invariants(s, 'yıldız');
  deq(r.sorun, []);
  eq(r.dw.segs.filter((x) => !x.stub).length, 10);
  /* GÜNCELLENDİ (v2.12.0): ana hat, yıldızın EN UZUN İKİ dalıdır (E8—HUB—E9);
   * HUB artık hattın ortasında ve sapa alınmış durumda. Sapa alınmış varlıkta
   * dallanma ARKADAKİ noktada olur ve oraya bir de sapın kendisi bağlanır,
   * bu yüzden beklenen sayı derece + 1'dir (invariants zaten böyle sayıyor). */
  const bc = branchCount(r.dw, 'HUB');
  ok(bc.stubbed, 'HUB hattın ortasında olduğu için sapa alınmalıydı');
  eq(bc.n, 11, 'HUB 10 dal + 1 sap vermeli');
  const hubSym = r.dw.syms.find((x) => x.ref === 'HUB');
  eq(hubSym.axis, 'v', 'gövde üstündeki ara konektör dik durmalı');
});

t('zincir: her ara konektör sapa alınır, uçlar serbest kalır', () => {
  const s = HSchema.createEmpty();
  const items = [];
  for (let i = 0; i < 6; i++) items.push(HSchema.addConnector(s, { refDes: 'K' + i, pinCount: 4 }));
  for (let i = 0; i < 5; i++) {
    HSchema.addWire(s, { endA: C(items[i], 1), endB: C(items[i + 1], 0), lengthMm: 100 * (i + 1) });
  }
  const r = invariants(s, 'zincir');
  deq(r.sorun, []);
  eq(r.dw.segs.filter((x) => !x.stub).length, 5);
});

t('kopuk gruplar: her demet ayrı çizilir, değişmezler korunur', () => {
  const s = HDemo.build();
  const a = HSchema.addConnector(s, { refDes: 'JA', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'JB', pinCount: 2 });
  const c = HSchema.addConnector(s, { refDes: 'JC', pinCount: 2 });
  HSchema.addWire(s, { endA: C(a, 0), endB: C(b, 0), lengthMm: 500 });
  HSchema.addWire(s, { endA: C(b, 1), endB: C(c, 0), lengthMm: 320 });
  const r = invariants(s, 'kopuk');
  deq(r.sorun, []);
  ok(r.res.warnings.some((w) => /ayrı demet/.test(w)), 'ayrı demet uyarısı yok');
});

t('tek kablo ve boş proje çökmüyor', () => {
  const bos = HAssembly.build(HSchema.createEmpty());
  eq(bos.labels.length, 0);
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 1 });
  HSchema.addWire(s, { endA: C(a, 0), endB: C(b, 0), lengthMm: 300 });
  deq(invariants(s, 'tek kablo').sorun, []);
});

console.log('\n=== Rastgele üretilmiş projeler (özellik testi) ===');

/* Deterministik üreteç: çevrimli, çok dallı, izole gruplu karışık projeler. */
function randomProject(seed) {
  let x = seed;
  const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  const ri = (n) => Math.floor(rnd() * n);

  const s = HSchema.createEmpty();
  const ends = [];      /* { fn, deg } — bağlanabilir uçlar */
  const nConn = 2 + ri(4), nNode = ri(4), nComp = ri(3), nTerm = ri(4);
  for (let i = 0; i < nConn; i++) {
    const c = HSchema.addConnector(s, { refDes: 'J' + i, pinCount: 12 });
    ends.push({ pick: (k) => C(c, k % 12) });
  }
  for (let i = 0; i < nNode; i++) {
    const n = HSchema.addNode(s, { refDes: 'ND' + i, type: ['breakout', 'splice', 'ground'][ri(3)] });
    ends.push({ pick: () => N(n) });
  }
  for (let i = 0; i < nComp; i++) {
    const d = HSchema.addComponent(s, { type: ['diode', 'resistor'][ri(2)], refDes: 'D' + i, value: 'X' });
    ends.push({ pick: (k) => K(d, k % 2) });
  }
  for (let i = 0; i < nTerm; i++) {
    const e = HSchema.addTerminal(s, { refDes: 'T' + i, type: 'ring' });
    ends.push({ pick: () => T(e) });
  }
  if (ends.length < 2) return null;

  /* Önce omurga (her varlık bağlansın), sonra çevrim kapatan rastgele kablolar */
  let k = 0;
  for (let i = 1; i < ends.length; i++) {
    HSchema.addWire(s, {
      endA: ends[ri(i)].pick(k++), endB: ends[i].pick(k++),
      lengthMm: 40 + ri(900)
    });
  }
  const extra = ri(6);
  for (let i = 0; i < extra; i++) {
    const a = ri(ends.length), b = ri(ends.length);
    if (a === b) continue;
    HSchema.addWire(s, { endA: ends[a].pick(k++), endB: ends[b].pick(k++), lengthMm: 40 + ri(900) });
  }
  /* İzole ikinci grup */
  if (rnd() < 0.45) {
    const p = HSchema.addConnector(s, { refDes: 'ZA', pinCount: 4 });
    const q = HSchema.addConnector(s, { refDes: 'ZB', pinCount: 4 });
    HSchema.addWire(s, { endA: C(p, 0), endB: C(q, 0), lengthMm: 60 + ri(600) });
    if (rnd() < 0.5) HSchema.addWire(s, { endA: C(p, 1), endB: C(q, 1), lengthMm: 60 + ri(600) });
  }
  return s;
}

t('24 rastgele projede çökme yok ve tüm değişmezler korunuyor', () => {
  let cevrimli = 0, sapli = 0, denenen = 0;
  for (let i = 0; i < 24; i++) {
    const s = randomProject(20260820 + i * 7919);
    if (!s || !s.wires.length) continue;
    denenen++;
    const r = invariants(s, 'tur ' + i);
    deq(r.sorun, [], 'tur ' + i + ':');
    const dugum = Object.keys(r.bm.entities).length;
    if (Object.keys(r.bm.edges).length >= dugum) cevrimli++;
    if (r.dw.paths.some((p) => p.stub)) sapli++;
  }
  ok(denenen >= 20, 'yeterli proje üretilemedi: ' + denenen);
  ok(cevrimli >= 5, 'çevrimli proje üretilemedi: ' + cevrimli);
  ok(sapli >= 5, 'sap içeren proje üretilemedi: ' + sapli);
});

t('rastgele projelerde çizim tuvali sınırlar içinde kalıyor', () => {
  for (let i = 0; i < 24; i++) {
    const s = randomProject(20260820 + i * 7919);
    if (!s || !s.wires.length) continue;
    const r = HAssembly.build(s);
    const vb = /viewBox="([^"]+)"/.exec(r.svg)[1].split(' ').map(Number);
    ok(vb.every((v) => isFinite(v)), 'tur ' + i + ': viewBox sayısal değil');
    ok(vb[2] > 0 && vb[2] <= 1800, 'tur ' + i + ': tuval genişliği ' + vb[2]);
    ok(vb[3] > 0, 'tur ' + i + ': tuval yüksekliği ' + vb[3]);
  }
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
