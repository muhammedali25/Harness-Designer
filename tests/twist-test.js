/* Bükümlü çift (twisted pair) gösterim testleri
 *
 * Bildirilen sorun: büküm üç çizimde de "güzel görülmüyordu".
 *   · Blok şemada kablonun kendi yolu üzerine yalnızca kesik çizgi biniyordu
 *     (büküm değil, kesik çizgili kablo gibi okunuyordu),
 *   · Wiring diagram'da hattın üstüne tek taraflı küçük yaylar diziliyordu
 *     (kabarcık dizisi gibi duruyordu),
 *   · Montaj çiziminde büküm HİÇ gösterilmiyordu.
 *
 * v2.7.x modeli: büküm tek kablonun değil KABLOLAR ARASI ilişkinin
 * özelliğidir (state.wireGroups). Bu paket üç çizimde de büküm gösteriminin
 *   (a) grup varken üretildiğini,
 *   (b) grup yokken üretilmediğini,
 *   (c) grubu olmayan eski wire.twisted kablosunun da gösterim aldığını,
 *   (d) üretilen yol verilerinin sağlıklı olduğunu (NaN yok, gerçekten
 *       salınıyor, üyeler ortak güzergâhta buluşuyor),
 *   (e) büyük projede makul sürede bittiğini
 * doğrular.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');

/* ================= Asgari DOM taklidi =================
 * Blok şema gerçek bir SVG DOM'una çizim yapar. Testin çizimi gerçekten
 * doğrulayabilmesi için setAttribute/appendChild düzeyinde küçük bir düğüm
 * modeli kurulur; çizim sonrası ağaç düz bir listeye açılıp incelenir. */
function makeDom() {
  function Node(tag) {
    this.tagName = tag;
    this.childNodes = [];
    this.attrs = {};
    this.style = {};
    this.textContent = '';
    this.innerHTML = '';
    this.parentNode = null;
    const self = this;
    this.classList = {
      add() {}, remove() {}, toggle() {}, contains() { return false; },
      get length() { return String(self.attrs.class || '').split(' ').length; }
    };
  }
  Node.prototype.setAttribute = function (k, v) { this.attrs[k] = String(v); };
  Node.prototype.getAttribute = function (k) { return this.attrs[k] == null ? null : this.attrs[k]; };
  Node.prototype.removeAttribute = function (k) { delete this.attrs[k]; };
  Node.prototype.appendChild = function (c) { this.childNodes.push(c); c.parentNode = this; return c; };
  Node.prototype.removeChild = function (c) {
    this.childNodes = this.childNodes.filter((x) => x !== c);
    c.parentNode = null;
    return c;
  };
  Node.prototype.addEventListener = function () {};
  Node.prototype.removeEventListener = function () {};
  Node.prototype.querySelector = function () { return null; };
  Node.prototype.querySelectorAll = function () { return []; };
  Node.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 1200, height: 800 }; };
  Object.defineProperty(Node.prototype, 'firstChild', {
    get() { return this.childNodes.length ? this.childNodes[0] : null; }
  });

  const document = {
    createElementNS(ns, tag) { return new Node(tag); },
    createElement(tag) { return new Node(tag); },
    getElementById() { return null; },
    addEventListener() {},
    removeEventListener() {},
    body: new Node('body')
  };
  return { document, Node };
}

const dom = makeDom();
const store = {};
const sandbox = {
  console,
  document: dom.document,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite,
  setTimeout, clearTimeout,
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
  addEventListener() {}, removeEventListener() {}
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js',
  'render/wiredrawing.js', 'render/assembly.js', 'ui/diagram.js'].forEach(load);

const { HSchema, HDemo, HWireDrawing, HAssembly, HDiagram } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ================= Örnek projeler ================= */

/* J1 ve J2 arasında üç kablo; istenirse ilk ikisi bükümlü çift yapılır. */
function pairProject(mode) {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4, x: 60, y: 90 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4, x: 640, y: 90 });
  const p1 = HSchema.signalPins(j1), p2 = HSchema.signalPins(j2);
  const colors = ['WH', 'BU', 'RD'];
  const wires = colors.map((c, i) => HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: p1[i].id },
    endB: { kind: 'connector', refId: j2.id, pinId: p2[i].id },
    awg: '22', color: c, lengthMm: 500
  }));
  let group = null;
  if (mode === 'group') {
    group = HSchema.addWireGroup(s, {
      type: 'twisted-pair', wireIds: [wires[0].id, wires[1].id], twistPerMeter: '12 tur/m'
    });
  } else if (mode === 'legacy') {
    /* Eski proje: grup kaydı yok, kablonun kendi bayrağı var. */
    wires[0].twisted = true;
  }
  return { state: s, wires, group, j1, j2 };
}

/* ================= Blok şema yardımcıları ================= */

/* Çizilen SVG ağacını düz listeye açar: { tag, class, d, text, … } */
function flatten(node, out) {
  out = out || [];
  (node.childNodes || []).forEach((c) => {
    out.push({ tag: c.tagName, attrs: c.attrs, cls: c.attrs.class || '', text: c.textContent });
    flatten(c, out);
  });
  return out;
}

function renderDiagram(state) {
  const svgEl = dom.document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  HDiagram.init({ svg: svgEl, getState: () => state, onChange() {}, onEdit() {}, onSelectionChange() {} });
  HDiagram.renderSvg();
  return flatten(svgEl);
}

const hasCls = (els, cls) => els.filter((e) => (' ' + e.cls + ' ').indexOf(' ' + cls + ' ') >= 0);

/* "M x y L x y L …" veya bezier yolundan sayı çiftleri */
function pointsOf(d) {
  const n = String(d).match(/-?\d+(\.\d+)?/g) || [];
  const pts = [];
  for (let i = 0; i + 1 < n.length; i += 2) pts.push({ x: parseFloat(n[i]), y: parseFloat(n[i + 1]) });
  return pts;
}

/* Eğrilik işareti kaç kez değişiyor? Düz bezier'de ~0–2, örgüde sarım
 * sayısının iki katı kadar. Büküm gerçekten salınıyor mu — ölçüsü budur. */
function curvatureFlips(pts) {
  let prev = 0, flips = 0;
  for (let i = 1; i + 1 < pts.length; i++) {
    const ax = pts[i].x - pts[i - 1].x, ay = pts[i].y - pts[i - 1].y;
    const bx = pts[i + 1].x - pts[i].x, by = pts[i + 1].y - pts[i].y;
    const cr = ax * by - ay * bx;
    const sg = cr > 1e-6 ? 1 : (cr < -1e-6 ? -1 : 0);
    if (sg && prev && sg !== prev) flips++;
    if (sg) prev = sg;
  }
  return flips;
}

/* Bir yolun t oranındaki noktası (örnek dizisi üzerinden) */
const at = (pts, r) => pts[Math.min(pts.length - 1, Math.max(0, Math.round(r * (pts.length - 1))))];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* ================= 1) Blok şema ================= */
console.log('\n=== Blok şema: bükümlü çift örgüsü ===');

const gp = pairProject('group');
const gpEls = renderDiagram(gp.state);
const gpBodies = hasCls(gpEls, 'wire-line');

t('grup üyeleri örgü (twisted) sınıfıyla çizilir, üçüncü kablo düz kalır', () => {
  const twisted = gpBodies.filter((e) => e.cls.indexOf('twisted') >= 0);
  eq(twisted.length, 2, 'örgülü gövde sayısı');
  eq(gpBodies.length, 3, 'toplam kablo gövdesi');
});

t('örgülü yol gerçekten salınıyor (eğrilik işareti defalarca dönüyor)', () => {
  gpBodies.filter((e) => e.cls.indexOf('twisted') >= 0).forEach((e) => {
    const f = curvatureFlips(pointsOf(e.attrs.d));
    ok(f >= 6, 'örgü salınmıyor, dönüş sayısı = ' + f);
  });
  const plain = gpBodies.find((e) => e.cls.indexOf('twisted') < 0);
  ok(curvatureFlips(pointsOf(plain.attrs.d)) <= 2, 'düz kablo salınmamalı');
});

t('üyeler uçlarda kendi pininde, ortada ortak güzergâhta buluşur', () => {
  const tw = gpBodies.filter((e) => e.cls.indexOf('twisted') >= 0).map((e) => pointsOf(e.attrs.d));
  eq(tw.length, 2);
  const ends = Math.min(dist(at(tw[0], 0), at(tw[1], 0)), dist(at(tw[0], 1), at(tw[1], 1)));
  ok(ends > 10, 'üyeler uçlarda ayrı pinlerde olmalı, mesafe = ' + ends.toFixed(1));
  let mid = Infinity;
  for (let r = 0.4; r <= 0.6; r += 0.02) mid = Math.min(mid, dist(at(tw[0], r), at(tw[1], r)));
  ok(mid < 8, 'üyeler ortada ortak güzergâhta buluşmuyor, en yakın = ' + mid.toFixed(1));
});

t('grup rozeti (TP1) hattın üstünde bir kez çizilir', () => {
  const badges = hasCls(gpEls, 'wire-twist-badge');
  eq(badges.length, 1, 'rozet sayısı');
  eq(badges[0].text, gp.group.refDes);
  eq(hasCls(gpEls, 'wire-twist-badge-bg').length, 1, 'rozet zemini');
});

t('tıklama hedefi korunuyor: her kablonun hit yolu gövdesiyle aynı', () => {
  const hits = hasCls(gpEls, 'wire-hit');
  eq(hits.length, 3, 'tıklama hedefi sayısı');
  hits.forEach((h, i) => eq(h.attrs.d, gpBodies[i].attrs.d, i + '. kablonun tıklama yolu gövdeden farklı'));
});

t('süsleme tıklamayı yakalamıyor (pointer-events: none)', () => {
  const svgEl = dom.document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  HDiagram.init({ svg: svgEl, getState: () => gp.state, onChange() {} });
  HDiagram.renderSvg();
  const all = [];
  (function walk(n) {
    (n.childNodes || []).forEach((c) => {
      const cls = c.attrs.class || '';
      if (/wire-line|wire-stripe|wire-twist|wire-label|wire-dim|balloon/.test(cls)) all.push({ cls, pe: c.style.pointerEvents });
      walk(c);
    });
  })(svgEl);
  ok(all.length > 0, 'süsleme bulunamadı');
  all.forEach((e) => eq(e.pe, 'none', e.cls + ' tıklama yakalıyor'));
});

const np = pairProject('none');
const npEls = renderDiagram(np.state);

t('grup yokken hiçbir kablo örgü almaz', () => {
  eq(hasCls(npEls, 'wire-line').filter((e) => e.cls.indexOf('twisted') >= 0).length, 0);
  eq(hasCls(npEls, 'wire-twist-badge').length, 0, 'rozet çıkmamalı');
  eq(hasCls(npEls, 'wire-twist-ghost').length, 0, 'hayalet iplik çıkmamalı');
});

const lp = pairProject('legacy');
const lpEls = renderDiagram(lp.state);

t('grubu olmayan eski wire.twisted kablosu da büküm işareti alır', () => {
  const tw = hasCls(lpEls, 'wire-line').filter((e) => e.cls.indexOf('twisted') >= 0);
  eq(tw.length, 1, 'eski bükümlü kablo örgülenmedi');
  ok(curvatureFlips(pointsOf(tw[0].attrs.d)) >= 6, 'eski bükümlü kablo salınmıyor');
  eq(hasCls(lpEls, 'wire-twist-ghost').length, 1, 'eksik eşin hayalet ipliği yok');
  eq(hasCls(lpEls, 'wire-twist-badge').length, 0, 'grubu olmayan kabloya rozet konmamalı');
});

t('blok şema çiziminde NaN / undefined yok', () => {
  [gpEls, npEls, lpEls].forEach((els) => {
    els.forEach((e) => {
      Object.keys(e.attrs).forEach((k) => {
        ok(!/NaN|undefined/.test(e.attrs[k]), e.tag + '.' + k + ' = ' + e.attrs[k]);
      });
    });
  });
});

t('bükümlü üçlü üç ipliği de örgüler', () => {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4, x: 60, y: 90 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4, x: 640, y: 90 });
  const p1 = HSchema.signalPins(j1), p2 = HSchema.signalPins(j2);
  const ws = [0, 1, 2].map((i) => HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: p1[i].id },
    endB: { kind: 'connector', refId: j2.id, pinId: p2[i].id }, awg: '22', lengthMm: 400
  }));
  HSchema.addWireGroup(s, { type: 'twisted-triple', wireIds: ws.map((w) => w.id) });
  const els = renderDiagram(s);
  eq(hasCls(els, 'wire-line').filter((e) => e.cls.indexOf('twisted') >= 0).length, 3);
  eq(hasCls(els, 'wire-twist-badge')[0].text, 'TT1');
});

/* ================= 2) Wiring diagram ================= */
console.log('\n=== Wiring diagram: örgü hat + grup parantezi ===');

const wdGroup = HWireDrawing.buildSvg(gp.state);
const wdNone = HWireDrawing.buildSvg(np.state);
const wdLegacy = HWireDrawing.buildSvg(lp.state);

function twistStrandsOf(svg) {
  return (svg.match(/<path d="[^"]+" class="wd-twist" stroke="[^"]*" \/>/g) || []);
}

t('bükümlü satırlar iki karşıt fazlı iplikle çizilir', () => {
  /* iki üye × iki iplik = dört yol */
  eq(twistStrandsOf(wdGroup).length, 4, 'iplik sayısı');
});

t('iplikler tek taraflı yay dizisi değil, gerçekten salınıyor', () => {
  twistStrandsOf(wdGroup).forEach((tag) => {
    const d = /d="([^"]+)"/.exec(tag)[1];
    const pts = pointsOf(d);
    const ys = pts.map((p) => p.y);
    const mid = (Math.max.apply(null, ys) + Math.min.apply(null, ys)) / 2;
    ok(ys.some((y) => y > mid + 1) && ys.some((y) => y < mid - 1), 'iplik tek tarafta kalmış');
    ok(curvatureFlips(pts) >= 6, 'iplik salınmıyor');
  });
  /* iki iplik karşıt fazda: aynı x'te biri üstte biri altta */
  const ds = twistStrandsOf(wdGroup).map((tag) => pointsOf(/d="([^"]+)"/.exec(tag)[1]));
  const a = ds[0], b = ds[1];
  let opposite = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (Math.abs(a[i].x - b[i].x) < 0.01 && Math.abs(a[i].y - b[i].y) > 1) opposite++;
  }
  ok(opposite > a.length * 0.5, 'iplikler karşıt fazda değil');
});

t('grup parantezi ve etiketi (TP1) çizilir', () => {
  ok(/class="wd-group-brace"/.test(wdGroup), 'köşeli parantez yok');
  ok(/class="wd-group-label">TP1</.test(wdGroup), 'TP1 etiketi yok');
});

t('grup yokken büküm gösterimi de parantez de çıkmaz', () => {
  ok(!/class="wd-twist"/.test(wdNone), 'büküm ipliği çıkmamalı');
  ok(!/wd-group-brace/.test(wdNone), 'parantez çıkmamalı');
});

t('eski wire.twisted kablosu örgü hat alır, parantez almaz', () => {
  eq(twistStrandsOf(wdLegacy).length, 2, 'tek kablo iki iplik');
  ok(!/wd-group-brace/.test(wdLegacy), 'grubu olmayan kabloya parantez konmamalı');
});

t('satır yerleşimi bozulmadı: her kablo tam olarak bir satır', () => {
  [[wdGroup, gp], [wdNone, np], [wdLegacy, lp]].forEach(([svg, prj]) => {
    const ids = (svg.match(/data-wire="([^"]+)"/g) || []).map((x) => x.slice(11, -1));
    eq(ids.length, prj.state.wires.length, 'satır sayısı');
    eq(new Set(ids).size, ids.length, 'aynı kablo iki kez çizilmiş');
  });
});

t('wiring çiziminde NaN yok ve içerik viewBox içinde', () => {
  [wdGroup, wdNone, wdLegacy].forEach((svg) => {
    ok(!/NaN|undefined/.test(svg), 'NaN var');
    const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    ok(m, 'viewBox yok');
    const w = parseFloat(m[1]), h = parseFloat(m[2]);
    let g;
    const rx = / (?:x|cx|x1|x2)="([-\d.]+)"/g;
    while ((g = rx.exec(svg))) ok(parseFloat(g[1]) <= w, 'x taşıyor: ' + g[1] + ' > ' + w);
    const ry = / (?:y|cy|y1|y2)="([-\d.]+)"/g;
    while ((g = ry.exec(svg))) ok(parseFloat(g[1]) <= h, 'y taşıyor: ' + g[1] + ' > ' + h);
    /* örgü yolları d içinde: onlar da tuvalin içinde kalmalı */
    (svg.match(/class="wd-twist" stroke/g) || []).length;
    (svg.match(/<path d="([^"]+)" class="wd-twist"/g) || []).forEach((tag) => {
      pointsOf(/d="([^"]+)"/.exec(tag)[1]).forEach((p) => {
        ok(p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h, 'örgü tuvalin dışında');
      });
    });
  });
});

/* ================= 3) Montaj çizimi ================= */
console.log('\n=== Montaj çizimi: örgü sembolü + parça etiketi ===');

const asGroup = HAssembly.build(gp.state);
const asNone = HAssembly.build(np.state);
const asLegacy = HAssembly.build(lp.state);

t('bükümlü grup içeren parçada örgü sembolü var', () => {
  ok(/class="as-twist"/.test(asGroup.svg), 'örgü sembolü yok');
  const n = (asGroup.svg.match(/class="as-twist"/g) || []).length;
  ok(n % 2 === 0 && n >= 2, 'örgü iki iplikten oluşmalı, gelen = ' + n);
});

t('parça etiketi bükümlü çifti ve grup referansını yazıyor', () => {
  ok(/bükümlü çift \(TP1\)/.test(asGroup.svg), 'parça etiketinde grup bilgisi yok');
  ok(/damar/.test(asGroup.svg), 'damar sayısı etiketi kayboldu');
});

t('örgü sembolü gerçekten iki karşıt fazlı iplik', () => {
  const ds = (asGroup.svg.match(/<path d="([^"]+)" class="as-twist"/g) || [])
    .map((tag) => pointsOf(/d="([^"]+)"/.exec(tag)[1]));
  ok(ds.length >= 2, 'iplik yolu bulunamadı');
  ok(curvatureFlips(ds[0]) >= 4, 'iplik salınmıyor');
  let opposite = 0;
  for (let i = 0; i < Math.min(ds[0].length, ds[1].length); i++) {
    if (Math.abs(ds[0][i].y - ds[1][i].y) > 1) opposite++;
  }
  ok(opposite > ds[0].length * 0.5, 'iplikler karşıt fazda değil');
});

t('büküm yokken montaj çiziminde örgü sembolü çıkmaz', () => {
  ok(!/as-twist/.test(asNone.svg), 'örgü sembolü çıkmamalı');
  ok(!/bükümlü/.test(asNone.svg), 'büküm notu çıkmamalı');
});

t('eski wire.twisted kablosu montajda da gösterim alır', () => {
  ok(/class="as-twist"/.test(asLegacy.svg), 'örgü sembolü yok');
  ok(/bükümlü damar/.test(asLegacy.svg), 'etiketinde büküm bilgisi yok');
});

t('montaj çiziminde NaN yok ve içerik tuvalin içinde', () => {
  [asGroup, asNone, asLegacy].forEach((r) => {
    ok(!/NaN|undefined/.test(r.svg), 'NaN var');
    const m = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(r.svg);
    ok(m, 'viewBox yok');
    const left = parseFloat(m[1]), top = parseFloat(m[2]), w = parseFloat(m[3]), h = parseFloat(m[4]);
    (r.svg.match(/<path d="([^"]+)" class="as-twist"/g) || []).forEach((tag) => {
      pointsOf(/d="([^"]+)"/.exec(tag)[1]).forEach((p) => {
        ok(p.x >= left && p.x <= left + w, 'örgü yatayda taşıyor: ' + p.x + ' / ' + w);
        ok(p.y >= top && p.y <= top + h, 'örgü dikeyde taşıyor: ' + p.y);
      });
    });
    let g;
    const rx = / (?:x|cx|x1|x2)="([-\d.]+)"/g;
    // Symbol internals may use negative local x inside translated groups.
    // Their world-space lower bounds are checked in the real-browser QA.
    while ((g = rx.exec(r.svg))) ok(parseFloat(g[1]) <= left + w, 'x taşıyor: ' + g[1]);
  });
});

t('örnek proje (demo) üç çizimde de büküm gösterimi üretir', () => {
  const d = HDemo.build();
  ok(d.wires.some((w) => w.twisted), 'ön koşul: örnek projede bükümlü kablo yok');
  ok(/class="wd-twist"/.test(HWireDrawing.buildSvg(d)), 'wiring diagram büküm göstermiyor');
  ok(/class="as-twist"/.test(HAssembly.build(d).svg), 'montaj çizimi büküm göstermiyor');
  ok(hasCls(renderDiagram(d), 'wire-line').some((e) => e.cls.indexOf('twisted') >= 0),
    'blok şema büküm göstermiyor');
});

/* ================= 4) Ölçek ================= */
console.log('\n=== Ölçek (büyük proje) ===');

function bigTwistProject(connCount, wireCount, pairCount) {
  const s = HSchema.createEmpty();
  const conns = [];
  for (let i = 0; i < connCount; i++) {
    conns.push(HSchema.addConnector(s, { refDes: 'J' + (i + 1), pinCount: 12, x: (i % 6) * 320, y: Math.floor(i / 6) * 420 }));
  }
  const wires = [];
  for (let i = 0; i < wireCount; i++) {
    const a = conns[i % connCount];
    const b = conns[(i + 1 + (i % 3)) % connCount];
    wires.push(HSchema.addWire(s, {
      endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[i % 12].id },
      endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[(i + 5) % 12].id },
      awg: '22', lengthMm: 200 + i
    }));
  }
  for (let i = 0; i < pairCount && 2 * i + 1 < wires.length; i++) {
    HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[2 * i].id, wires[2 * i + 1].id] });
  }
  return s;
}

t('30 konektör / 160 kablo / 40 bükümlü çift makul sürede çizilir', () => {
  const s = bigTwistProject(30, 160, 40);
  eq(s.wireGroups.length, 40, 'grup sayısı');
  const t0 = Date.now();
  const els = renderDiagram(s);
  const t1 = Date.now();
  const wd = HWireDrawing.buildSvg(s);
  const t2 = Date.now();
  const as = HAssembly.build(s);
  const t3 = Date.now();

  eq(hasCls(els, 'wire-line').filter((e) => e.cls.indexOf('twisted') >= 0).length, 80, 'örgülü kablo sayısı');
  ok(/class="wd-twist"/.test(wd), 'wiring büküm yok');
  ok(/class="as-twist"/.test(as.svg), 'montaj büküm yok');
  ok(!/NaN/.test(wd) && !/NaN/.test(as.svg), 'NaN var');

  const total = t3 - t0;
  console.log('      (blok şema ' + (t1 - t0) + ' ms, wiring ' + (t2 - t1) + ' ms, montaj ' + (t3 - t2) + ' ms)');
  ok(total < 15000, 'toplam süre çok uzun: ' + total + ' ms');
});

t('grup silinince gösterim de kalkar', () => {
  const p = pairProject('group');
  HSchema.removeWireGroup(p.state, p.group.id);
  const els = renderDiagram(p.state);
  eq(hasCls(els, 'wire-line').filter((e) => e.cls.indexOf('twisted') >= 0).length, 0, 'blok şemada örgü kaldı');
  ok(!/class="wd-twist"/.test(HWireDrawing.buildSvg(p.state)), 'wiring büküm kaldı');
  ok(!/as-twist/.test(HAssembly.build(p.state).svg), 'montaj büküm kaldı');
});

console.log('\n' + (fail ? '❌' : '✅') + ' ' + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
