/* Kanvas yerleşimi testleri — sürükleme sınırları + otomatik yerleşim
 *
 * Kapsam (hepsi ui/diagram.js içinde):
 *   · Dünya sınırları — öğeler NEGATİF koordinata (sol / üst) taşınabilir mi,
 *     fitToView negatif koordinatlı projeyi doğru sığdırıyor mu
 *   · HDiagram.autoArrangePositions — SAF yerleşim hesabı: çakışmasızlık,
 *     determinizm, state'e dokunmama, ayrı demet gruplarının ayrışması,
 *     boş / tek öğeli projede çökmeme
 *   · HDiagram.autoArrange — hesabı kanvasa uygulama ve geri alınabilirlik
 *     (tek onChange etiketi)
 *
 * Sahte DOM kalıbı viewsearch-test.js ile aynıdır: diagram.js gerçek bir SVG
 * ağacı kurar, biz onu bellekte tutulan basit düğümlerle besleriz. Böylece
 * sürükleme ve çizim yolları tarayıcı olmadan çalıştırılabilir.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');

const FILES = ['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js',
  'core/schema.js', 'core/numbering.js', 'render/symbols.js', 'render/face.js',
  'data/library.js', 'data/inserts.js', 'data/wirespec.js', 'data/cables.js',
  'core/migrate.js', 'data/teststd.js', 'core/derive.js', 'core/drc.js', 'core/demo.js',
  'ui/diagram.js'];

/* ================= Sahte DOM ================= */

function makeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    attrs: {},
    style: {},
    textContent: '',
    innerHTML: '',
    parentNode: null,
    classes: {},
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) {
      const i = this.children.indexOf(c);
      if (i >= 0) this.children.splice(i, 1);
      c.parentNode = null;
      return c;
    },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() { },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    closest() { return null; },
    focus() { },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; }
  };
  Object.defineProperty(node, 'firstChild', {
    get() { return this.children.length ? this.children[0] : null; }
  });
  node.classList = {
    add(c) { node.classes[c] = true; },
    remove(c) { delete node.classes[c]; },
    contains(c) { return !!node.classes[c]; },
    toggle(c, on) {
      const next = on == null ? !node.classes[c] : !!on;
      if (next) node.classes[c] = true; else delete node.classes[c];
      return next;
    }
  };
  return node;
}

/* Belge düzeyindeki dinleyiciler tutulur: sürükleme mousemove / mouseup'ı
 * document üzerine bağlar, testler onları elle tetikler. */
function makeDocument(docListeners) {
  return {
    createElementNS: (ns, tag) => makeNode(tag),
    createElement: (tag) => makeNode(tag),
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: (type, fn) => { (docListeners[type] = docListeners[type] || []).push(fn); },
    removeEventListener: (type, fn) => {
      const l = docListeners[type];
      if (!l) return;
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    },
    body: makeNode('body'),
    activeElement: null
  };
}

/* ================= Sandbox ================= */

function makeSandbox(store) {
  const backing = store || {};
  const docListeners = {};
  const sandbox = {
    console,
    localStorage: {
      getItem: (k) => (k in backing ? backing[k] : null),
      setItem: (k, v) => { backing[k] = String(v); },
      removeItem: (k) => { delete backing[k]; }
    },
    document: makeDocument(docListeners),
    addEventListener: () => { },
    removeEventListener: () => { },
    matchMedia: () => ({ matches: false }),
    setTimeout, clearTimeout,
    Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  FILES.forEach((rel) => {
    vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });
  });
  sandbox.__store = backing;
  sandbox.__docListeners = docListeners;
  return sandbox;
}

/* Kanvası bağlanmış, sürükleme yapılabilen bir ortam. */
function makeCanvas() {
  const sb = makeSandbox();
  const svgEl = makeNode('svg');
  let cur = sb.HSchema.createEmpty();
  const changes = [];
  sb.HDiagram.init({
    svg: svgEl,
    getState: () => cur,
    onChange: (label) => changes.push(label),
    onEdit: () => { },
    onSelectionChange: () => { }
  });
  const fire = (type, evt) => {
    (sb.__docListeners[type] || []).slice().forEach((fn) => fn(evt));
  };
  return {
    sb: sb,
    svg: svgEl,
    changes: changes,
    setState: (s) => { cur = s; },
    getState: () => cur,
    /* Bir varlığı ekran üstünde (dx, dy) kadar sürükler. */
    drag: (kind, id, dx, dy) => {
      const obj = sb.HSchema.findEntity(cur, kind, id);
      const startEvt = {
        button: 0, clientX: obj.x, clientY: obj.y,
        ctrlKey: false, metaKey: false,
        preventDefault() { }, stopPropagation() { }
      };
      /* Gerçek yol izlenir: çizilen SVG düğümünün mousedown dinleyicisi
       * tetiklenir, sonra document üzerindeki mousemove / mouseup. */
      fireMouseDown(svgEl, kind, id, startEvt);
      fire('mousemove', { clientX: obj.x + dx, clientY: obj.y + dy });
      fire('mouseup', {});
    }
  };
}

/* startDrag dışa açık değildir; çizilen SVG düğümündeki mousedown
 * dinleyicisine ulaşmak için ağaç taranır. */
function fireMouseDown(svgEl, kind, id, evt) {
  const groupClass = { connector: 'conn-group', terminal: 'term-group', node: 'node-group', component: 'comp-group' }[kind];
  const found = findGroup(svgEl, groupClass, id);
  if (!found) throw new Error(kind + ' ' + id + ' için çizim düğümü bulunamadı');
  /* Konektörde sürükleme başlık çubuğundadır, diğerlerinde gövde. */
  const targets = found.children.filter((c) => (c.listeners.mousedown || []).length);
  const target = kind === 'connector'
    ? targets.find((c) => (c.attrs.class || '').indexOf('conn-title-bar') >= 0)
    : targets[0];
  if (!target) throw new Error(kind + ' ' + id + ' için mousedown dinleyicisi yok');
  target.listeners.mousedown[0](evt);
}

function findGroup(node, cls, id) {
  if (!node) return null;
  if ((node.attrs.class || '').indexOf(cls) >= 0 && node.attrs['data-id'] === id) return node;
  for (let i = 0; i < node.children.length; i++) {
    const r = findGroup(node.children[i], cls, id);
    if (r) return r;
  }
  return null;
}

/* ================= Test çatısı ================= */

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const base = makeSandbox();
const { HSchema, HDiagram, HDemo } = base;

/* ================= Kurulum yardımcıları ================= */

function conn(s, refDes, pinCount, extra) {
  return HSchema.addConnector(s, Object.assign({ refDes: refDes, pinCount: pinCount || 4 }, extra || {}));
}

function wire(s, a, ai, b, bi) {
  return HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[ai].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[bi].id },
    lengthMm: 250
  });
}

/* Zincir: J1 — J2 — J3 (tek demet) */
function chainState(S) {
  const H = (S || base).HSchema;
  const s = H.createEmpty();
  const j1 = H.addConnector(s, { refDes: 'J1', pinCount: 4, x: 500, y: 500 });
  const j2 = H.addConnector(s, { refDes: 'J2', pinCount: 4, x: 900, y: 500 });
  const j3 = H.addConnector(s, { refDes: 'J3', pinCount: 4, x: 1300, y: 500 });
  const W = (a, ai, b, bi) => H.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: H.signalPins(a)[ai].id },
    endB: { kind: 'connector', refId: b.id, pinId: H.signalPins(b)[bi].id },
    lengthMm: 300
  });
  W(j1, 0, j2, 0); W(j1, 1, j2, 1);
  W(j2, 2, j3, 0); W(j2, 3, j3, 1);
  return { state: s, j1: j1, j2: j2, j3: j3 };
}

/* İki bağımsız demet: (J1—J2) ve (J8—J9) */
function twoGroupState() {
  const s = HSchema.createEmpty();
  const j1 = conn(s, 'J1', 4, { x: 100, y: 100 });
  const j2 = conn(s, 'J2', 4, { x: 400, y: 100 });
  const j8 = conn(s, 'J8', 4, { x: 100, y: 600 });
  const j9 = conn(s, 'J9', 4, { x: 400, y: 600 });
  wire(s, j1, 0, j2, 0);
  wire(s, j8, 0, j9, 0);
  return { state: s, j1: j1, j2: j2, j8: j8, j9: j9 };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/* Yerleşim sonucundaki tüm alan çiftlerini denetler. */
function firstOverlap(pos) {
  const ids = Object.keys(pos);
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (rectsOverlap(pos[ids[i]].box, pos[ids[j]].box)) return ids[i] + ' ↔ ' + ids[j];
    }
  }
  return null;
}

/* ================= 1) İŞ A — dünya sınırları ================= */

console.log('\n--- Dünya sınırları: sola / yukarı taşıma ---');

t('Öğe negatif x/y konumuna taşınabilir', () => {
  const c = makeCanvas();
  const s = c.sb.HSchema.createEmpty();
  const j1 = c.sb.HSchema.addConnector(s, { refDes: 'J1', pinCount: 4, x: 200, y: 200 });
  c.setState(s);
  c.sb.HDiagram.render();
  c.drag('connector', j1.id, -600, -500);
  ok(j1.x < 0, 'x negatife inmedi: ' + j1.x);
  ok(j1.y < 0, 'y negatife inmedi: ' + j1.y);
});

t('Sürükleme tek bir "tasi" geçmiş adımı üretir', () => {
  const c = makeCanvas();
  const s = c.sb.HSchema.createEmpty();
  const j1 = c.sb.HSchema.addConnector(s, { refDes: 'J1', pinCount: 4, x: 200, y: 200 });
  c.setState(s);
  c.sb.HDiagram.render();
  c.drag('connector', j1.id, -400, -400);
  eq(c.changes.length, 1, 'değişiklik sayısı');
  eq(c.changes[0], 'tasi');
});

t('Çoklu seçim sola taşınırken göreli konumlar korunur', () => {
  const c = makeCanvas();
  const H = c.sb.HSchema;
  const s = H.createEmpty();
  const j1 = H.addConnector(s, { refDes: 'J1', pinCount: 4, x: 300, y: 300 });
  const j2 = H.addConnector(s, { refDes: 'J2', pinCount: 4, x: 700, y: 460 });
  c.setState(s);
  c.sb.HDiagram.setSelections([{ type: 'connector', id: j1.id }, { type: 'connector', id: j2.id }]);
  c.drag('connector', j1.id, -800, -700);
  eq(j2.x - j1.x, 400, 'yatay fark');
  eq(j2.y - j1.y, 160, 'dikey fark');
  ok(j1.x < 0 && j1.y < 0, 'grup negatife geçmedi');
});

t('Sürükleme geniş dünya sınırının dışına çıkmaz', () => {
  const c = makeCanvas();
  const H = c.sb.HSchema;
  const s = H.createEmpty();
  const j1 = H.addConnector(s, { refDes: 'J1', pinCount: 4, x: 0, y: 0 });
  c.setState(s);
  c.sb.HDiagram.render();
  c.drag('connector', j1.id, -5000000, -5000000);
  eq(j1.x, -100000, 'sol sınır');
  eq(j1.y, -100000, 'üst sınır');
});

t('fitToView negatif koordinatlı projede sığdırır', () => {
  const c = makeCanvas();
  const H = c.sb.HSchema;
  const s = H.createEmpty();
  H.addConnector(s, { refDes: 'J1', pinCount: 4, x: -900, y: -700 });
  H.addConnector(s, { refDes: 'J2', pinCount: 4, x: -300, y: -200 });
  c.setState(s);
  c.sb.HDiagram.fitToView();
  const v = c.sb.HDiagram.getView();
  ok(isFinite(v.zoom) && v.zoom > 0, 'yakınlaştırma geçersiz: ' + v.zoom);
  ok(isFinite(v.panX) && isFinite(v.panY), 'kaydırma geçersiz');
  /* Sol üst köşedeki kutu ekranın içinde kalmalı (pay 60 px). */
  const sx = -900 * v.zoom + v.panX;
  const sy = -700 * v.zoom + v.panY;
  ok(sx >= 0 && sx <= 1200, 'x ekran dışında: ' + sx);
  ok(sy >= 0 && sy <= 800, 'y ekran dışında: ' + sy);
});

t('Negatif koordinat kaydet / aç turunda korunur', () => {
  const s = HSchema.createEmpty();
  const j1 = conn(s, 'J1', 4, { x: -1240, y: -880 });
  const round = base.HMigrate.migrate(JSON.parse(JSON.stringify(s)));
  const back = round.connectors.find((k) => k.id === j1.id);
  eq(back.x, -1240, 'x korunmadı');
  eq(back.y, -880, 'y korunmadı');
});

/* ================= 2) İŞ B — saf yerleşim hesabı ================= */

console.log('\n--- Otomatik yerleşim: saf hesap ---');

t('Boş projede boş sonuç döner, çökmez', () => {
  const pos = HDiagram.autoArrangePositions(HSchema.createEmpty());
  eq(Object.keys(pos).length, 0);
});

t('Tek öğeli projede çökmez ve konum üretir', () => {
  const s = HSchema.createEmpty();
  const j1 = conn(s, 'J1', 4);
  const pos = HDiagram.autoArrangePositions(s);
  eq(Object.keys(pos).length, 1);
  ok(isFinite(pos[j1.id].x) && isFinite(pos[j1.id].y), 'konum sayı değil');
});

t('Her varlığın konumu tanımlı bir sayıdır', () => {
  const s = HDemo.build ? HDemo.build() : HDemo.createDemo();
  const pos = HDiagram.autoArrangePositions(s);
  const items = HSchema.placedEntities(s);
  eq(Object.keys(pos).length, items.length, 'konum sayısı varlık sayısına eşit değil');
  items.forEach((it) => {
    const p = pos[it.obj.id];
    ok(p, it.obj.id + ' için konum yok');
    ok(typeof p.x === 'number' && isFinite(p.x), it.obj.refDes + ' x sayı değil');
    ok(typeof p.y === 'number' && isFinite(p.y), it.obj.refDes + ' y sayı değil');
  });
});

t('Örnek projede hiçbir kutu çakışmıyor', () => {
  const s = HDemo.build ? HDemo.build() : HDemo.createDemo();
  const pos = HDiagram.autoArrangePositions(s);
  const bad = firstOverlap(pos);
  ok(!bad, 'çakışan kutular: ' + bad);
});

t('Zincirde de kutular çakışmıyor', () => {
  const { state } = chainState();
  const bad = firstOverlap(HDiagram.autoArrangePositions(state));
  ok(!bad, 'çakışan kutular: ' + bad);
});

t('Terminal / nokta / eleman karışık projede çakışma yok', () => {
  const s = HSchema.createEmpty();
  const j1 = conn(s, 'J1', 8);
  const n1 = HSchema.addNode(s, { refDes: 'SP1', type: 'splice' });
  const t1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  const c1 = HSchema.addComponent(s, { refDes: 'D1', type: 'diode' });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'node', refId: n1.id }
  });
  HSchema.addWire(s, {
    endA: { kind: 'node', refId: n1.id },
    endB: { kind: 'terminal', refId: t1.id }
  });
  HSchema.addWire(s, {
    endA: { kind: 'node', refId: n1.id },
    endB: { kind: 'component', refId: c1.id, pinId: c1.pins[0].id }
  });
  const bad = firstOverlap(HDiagram.autoArrangePositions(s));
  ok(!bad, 'çakışan kutular: ' + bad);
});

t('Aynı state iki kez çalıştırılınca aynı sonuç (determinizm)', () => {
  const s = HDemo.build ? HDemo.build() : HDemo.createDemo();
  const a = HDiagram.autoArrangePositions(s);
  const b = HDiagram.autoArrangePositions(s);
  eq(JSON.stringify(b), JSON.stringify(a), 'iki çalıştırma farklı sonuç verdi');
});

t('Başlangıç konumları farklı olsa da sonuç aynı', () => {
  const one = chainState().state;
  const two = chainState().state;
  /* İkinci projede kutular başka yere dağıtılır; yerleşim yalnızca
   * bağlantı grafiğine ve proje sırasına bakmalı. */
  two.connectors.forEach((c, i) => { c.x = -2000 + i * 37; c.y = 800 - i * 91; });
  const a = HDiagram.autoArrangePositions(one);
  const b = HDiagram.autoArrangePositions(two);
  const key = (st, pos) => st.connectors.map((c) => c.refDes + ':' + pos[c.id].x + ',' + pos[c.id].y).join('|');
  eq(key(two, b), key(one, a), 'başlangıç konumu sonucu değiştirdi');
});

t('Saf fonksiyon state\'i değiştirmez', () => {
  const s = HDemo.build ? HDemo.build() : HDemo.createDemo();
  const before = JSON.stringify(s);
  HDiagram.autoArrangePositions(s);
  eq(JSON.stringify(s), before, 'state değişti');
});

t('Ayrı demet grupları ayrı bantlara ayrışır', () => {
  const { state, j1, j2, j8, j9 } = twoGroupState();
  const pos = HDiagram.autoArrangePositions(state);
  const bottomA = Math.max(pos[j1.id].box.y + pos[j1.id].box.h, pos[j2.id].box.y + pos[j2.id].box.h);
  const topB = Math.min(pos[j8.id].box.y, pos[j9.id].box.y);
  ok(topB > bottomA, 'ikinci demet birincinin altına inmedi (' + topB + ' <= ' + bottomA + ')');
  /* Aynı demetin iki ucu yan yana (aynı bantta) durmalı. */
  ok(Math.abs(pos[j1.id].box.y - pos[j2.id].box.y) < 400, 'aynı demet ayrı bantlara düştü');
});

t('Bağlantısız öğeler en alttaki serbest ızgaraya iner', () => {
  const { state, j1 } = twoGroupState();
  const free = conn(state, 'J20', 4, { x: 0, y: 0 });
  const pos = HDiagram.autoArrangePositions(state);
  ok(pos[free.id].box.y > pos[j1.id].box.y, 'serbest öğe yukarıda kaldı');
});

t('Bağlı demet soldan sağa akar (sütunlaşma)', () => {
  const { state, j1, j2, j3 } = chainState();
  const pos = HDiagram.autoArrangePositions(state);
  const xs = [pos[j1.id].x, pos[j2.id].x, pos[j3.id].x].slice().sort((a, b) => a - b);
  eq(new Set(xs).size, 3, 'üç konektör üç ayrı sütunda olmalı');
  ok(xs[1] - xs[0] >= 230, 'sütun aralığı çok dar');
});

t('Beş serbest uç konektörün sağında tek sütunda, pin sırasına göre açılır', () => {
  const c = makeCanvas();
  const H = c.sb.HSchema, diagram = c.sb.HDiagram;
  const state = H.createEmpty();
  const connector = H.addConnector(state, { refDes: 'J1', pinCount: 5 });
  const ends = [5, 2, 1, 4, 3].map((number) =>
    H.addTerminal(state, { refDes: 'E' + number, type: 'loose' }));
  const wires = [0, 3, 1, 4, 2].map((i) => {
    const pin = { kind: 'connector', refId: connector.id, pinId: H.signalPins(connector)[i].id };
    const end = { kind: 'terminal', refId: ends[i].id };
    return H.addWire(state, i % 2 ? { endA: pin, endB: end } : { endA: end, endB: pin });
  });
  const positions = diagram.autoArrangePositions(state);
  const root = positions[connector.id];
  ok(!firstOverlap(positions));
  ok(ends.every((end) => positions[end.id].x === positions[ends[0].id].x));
  ok(root.x < positions[ends[0].id].x);
  const rows = ends.map((end) => positions[end.id].y);
  eq(JSON.stringify(rows), JSON.stringify(rows.slice().sort((a, b) => a - b)));
  for (let i = 1; i < rows.length; i++) eq(rows[i] - rows[i - 1], rows[1] - rows[0]);

  state.wires.reverse();
  state.terminals.reverse();
  ok(Object.keys(positions).every((id) =>
    JSON.stringify(positions[id]) === JSON.stringify(diagram.autoArrangePositions(state)[id])));

  c.setState(state);
  diagram.autoArrange();
  const bends = wires.map((wire) => {
    const points = diagram.wireRoutePoints(state, wire);
    return points.slice(1).flatMap((last, i) => {
      const first = points[i];
      return first.x === last.x && first.y !== last.y ? [{
        x: last.x, top: Math.min(first.y, last.y), bottom: Math.max(first.y, last.y)
      }] : [];
    });
  });
  for (let i = 0; i < bends.length; i++) {
    for (let j = i + 1; j < bends.length; j++) {
      ok(!bends[i].some((a) => bends[j].some((b) =>
        a.x === b.x && a.top < b.bottom && b.top < a.bottom)), 'ayrı teller aynı düşey şeritte');
    }
  }
});

t('Kayıtlı demet noktası bağlı sütunda, bağlantısız parçalar ayrı ızgarada kalır', () => {
  const s = HSchema.createEmpty();
  const j1 = conn(s, 'J1', 1);
  const j2 = conn(s, 'J2', 1);
  const guide = HSchema.addNode(s, { refDes: 'BP1', type: 'breakout' });
  const loose = HSchema.addNode(s, { refDes: 'BP2', type: 'breakout' });
  const w = wire(s, j1, 0, j2, 0);
  w.route = [guide.id];
  const original = JSON.stringify(s);
  const pos = HDiagram.autoArrangePositions(s);
  ok(pos[j1.id].x < pos[guide.id].x && pos[guide.id].x < pos[j2.id].x, 'kayıtlı ara nokta ayrı kümeye atıldı');
  ok(pos[loose.id].box.y > pos[j1.id].box.y + pos[j1.id].box.h, 'serbest ızgara aynı bantta kaldı');
  eq(JSON.stringify(s), original);
});

t('Kopuk uç referansı olan kablo çökmeye yol açmaz', () => {
  const { state, j1 } = twoGroupState();
  state.wires.push({
    id: 'w-hayalet', endA: { kind: 'connector', refId: j1.id, pinId: 'yok' },
    endB: { kind: 'connector', refId: 'silinmis-konektor', pinId: 'yok' }
  });
  const pos = HDiagram.autoArrangePositions(state);
  ok(pos[j1.id], 'yerleşim üretilmedi');
});

/* ================= 3) İŞ B — kanvasa uygulama ================= */

console.log('\n--- Otomatik yerleşim: uygulama ---');

t('autoArrange konumları state\'e yazar', () => {
  const c = makeCanvas();
  const { state, j1 } = chainState(c.sb);
  c.setState(state);
  const pos = c.sb.HDiagram.autoArrangePositions(state);
  const n = c.sb.HDiagram.autoArrange();
  ok(n > 0, 'hiçbir öğe taşınmadı');
  eq(j1.x, pos[j1.id].x, 'x uygulanmadı');
  eq(j1.y, pos[j1.id].y, 'y uygulanmadı');
});

t('Tek geri alma adımı üretilir (otomatik-yerlesim)', () => {
  const c = makeCanvas();
  const { state } = chainState(c.sb);
  c.setState(state);
  c.sb.HDiagram.autoArrange();
  eq(c.changes.length, 1, 'değişiklik sayısı');
  eq(c.changes[0], 'otomatik-yerlesim');
});

t('İkinci çalıştırma değişiklik üretmez (kararlı nokta)', () => {
  const c = makeCanvas();
  const { state } = chainState(c.sb);
  c.setState(state);
  c.sb.HDiagram.autoArrange();
  const n2 = c.sb.HDiagram.autoArrange();
  eq(n2, 0, 'ikinci çalıştırma yine taşıdı');
  eq(c.changes.length, 1, 'gereksiz geçmiş adımı eklendi');
});

t('Boş projede autoArrange 0 döner, geçmişe dokunmaz', () => {
  const c = makeCanvas();
  c.setState(c.sb.HSchema.createEmpty());
  eq(c.sb.HDiagram.autoArrange(), 0);
  eq(c.changes.length, 0);
});

t('Yerleşim sonrası öğeler yine elle taşınabilir', () => {
  const c = makeCanvas();
  const { state, j1 } = chainState(c.sb);
  c.setState(state);
  c.sb.HDiagram.autoArrange();
  c.sb.HDiagram.render();
  const x0 = j1.x, y0 = j1.y;
  c.drag('connector', j1.id, -300, -200);
  ok(j1.x < x0 && j1.y < y0, 'yerleşimden sonra taşınamadı');
});

/* ================= Sonuç ================= */

console.log('\n' + (fail
  ? '❌ ' + fail + ' test başarısız, ' + pass + ' test geçti'
  : '✅ ' + pass + ' testin tamamı geçti'));
process.exit(fail ? 1 : 0);
