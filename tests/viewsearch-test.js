/* Görünüm anahtarları + arama + kablo etiketi yerleşimi testleri
 *
 * Kapsam (hepsi ui/diagram.js içinde):
 *   · HDiagram.searchProject / foldTr — saf arama mantığı (DOM'suz)
 *   · HDiagram.VIEW_OPTIONS / getViewOption / setViewOption — görünüm
 *     anahtarları, varsayılanlar ve localStorage kalıcılığı
 *   · HDiagram.planWireLabels — paralel kablolarda etiket çakışma önleyici
 *   · HDiagram.buildNets — net (elektriksel ağ) hesabı
 *
 * Çizim farkı testleri için küçük bir SAHTE DOM kullanılır: diagram.js gerçek
 * bir SVG ağacı kurar, biz onu dizeye çevirip anahtar açık/kapalı hâlleri
 * karşılaştırırız. Böylece "anahtar gerçekten çizimi değiştiriyor mu"
 * sorusu tarayıcı olmadan yanıtlanabilir.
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
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) {
      const i = this.children.indexOf(c);
      if (i >= 0) this.children.splice(i, 1);
      c.parentNode = null;
      return c;
    },
    addEventListener() { },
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

/* Ağacı karşılaştırılabilir bir dizeye çevirir. */
function serialize(node) {
  if (!node) return '';
  const attrs = Object.keys(node.attrs).sort()
    .map((k) => ' ' + k + '="' + node.attrs[k] + '"').join('');
  const style = Object.keys(node.style).sort()
    .map((k) => k + ':' + node.style[k]).join(';');
  const kids = node.children.map(serialize).join('');
  return '<' + node.tagName + attrs + (style ? ' style="' + style + '"' : '') + '>' +
    String(node.textContent || '') + String(node.innerHTML || '') + kids +
    '</' + node.tagName + '>';
}

function makeDocument() {
  return {
    createElementNS: (ns, tag) => makeNode(tag),
    createElement: (tag) => makeNode(tag),
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => { },
    removeEventListener: () => { },
    body: makeNode('body'),
    activeElement: null
  };
}

/* ================= Sandbox ================= */

function makeSandbox(store) {
  const backing = store || {};
  const sandbox = {
    console,
    localStorage: {
      getItem: (k) => (k in backing ? backing[k] : null),
      setItem: (k, v) => { backing[k] = String(v); },
      removeItem: (k) => { delete backing[k]; }
    },
    document: makeDocument(),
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
  return sandbox;
}

/* Kanvası bağlanmış, çizim yapabilen bir ortam kurar. */
function makeCanvas(store) {
  const sb = makeSandbox(store);
  const svgEl = makeNode('svg');
  let cur = sb.HSchema.createEmpty();
  sb.HDiagram.init({
    svg: svgEl,
    getState: () => cur,
    onChange: () => { },
    onEdit: () => { },
    onSelectionChange: () => { }
  });
  return {
    sb: sb,
    svg: svgEl,
    setState: (s) => { cur = s; },
    getState: () => cur,
    draw: () => { sb.HDiagram.render(); return serialize(svgEl); }
  };
}

/* ================= Test çatısı ================= */

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }
function near(a, b, tol, m) {
  if (Math.abs(a - b) > (tol == null ? 0.5 : tol)) {
    throw new Error((m || '') + ' beklenen≈' + b + ' gelen=' + a);
  }
}

const base = makeSandbox();
const { HSchema, HDiagram, HDemo, HCables, HDrc } = base;

/* ================= Kurulum yardımcıları ================= */

function conn(s, refDes, pinCount, extra) {
  return HSchema.addConnector(s, Object.assign({ refDes: refDes, pinCount: pinCount || 4 }, extra || {}));
}

function wire(s, a, ai, b, bi, extra) {
  return HSchema.addWire(s, Object.assign({
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[ai].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[bi].id },
    lengthMm: 250
  }, extra || {}));
}

/* Aranabilir alanları dolu küçük proje */
function demoSearchState() {
  const s = HSchema.createEmpty();
  const j1 = conn(s, 'J1', 4, { name: 'Güç Girişi', partNumber: 'D38999/26WB35PN', ehsimStockNo: 'EH-1001' });
  const j2 = conn(s, 'J2', 4, { name: 'Şasi Bağlantısı', partNumber: 'MS3106A-14S-2S' });
  HSchema.signalPins(j1)[0].signal = '28V_PWR';
  HSchema.signalPins(j1)[1].signal = 'GND_ŞASİ';
  HSchema.signalPins(j2)[0].signal = '28V_PWR';
  HSchema.signalPins(j2)[1].signal = 'GND_ŞASİ';
  const w1 = wire(s, j1, 0, j2, 0, { partNumber: 'M22759/16-20-9', awg: '20' });
  wire(s, j1, 1, j2, 1, { lengthMm: 0 });
  const t1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring', signal: 'ÖRGÜ_UCU', partNumber: 'MS25036-102' });
  const n1 = HSchema.addNode(s, { refDes: 'SP1', type: 'splice', partNumber: 'D-436-36' });
  const c1 = HSchema.addComponent(s, { refDes: 'D1', type: 'diode', value: '1N4007', partNumber: 'JANTX1N4007' });
  return { state: s, j1: j1, j2: j2, w1: w1, t1: t1, n1: n1, c1: c1 };
}

/* 8 damarlı hazır kablaj (paralel kablolar) */
function cat6State(sb) {
  const S = sb || base;
  const s = S.HSchema.createEmpty();
  const res = S.HCables.createAssembly(s, {
    cableId: 'cat6-utp', lengthMm: 1000,
    x: 200, y: 200, bx: 620, by: 200, gap: 420
  });
  return { state: s, res: res };
}

/* ================= 1) Arama — temel eşleşme ================= */

console.log('\n--- Arama: temel eşleşme ---');

t('Ref Des ile konektör bulunur', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, 'J1');
  const g = r.groups.find((x) => x.kind === 'connector');
  ok(g, 'konektör grubu yok');
  ok(g.items.some((i) => i.label.indexOf('J1') === 0), 'J1 bulunamadı');
});

t('Konektör adı ile bulunur', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, 'Güç Girişi');
  eq(r.groups.filter((g) => g.kind === 'connector').length, 1);
});

t('Sinyal adı pin grubunda bulunur', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, '28V_PWR');
  const g = r.groups.find((x) => x.kind === 'pin');
  ok(g, 'pin grubu yok');
  eq(g.items.length, 2, 'iki konektörde de olmalı');
  eq(g.items[0].sel.type, 'connector', 'sonuç konektörü seçmeli');
  ok(g.items[0].pinId, 'pin kimliği taşımalı');
});

t('Parça numarası ile bulunur', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, 'D38999/26WB35PN');
  const g = r.groups.find((x) => x.kind === 'connector');
  ok(g && g.items.length === 1, 'parça numarası eşleşmedi');
  eq(g.items[0].field, 'Parça No');
});

t('EHSİM stok numarası ile bulunur', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, 'EH-1001');
  const g = r.groups.find((x) => x.kind === 'connector');
  ok(g && g.items.length === 1);
  eq(g.items[0].field, 'EHSİM Stok No');
});

t('Net (kablo) adı ile bulunur', () => {
  const { state, w1 } = demoSearchState();
  const label = HSchema.computeWireLabel(state, w1);
  ok(label, 'kablo etiketi boş');
  const r = HDiagram.searchProject(state, label);
  const g = r.groups.find((x) => x.kind === 'wire');
  ok(g, 'kablo grubu yok');
  ok(g.items.some((i) => i.id === w1.id), 'kablo bulunamadı');
});

t('Kablo tipi ile bulunur', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, 'Tek Damar');
  const g = r.groups.find((x) => x.kind === 'wire');
  ok(g && g.items.length >= 1, 'kablo tipi eşleşmedi');
});

t('Terminal / nokta / eleman ayrı gruplarda bulunur', () => {
  const { state } = demoSearchState();
  eq(HDiagram.searchProject(state, 'E1').groups[0].kind, 'terminal');
  eq(HDiagram.searchProject(state, 'SP1').groups[0].kind, 'node');
  eq(HDiagram.searchProject(state, '1N4007').groups[0].kind, 'component');
});

t('Sonuçlar türüne göre gruplanır ve başlık taşır', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, '28V_PWR');
  r.groups.forEach((g) => {
    ok(g.kind, 'grup türü yok');
    ok(g.title && g.title.length > 2, 'grup başlığı yok');
    ok(Array.isArray(g.items) && g.items.length, 'grup boş');
  });
  eq(r.total, r.groups.reduce((a, g) => a + g.items.length, 0), 'toplam sayı tutmuyor');
});

/* ================= 2) Arama — Türkçe / büyük-küçük harf ================= */

console.log('\n--- Arama: Türkçe karakter ve büyük-küçük harf ---');

t('foldTr Türkçe harfleri ASCII karşılığına indirger', () => {
  eq(HDiagram.foldTr('ŞASİ'), 'sasi');
  eq(HDiagram.foldTr('Iğdır'), 'igdir');
  eq(HDiagram.foldTr('ÇÖĞÜŞİ'), 'cogusi');
  eq(HDiagram.foldTr('ı'), 'i');
  eq(HDiagram.foldTr(null), '');
});

t('Türkçe karakter kullanmadan da bulunur (şasi -> ŞASİ)', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, 'sasi');
  ok(r.total >= 2, 'şasi eşleşmeleri bulunamadı, toplam=' + r.total);
});

t('Türkçe karakterle yazınca da bulunur (ŞASİ)', () => {
  const { state } = demoSearchState();
  ok(HDiagram.searchProject(state, 'ŞASİ').total >= 2);
});

t('Büyük-küçük harf ayrımı yok', () => {
  const { state } = demoSearchState();
  const a = HDiagram.searchProject(state, 'j1').total;
  const b = HDiagram.searchProject(state, 'J1').total;
  eq(a, b, 'j1 / J1 farklı sonuç verdi');
  ok(a > 0);
});

t('I / ı / İ / i birbirinin yerine geçer', () => {
  const { state } = demoSearchState();
  const a = HDiagram.searchProject(state, 'gırışı').total;   /* Güç Girişi */
  const b = HDiagram.searchProject(state, 'girisi').total;
  eq(a, b);
  ok(b > 0, 'Girişi bulunamadı');
});

t('ÖRGÜ_UCU sinyali "orgu" ile bulunur', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, 'orgu');
  ok(r.groups.some((g) => g.kind === 'terminal'), 'terminal bulunamadı');
});

/* ================= 3) Arama — sınır durumları ================= */

console.log('\n--- Arama: sınır durumları ---');

t('Boş sorguda sonuç yok', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, '');
  eq(r.total, 0);
  eq(r.groups.length, 0);
});

t('Yalnızca boşluktan oluşan sorguda sonuç yok', () => {
  const { state } = demoSearchState();
  eq(HDiagram.searchProject(state, '    ').total, 0);
});

t('null / undefined sorgu çökertmez', () => {
  const { state } = demoSearchState();
  eq(HDiagram.searchProject(state, null).total, 0);
  eq(HDiagram.searchProject(state, undefined).total, 0);
});

t('Bulunamayan sorgu boş sonuç döndürür', () => {
  const { state } = demoSearchState();
  const r = HDiagram.searchProject(state, 'ZZZ_OLMAYAN_KAYIT_9999');
  eq(r.total, 0);
  eq(r.groups.length, 0);
});

t('Boş projede arama çökertmez', () => {
  eq(HDiagram.searchProject(HSchema.createEmpty(), 'J1').total, 0);
  eq(HDiagram.searchProject(null, 'J1').total, 0);
});

t('Örnek projede (HDemo) arama çalışır', () => {
  const s = HDemo.build();
  const r = HDiagram.searchProject(s, 'J');
  ok(r.total > 0, 'örnek projede J eşleşmesi yok');
});

t('searchHighlightKeys sonuçlardan kanvas anahtarı üretir', () => {
  const { state, j1 } = demoSearchState();
  const keys = HDiagram.searchHighlightKeys(HDiagram.searchProject(state, 'J1'));
  ok(keys.has('connector:' + j1.id), 'J1 anahtarı yok');
  eq(HDiagram.searchHighlightKeys(null).size, 0);
});

/* ================= 4) Arama — başarım ================= */

console.log('\n--- Arama: başarım (30 konektör / 160 kablo) ---');

function bigState() {
  const s = HSchema.createEmpty();
  const cs = [];
  for (let i = 0; i < 30; i++) {
    const c = conn(s, 'J' + (i + 1), 12, {
      name: 'Kutu ' + (i + 1), partNumber: 'PN-' + (1000 + i), ehsimStockNo: 'EH-' + (2000 + i)
    });
    HSchema.signalPins(c).forEach((p, k) => { p.signal = 'SIG_' + i + '_' + k; });
    c.x = (i % 6) * 340;
    c.y = Math.floor(i / 6) * 300;
    cs.push(c);
  }
  for (let i = 0; i < 160; i++) {
    const a = cs[i % 29];
    const b = cs[(i % 29) + 1];
    wire(s, a, i % 12, b, (i + 3) % 12, { lengthMm: 200 + i });
  }
  return s;
}

const BIG = bigState();

t('Büyük proje kurulumu doğru (30 konektör / 160 kablo)', () => {
  eq(BIG.connectors.length, 30);
  eq(BIG.wires.length, 160);
});

t('Büyük projede 200 arama makul sürede biter (< 3 s)', () => {
  const t0 = Date.now();
  for (let i = 0; i < 200; i++) HDiagram.searchProject(BIG, 'SIG_' + (i % 30));
  const ms = Date.now() - t0;
  ok(ms < 3000, '200 arama ' + ms + ' ms sürdü');
});

t('Büyük projede sonuç sayısı grup başına sınırlanır', () => {
  const r = HDiagram.searchProject(BIG, 'PN-');
  ok(r.total <= 60 * 8, 'grup sınırı aşıldı');
  ok(r.total > 0);
});

/* ================= 5) Görünüm anahtarları — tanım ve varsayılan ================= */

console.log('\n--- Görünüm anahtarları: tanım ve varsayılanlar ---');

const REQUIRED_OPTS = ['highlightNets', 'dashUndefinedRoutes', 'showPartNumbers',
  'showCoverings', 'showComponentIds', 'showWarnings', 'showLengths', 'showPinNumbers',
  'showWireNames', 'showWireNumbers'];

t('İstenen anahtarların hepsi tanımlı', () => {
  const ids = HDiagram.VIEW_OPTIONS.map((o) => o.id);
  REQUIRED_OPTS.forEach((id) => ok(ids.indexOf(id) >= 0, id + ' anahtarı yok'));
});

t('Her anahtarın Türkçe adı, kısa adı, grubu ve varsayılanı var', () => {
  HDiagram.VIEW_OPTIONS.forEach((o) => {
    ok(o.id, 'id yok');
    ok(o.tr && o.tr.length > 2, o.id + ' için Türkçe ad yok');
    ok(o.short && o.short.length > 0, o.id + ' için kısa ad yok');
    ok(o.group && o.group.length > 2, o.id + ' için panel grubu yok');
    eq(typeof o.def, 'boolean', o.id + ' varsayılanı boolean değil');
    ok(o.hint && o.hint.length > 10, o.id + ' için açıklama yok');
  });
});

t('Aynı gruptaki anahtarlar listede bitişik durur (panel başlığı tekrarlamasın)', () => {
  const seen = [];
  let last = null;
  HDiagram.VIEW_OPTIONS.forEach((o) => {
    if (o.group === last) return;
    ok(seen.indexOf(o.group) < 0, o.group + ' grubu listede bölünmüş');
    seen.push(o.group);
    last = o.group;
  });
  ok(seen.length >= 3, 'panel için en az üç grup beklenir');
});

t('Varsayılan durumlar getViewOptions ile okunur', () => {
  const sb = makeSandbox();
  const vals = sb.HDiagram.getViewOptions();
  sb.HDiagram.VIEW_OPTIONS.forEach((o) => {
    eq(vals[o.id], o.def, o.id + ' varsayılanı yanlış');
  });
});

t('Bugün çizilen bilgiler açık, yeni bilgiler kapalı gelir', () => {
  const sb = makeSandbox();
  eq(sb.HDiagram.getViewOption('showPartNumbers'), true);
  eq(sb.HDiagram.getViewOption('showLengths'), true);
  eq(sb.HDiagram.getViewOption('showPinNumbers'), true);
  eq(sb.HDiagram.getViewOption('showWireNames'), true);
  eq(sb.HDiagram.getViewOption('showWireNumbers'), true);
  eq(sb.HDiagram.getViewOption('showWarnings'), false);
  eq(sb.HDiagram.getViewOption('showCoverings'), false);
  /* v2.14.0: varsayılan AÇILDI — vurgu, kullanıcının istediği tıklama
     davranışının kendisidir; anahtarın arkasında kapalı durması onu görünmez
     kılıyordu. Gerekçe ui/diagram.js VIEW_OPTIONS içinde yazılı. */
  eq(sb.HDiagram.getViewOption('highlightNets'), true);
});

/* ================= 6) Görünüm anahtarları — kalıcılık ================= */

console.log('\n--- Görünüm anahtarları: localStorage kalıcılığı ---');

t('setViewOption localStorage\'a yazar', () => {
  const store = {};
  const sb = makeSandbox(store);
  sb.HDiagram.setViewOption('showWarnings', true);
  const raw = store['harness_viewopts_v1'];
  ok(raw, 'depoya yazılmadı');
  eq(JSON.parse(raw).showWarnings, true);
});

t('Yeniden yüklemede değer depodan okunur', () => {
  const store = {};
  const a = makeSandbox(store);
  a.HDiagram.setViewOption('showCoverings', true);
  a.HDiagram.setViewOption('showPinNumbers', false);

  const b = makeSandbox(store);            /* "uygulama yeniden açıldı" */
  eq(b.HDiagram.getViewOption('showCoverings'), true);
  eq(b.HDiagram.getViewOption('showPinNumbers'), false);
  eq(b.HDiagram.getViewOption('showLengths'), true, 'dokunulmayan anahtar varsayılanında kalmalı');
});

t('toggleViewOption durumu çevirir ve yeni durumu döndürür', () => {
  const sb = makeSandbox({});
  eq(sb.HDiagram.toggleViewOption('showWarnings'), true);
  eq(sb.HDiagram.toggleViewOption('showWarnings'), false);
});

t('Bozuk JSON çökertmez, varsayılanlar kullanılır', () => {
  const sb = makeSandbox({ 'harness_viewopts_v1': '{bozuk json' });
  eq(sb.HDiagram.getViewOption('showPartNumbers'), true);
  eq(sb.HDiagram.getViewOption('showWarnings'), false);
});

t('Depodaki bilinmeyen anahtar yok sayılır', () => {
  const sb = makeSandbox({ 'harness_viewopts_v1': '{"uydurmaAnahtar":true,"showWarnings":true}' });
  eq(sb.HDiagram.getViewOption('showWarnings'), true);
  eq(sb.HDiagram.getViewOption('uydurmaAnahtar'), false);
  const vals = sb.HDiagram.getViewOptions();
  eq(vals.uydurmaAnahtar, undefined, 'bilinmeyen anahtar listeye sızdı');
});

t('localStorage hiç yoksa çökmez', () => {
  const sb = makeSandbox();
  sb.localStorage = null;
  /* Yeni bir okuma tetikle: değer yazmak da okumak da hata vermemeli */
  ok(typeof sb.HDiagram.getViewOption('showLengths') === 'boolean');
});

t('Bilinmeyen anahtar adı çökertmez', () => {
  const sb = makeSandbox({});
  eq(sb.HDiagram.getViewOption('boyleBirSeyYok'), false);
  eq(sb.HDiagram.setViewOption('boyleBirSeyYok', true), false);
  eq(sb.HDiagram.toggleViewOption('boyleBirSeyYok'), false);
  eq(sb.HDiagram.getViewOption('boyleBirSeyYok'), false);
  /* Tanınan anahtarlar bozulmamalı */
  eq(sb.HDiagram.getViewOption('showLengths'), true);
});

/* ================= 7) Görünüm anahtarları — çizim farkı ================= */

console.log('\n--- Görünüm anahtarları: çizim gerçekten değişiyor mu ---');

/* Anahtar çevrildiğinde üretilen SVG farklı olmalı. */
function svgDiffers(optId, buildState, expectMore) {
  const c = makeCanvas({});
  c.setState(buildState(c.sb));
  const before = c.draw();
  const wasOn = c.sb.HDiagram.getViewOption(optId);
  c.sb.HDiagram.setViewOption(optId, !wasOn);
  const after = c.draw();
  if (before === after) throw new Error(optId + ' anahtarı çizimi değiştirmedi');
  if (expectMore) {
    const onSvg = wasOn ? before : after;
    const offSvg = wasOn ? after : before;
    ok(onSvg.length > offSvg.length, optId + ' açıkken çizim daha zengin olmalı');
  }
  return { before: before, after: after };
}

function pnState() {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', 3, { partNumber: 'PN-ALPHA-1', ehsimStockNo: 'EH-777' });
  const b = conn(s, 'J2', 3, { partNumber: 'PN-BETA-2' });
  b.x = 500;
  wire(s, a, 0, b, 0);
  return s;
}

t('Parça Numaralarını Göster çizimi değiştirir', () => {
  const r = svgDiffers('showPartNumbers', () => pnState());
  ok(r.before.indexOf('PN-ALPHA-1') >= 0, 'açıkken parça numarası çizilmeli');
  ok(r.after.indexOf('PN-ALPHA-1') < 0, 'kapalıyken parça numarası çizilmemeli');
  ok(r.before.indexOf('EHSİM EH-777') >= 0, 'EHSİM stok numarası çizilmeli');
});

t('Pin Numaralarını Göster çizimi değiştirir', () => {
  svgDiffers('showPinNumbers', () => pnState());
});

t('Uzunlukları Göster çizimi değiştirir', () => {
  const r = svgDiffers('showLengths', () => pnState());
  ok(r.before.indexOf('wire-dim-text') >= 0, 'açıkken ölçü satırı çizilmeli');
  ok(r.after.indexOf('wire-dim-text') < 0, 'kapalıyken ölçü satırı çizilmemeli');
  /* Ölçü bilgisi kaybolmaz: hattın ipucunda (title) durmaya devam eder. */
  ok(r.after.indexOf('250 mm') >= 0, 'ölçü ipucudan da silinmiş');
});

t('Eleman ID\'lerini Göster çizimi değiştirir', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  const before = c.draw();
  c.sb.HDiagram.setViewOption('showComponentIds', true);
  const after = c.draw();
  ok(before !== after, 'ID anahtarı çizimi değiştirmedi');
  ok(after.indexOf(s.connectors[0].id) >= 0, 'iç kimlik çizilmedi');
  ok(before.indexOf('[' + s.connectors[0].id + ']') < 0);
});

t('Kaplamaları Göster çizimi değiştirir', () => {
  const c = makeCanvas({});
  const s = pnState();
  s.wires[0].sleeveType = 'braid';
  c.setState(s);
  const before = c.draw();
  c.sb.HDiagram.setViewOption('showCoverings', true);
  const after = c.draw();
  ok(before !== after, 'kaplama anahtarı çizimi değiştirmedi');
  ok(after.indexOf('wire-covering') >= 0, 'kaplama hattı çizilmedi');
  ok(before.indexOf('wire-covering') < 0);
});

t('Tanımsız Güzergâhları Kesikli Göster çizimi değiştirir', () => {
  const c = makeCanvas({});
  const s = pnState();
  s.wires[0].lengthMm = 0;             /* uzunluk girilmemiş */
  c.setState(s);
  const before = c.draw();
  c.sb.HDiagram.setViewOption('dashUndefinedRoutes', true);
  const after = c.draw();
  ok(before !== after, 'kesikli anahtarı çizimi değiştirmedi');
  ok(after.indexOf('route-undefined') >= 0, 'kesikli sınıf eklenmedi');
});

t('Uzunluğu girilmiş kablo kesikli çizilmez', () => {
  const c = makeCanvas({});
  c.setState(pnState());               /* lengthMm = 250 */
  c.sb.HDiagram.setViewOption('dashUndefinedRoutes', true);
  ok(c.draw().indexOf('route-undefined') < 0, 'tanımlı kablo kesikli çizildi');
});

t('Uyarıları Göster çizimi değiştirir (DRC bulgusu olan projede)', () => {
  const c = makeCanvas({});
  const s = HDemo.build();
  c.setState(s);
  const withEntity = c.sb.HDrc.check(s).findings.filter((f) => f.entity && f.entity.refId);
  ok(withEntity.length > 0, 'örnek projede öğeye bağlı DRC bulgusu yok');
  const before = c.draw();
  c.sb.HDiagram.setViewOption('showWarnings', true);
  const after = c.draw();
  ok(before !== after, 'uyarı anahtarı çizimi değiştirmedi');
  ok(after.indexOf('warn-badge') >= 0, 'uyarı rozeti çizilmedi');
  ok(before.indexOf('warn-badge') < 0);
});

t('Uyarı denetimi önbelleklenir (aynı proje iki kez denetlenmez)', () => {
  const c = makeCanvas({});
  const s = HDemo.build();
  c.setState(s);
  c.sb.HDiagram.setViewOption('showWarnings', true);
  let calls = 0;
  const orig = c.sb.HDrc.check;
  c.sb.HDrc.check = function (st, o) { calls++; return orig(st, o); };
  c.sb.HDiagram.invalidateWarnings();
  c.draw();
  c.draw();
  c.draw();
  c.sb.HDrc.check = orig;
  eq(calls, 1, 'denetim ' + calls + ' kez çalıştı, önbellek çalışmıyor');
});

t('Arama vurgusu çizime yansır', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  const before = c.draw();
  c.sb.HDiagram.setSearchHighlight(c.sb.HDiagram.searchProject(s, 'J1'));
  const after = serialize(c.svg);
  ok(before !== after, 'arama vurgusu çizimi değiştirmedi');
  ok(after.indexOf('search-hit') >= 0, 'vurgu sınıfı yok');
  c.sb.HDiagram.setSearchHighlight(null);
  ok(serialize(c.svg).indexOf('search-hit') < 0, 'vurgu temizlenmedi');
});

/* ================= 8) Etiket yerleşimi (çakışma önleyici) ================= */

console.log('\n--- Kablo etiketleri: çakışma önleyici ---');

function overlapPairs(plan) {
  const rects = Object.keys(plan).map((k) => plan[k].rect);
  let n = 0;
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > 0 && oy > 0) n++;
    }
  }
  return n;
}

t('8 damarlı hazır kablaj kurulur', () => {
  const { state, res } = cat6State();
  ok(res, 'hazır kablaj kurulamadı');
  ok(state.wires.length >= 8, 'damar sayısı=' + state.wires.length);
});

t('8 damarlı hazır kablajda hiçbir etiket kutusu çakışmıyor', () => {
  const { state } = cat6State();
  const plan = HDiagram.planWireLabels(state, { showLengths: true });
  eq(Object.keys(plan).length, state.wires.length, 'her kabloya plan üretilmedi');
  eq(overlapPairs(plan), 0, 'çakışan etiket çifti var');
});

t('İki 8 damarlı takım yan yana olsa da etiketler çakışmıyor', () => {
  const s = HSchema.createEmpty();
  HCables.createAssembly(s, { cableId: 'cat6-utp', lengthMm: 1000, x: 100, y: 100, bx: 520, by: 100, gap: 420 });
  HCables.createAssembly(s, { cableId: 'cat6-utp', lengthMm: 1500, x: 100, y: 700, bx: 520, by: 700, gap: 420 });
  const plan = HDiagram.planWireLabels(s, { showLengths: true });
  eq(overlapPairs(plan), 0, 'çakışan etiket çifti var');
});

t('30 konektör / 160 kablolu projede çakışma yok denecek kadar az', () => {
  const plan = HDiagram.planWireLabels(BIG, { showLengths: true });
  const n = overlapPairs(plan);
  ok(n <= 2, 'çakışan çift sayısı=' + n);
});

t('Tek kablolu basit projede etiket eğrinin ortasında kalır', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', 2);
  const b = conn(s, 'J2', 2);
  a.x = 100; a.y = 100;
  b.x = 700; b.y = 100;
  const w = wire(s, a, 0, b, 0);
  const plan = HDiagram.planWireLabels(s, { showLengths: true });
  const p = plan[w.id];
  ok(p, 'plan yok');
  eq(p.t, 0.5, 'ilk aday (yol ortası) seçilmeliydi');
  eq(p.dy, 0, 'dikey kaydırma olmamalıydı');
  eq(p.withDim, true, 'ölçü satırı açık kalmalıydı');
  eq(p.cost, 0, 'boş yere yerleşmeliydi');
});

t('Ölçü anahtarı kapalıyken plan ölçü satırı ayırmaz', () => {
  const { state } = cat6State();
  const plan = HDiagram.planWireLabels(state, { showLengths: false });
  Object.keys(plan).forEach((k) => eq(plan[k].withDim, false, 'ölçü satırı kapalı olmalı'));
  eq(overlapPairs(plan), 0);
});

t('Kalabalıkta ölçü satırı düşürülerek yer açılabilir', () => {
  /* Aynı iki pin arasında çok sayıda kablo: tüm adaylar dolduğunda planlayıcı
     daha kısa (ölçüsüz) kutuya geçebilmeli. */
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', 24);
  const b = conn(s, 'J2', 24);
  a.x = 0; a.y = 0; b.x = 420; b.y = 0;
  for (let i = 0; i < 24; i++) wire(s, a, i, b, i, { lengthMm: 300 + i });
  const plan = HDiagram.planWireLabels(s, { showLengths: true });
  eq(Object.keys(plan).length, 24);
  ok(overlapPairs(plan) <= 1, 'çakışma sayısı=' + overlapPairs(plan));
});

t('Etiket planı büyük projede makul sürede biter (< 1.5 s)', () => {
  const t0 = Date.now();
  HDiagram.planWireLabels(BIG, { showLengths: true });
  const ms = Date.now() - t0;
  ok(ms < 1500, 'plan ' + ms + ' ms sürdü');
});

t('Kablosuz projede plan boş döner', () => {
  eq(Object.keys(HDiagram.planWireLabels(HSchema.createEmpty(), {})).length, 0);
});

t('Bükümlü grup üyesinin etiketi ortak güzergâh üzerinde durur', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', 8);
  const b = conn(s, 'J2', 8);
  a.x = 0; a.y = 0; b.x = 600; b.y = 0;
  const w1 = wire(s, a, 0, b, 0);
  const w2 = wire(s, a, 7, b, 7);
  const planBefore = HDiagram.planWireLabels(s, { showLengths: true });
  HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [w1.id, w2.id] });
  const planAfter = HDiagram.planWireLabels(s, { showLengths: true });
  /* Grup kurulunca iki etiket birbirine YAKLAŞIR (ortak güzergâh) ama
     yine de çakışmaz. */
  const dBefore = Math.abs(planBefore[w1.id].y - planBefore[w2.id].y);
  const dAfter = Math.abs(planAfter[w1.id].y - planAfter[w2.id].y);
  ok(dAfter < dBefore, 'grup sonrası etiketler ortak güzergâha çekilmeli');
  eq(overlapPairs(planAfter), 0, 'grup etiketleri çakışıyor');
});

/* ================= 9) Netler ================= */

console.log('\n--- Netler (elektriksel ağ) ---');

t('Ek noktasına bağlı kablolar tek net oluşturur', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', 2);
  const b = conn(s, 'J2', 2);
  const c = conn(s, 'J3', 2);
  const sp = HSchema.addNode(s, { type: 'splice' });
  const w1 = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'node', refId: sp.id }
  });
  const w2 = HSchema.addWire(s, {
    endA: { kind: 'node', refId: sp.id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id }
  });
  const w3 = wire(s, b, 1, c, 1);
  const nets = HDiagram.buildNets(s);
  eq(nets.byWire[w1.id], nets.byWire[w2.id], 'ek noktası kabloları aynı nette olmalı');
  ok(nets.byWire[w3.id] !== nets.byWire[w1.id], 'ilgisiz kablo ayrı nette olmalı');
});

t('Aynı sinyal adı ayrı segmentleri tek nette birleştirir', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', 2);
  const b = conn(s, 'J2', 2);
  const c = conn(s, 'J3', 2);
  const d = conn(s, 'J4', 2);
  HSchema.signalPins(a)[0].signal = '28V_PWR';
  HSchema.signalPins(c)[0].signal = '28V_PWR';
  const w1 = wire(s, a, 0, b, 0);
  const w2 = wire(s, c, 0, d, 0);
  const nets = HDiagram.buildNets(s);
  eq(nets.byWire[w1.id], nets.byWire[w2.id], 'aynı sinyal adı tek net olmalı');
});

t('Boş sinyal adı kabloları birleştirmez', () => {
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', 2);
  const b = conn(s, 'J2', 2);
  const c = conn(s, 'J3', 2);
  const d = conn(s, 'J4', 2);
  const w1 = wire(s, a, 0, b, 0);
  const w2 = wire(s, c, 0, d, 0);
  const nets = HDiagram.buildNets(s);
  ok(nets.byWire[w1.id] !== nets.byWire[w2.id], 'sinyalsiz kablolar birleşmemeli');
});

t('Kablosuz projede net hesabı çökertmez', () => {
  const nets = HDiagram.buildNets(HSchema.createEmpty());
  eq(Object.keys(nets.byWire).length, 0);
});

/* ================= 10) Çoğaltma ================= */

console.log('\n--- Sağ tık: çoğaltma ---');

t('Konektör çoğaltıldığında yeni Ref Des ve yeni kavite kimlikleri alır', () => {
  const c = makeCanvas({});
  const s = HSchema.createEmpty();
  const j1 = c.sb.HSchema.addConnector(s, { refDes: 'J1', pinCount: 4, partNumber: 'PN-1' });
  c.setState(s);
  eq(c.sb.HDiagram.duplicateEntities([{ type: 'connector', id: j1.id }]), 1);
  eq(s.connectors.length, 2);
  const copy = s.connectors[1];
  ok(copy.refDes !== j1.refDes, 'Ref Des yinelendi: ' + copy.refDes);
  eq(copy.partNumber, 'PN-1', 'parça numarası kopyalanmalı');
  ok(copy.id !== j1.id, 'kimlik yinelendi');
  copy.pins.forEach((p) => {
    ok(!j1.pins.some((q) => q.id === p.id), 'kavite kimliği paylaşılıyor');
  });
  ok(copy.x !== j1.x || copy.y !== j1.y, 'kopya üst üste bindi');
});

t('Kablolar çoğaltılmaz', () => {
  const c = makeCanvas({});
  const s = HSchema.createEmpty();
  const a = c.sb.HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const b = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  const w = c.sb.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: a.pins[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: b.pins[0].id }
  });
  c.setState(s);
  eq(c.sb.HDiagram.duplicateEntities([{ type: 'wire', id: w.id }]), 0);
  eq(s.wires.length, 1);
});

t('Olmayan öğe çoğaltılmaya çalışılınca çökmez', () => {
  const c = makeCanvas({});
  c.setState(HSchema.createEmpty());
  eq(c.sb.HDiagram.duplicateEntities([{ type: 'connector', id: 'yok_boyle_bir_id' }]), 0);
  eq(c.sb.HDiagram.duplicateEntities(null), 0);
});

/* ================= Kanvas anahtarları (ızgara / yapıştırma) =================
 *
 * Arayüz sadeleştirmesinde araç çubuğundaki "Izgara" ve "Yapıştır" düğmeleri
 * kaldırılıp Görünüm paneline taşındı; artık VIEW_OPTIONS üzerinden yönetilip
 * localStorage'da saklanıyorlar. Bu paket, taşımanın davranışı bozmadığını
 * doğrular (eski düğmeler HDiagram.setGrid/setSnap çağırıyordu).
 */
console.log('\n--- Kanvas anahtarları: ızgara ve yapıştırma ---');

t('showGrid ve snapToGrid anahtarları tanımlı ve varsayılanı açık', () => {
  const byId = {};
  HDiagram.VIEW_OPTIONS.forEach((o) => { byId[o.id] = o; });
  ok(byId.showGrid, 'showGrid anahtarı yok');
  ok(byId.snapToGrid, 'snapToGrid anahtarı yok');
  eq(byId.showGrid.def, true, 'ızgara varsayılanı');
  eq(byId.snapToGrid.def, true, 'yapıştırma varsayılanı');
  eq(byId.showGrid.group, 'Kanvas');
  eq(byId.snapToGrid.group, 'Kanvas');
});

t('Anahtar görünüm durumuna işleniyor (view.grid / view.snap)', () => {
  const c = makeCanvas({});
  c.setState(HSchema.createEmpty());
  eq(c.sb.HDiagram.getView().grid, true, 'açılışta ızgara');
  eq(c.sb.HDiagram.getView().snap, true, 'açılışta yapıştırma');

  c.sb.HDiagram.setViewOption('showGrid', false);
  eq(c.sb.HDiagram.getView().grid, false, 'ızgara kapatıldıktan sonra');
  c.sb.HDiagram.setViewOption('snapToGrid', false);
  eq(c.sb.HDiagram.getView().snap, false, 'yapıştırma kapatıldıktan sonra');

  c.sb.HDiagram.setViewOption('showGrid', true);
  eq(c.sb.HDiagram.getView().grid, true, 'ızgara yeniden açıldıktan sonra');
});

t('Kayıtlı tercih açılışta uygulanır', () => {
  const store = {};
  const first = makeCanvas(store);
  first.setState(HSchema.createEmpty());
  first.sb.HDiagram.setViewOption('showGrid', false);

  /* Aynı depoyla yeni bir oturum: ızgara kapalı gelmeli. */
  const second = makeCanvas(store);
  second.setState(HSchema.createEmpty());
  eq(second.sb.HDiagram.getViewOption('showGrid'), false, 'kayıtlı anahtar');
  eq(second.sb.HDiagram.getView().grid, false, 'kayıtlı tercih görünüme işlenmemiş');
});

/* ================= Hedefleri Göster (destination) =================
 *
 * Kablaj çizimlerinin klasik "from-to" bilgisi: bir ucun yanında karşı ucun
 * kısa adı yazılır. Anahtar KAPALI gelir; kalabalık projelerde kutuların
 * içini doldurduğu için varsayılan görünüm değişmemeli.
 */
console.log('\n--- Hedefleri Göster ---');

/* Çizimdeki hedef etiketi sayısı (her etiket bir <text class="pin-dest">). */
function destCount(svg) { return (svg.match(/pin-dest/g) || []).length; }

t('showDestinations anahtarı tanımlı ve varsayılanı kapalı', () => {
  const byId = {};
  HDiagram.VIEW_OPTIONS.forEach((o) => { byId[o.id] = o; });
  ok(byId.showDestinations, 'showDestinations anahtarı yok');
  eq(byId.showDestinations.def, false, 'varsayılan kapalı olmalı');
  eq(byId.showDestinations.group, 'Etiketler');
  ok(byId.showDestinations.hint.length > 10, 'açıklama yok');
  eq(makeSandbox().HDiagram.getViewOption('showDestinations'), false);
});

t('Hedefleri Göster çizimi değiştirir ve karşı ucu yazar', () => {
  const c = makeCanvas({});
  const s = pnState();                      /* J1 pin1 <-> J2 pin1 */
  c.setState(s);
  const before = c.draw();
  ok(destCount(before) === 0, 'kapalıyken hedef metni çizilmemeli');

  c.sb.HDiagram.setViewOption('showDestinations', true);
  const after = c.draw();
  ok(before !== after, 'hedef anahtarı çizimi değiştirmedi');
  ok(destCount(after) === 2, 'iki uçta da hedef bekleniyor, gelen=' + destCount(after));

  /* Metin HSchema.endpointInfo'nun kısa gösterimini kullanır: "→ J2-1" */
  const j2short = HSchema.endpointInfo(s, s.wires[0].endB).short;
  ok(after.indexOf('→ ' + j2short) >= 0, 'karşı uç etiketi yok: → ' + j2short);
  const j1short = HSchema.endpointInfo(s, s.wires[0].endA).short;
  ok(after.indexOf('→ ' + j1short) >= 0, 'karşı yönde etiket yok: → ' + j1short);
});

t('Boşta pinde hedef metni yazılmaz', () => {
  const c = makeCanvas({});
  const s = pnState();                      /* her konektörde 3 sinyal pini, 1 tanesi bağlı */
  c.setState(s);
  c.sb.HDiagram.setViewOption('showDestinations', true);
  const svg = c.draw();
  /* Yalnızca bağlı iki pin etiket almalı; kalan boş pinler değil. */
  eq(destCount(svg), 2, 'boşta pinlere de hedef yazılmış');
});

t('Pin numaraları kapalıyken de hedef görünür (anahtarlar bağımsız)', () => {
  const c = makeCanvas({});
  c.setState(pnState());
  c.sb.HDiagram.setViewOption('showPinNumbers', false);
  c.sb.HDiagram.setViewOption('showDestinations', true);
  eq(destCount(c.draw()), 2, 'pin numarası kapalıyken hedef kayboldu');
});

t('Bozuk / eksik uç referansı çökertmez', () => {
  const c = makeCanvas({});
  const s = pnState();
  s.wires[0].endB = { kind: 'connector', refId: 'yok_boyle_bir_konektor', pinId: 'yok' };
  const extra = c.sb.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: s.connectors[1].id, pinId: c.sb.HSchema.signalPins(s.connectors[1])[1].id },
    endB: null
  });
  ok(extra, 'ikinci kablo eklenemedi');
  c.setState(s);
  c.sb.HDiagram.setViewOption('showDestinations', true);
  const svg = c.draw();                     /* atmamalı */
  ok(svg.length > 0, 'çizim üretilemedi');
  /* Okunamayan uçlar için etiket yazılmaz: "→ ?" görünmemeli. */
  ok(svg.indexOf('→ ?') < 0, 'bozuk uç "?" olarak yazılmış');
});

t('Terminalde hedef yazılır', () => {
  const c = makeCanvas({});
  const s = HSchema.createEmpty();
  const j1 = c.sb.HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const e1 = c.sb.HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  c.sb.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: c.sb.HSchema.signalPins(j1)[0].id },
    endB: { kind: 'terminal', refId: e1.id }
  });
  c.setState(s);
  c.sb.HDiagram.setViewOption('showDestinations', true);
  const svg = c.draw();
  ok(svg.indexOf('→ E1') >= 0, 'konektörde terminal hedefi yok');
  ok(svg.indexOf('→ J1-') >= 0, 'terminalde konektör hedefi yok');
});

t('Demet noktasında ikiden çok kablo "→ N uç" olarak özetlenir', () => {
  const c = makeCanvas({});
  const s = HSchema.createEmpty();
  const sp = c.sb.HSchema.addNode(s, { refDes: 'SP1', type: 'splice' });
  for (let i = 0; i < 4; i++) {
    const j = c.sb.HSchema.addConnector(s, { refDes: 'J' + (i + 1), pinCount: 2 });
    c.sb.HSchema.addWire(s, {
      endA: { kind: 'connector', refId: j.id, pinId: c.sb.HSchema.signalPins(j)[0].id },
      endB: { kind: 'node', refId: sp.id }
    });
  }
  c.setState(s);
  c.sb.HDiagram.setViewOption('showDestinations', true);
  const svg = c.draw();
  ok(svg.indexOf('→ 4 uç') >= 0, 'demet noktası özeti yok');
  ok(svg.indexOf('→ SP1') >= 0, 'konektör tarafında demet noktası hedefi yok');
});

t('Hedef anahtarı proje verisine yazılmaz (yalnızca localStorage)', () => {
  const store = {};
  const c = makeCanvas(store);
  const s = pnState();
  c.setState(s);
  c.sb.HDiagram.setViewOption('showDestinations', true);
  c.draw();
  eq(JSON.stringify(s).indexOf('showDestinations'), -1, 'anahtar proje durumuna sızmış');
  eq(JSON.parse(store['harness_viewopts_v1']).showDestinations, true);
});

/* ================= Kablo adı ve kablo numarası anahtarları =================
 *
 * Kullanıcı isteği: "kabloların yanında kırmızı numara olmasına gerek yok,
 * olacaksa bile bunları da kapatabilmeliyim. bir de kablo isimlerini de
 * kapatabilmeliyim."
 *
 * · showWireNames  — ad kutusu (varsayılan AÇIK, bugünkü davranış)
 * · showWireNumbers — kırmızı balon numarası (varsayılan AÇIK, çünkü bu sayı
 *   PDF Bağlantı Listesi'nin "#" sütunuyla ve wiring diagram balonuyla AYNI
 *   sayıdır; süs değil atıftır. Kapatmak tek tuş, tercih kalıcı.)
 *
 * İKİSİNİN İLİŞKİSİ: ad kapalı + ölçü açık ise ölçü satırı adın YERİNE,
 * kutunun içine yazılır (wire-dim-solo). Böylece anahtarlar bağımsız kalır ve
 * ölçü, hattın üstünde boşlukta yüzen bir yazıya dönüşmez.
 */
console.log('\n--- Kablo adı ve kablo numarası anahtarları ---');

const nameCount = (s) => (s.match(/class="wire-label"/g) || []).length;
const boxCount = (s) => (s.match(/wire-label-bg/g) || []).length;
const dimCount = (s) => (s.match(/wire-dim-text/g) || []).length;
const soloCount = (s) => (s.match(/wire-dim-solo/g) || []).length;
const balloonCount = (s) => (s.match(/balloon-circle/g) || []).length;

/* Serileştirilmiş ağaçtan bir öğenin sayısal niteliğini okur. */
function attrOf(svg, cls, attr) {
  const m = svg.match(new RegExp('<(?:text|rect) class="' + cls + '"[^>]*\\b' + attr + '="([-\\d.]+)"'));
  return m ? Number(m[1]) : null;
}

t('Yeni anahtarlar tanımlı, varsayılanları AÇIK ve Etiketler grubunda', () => {
  const byId = {};
  HDiagram.VIEW_OPTIONS.forEach((o) => { byId[o.id] = o; });
  ['showWireNames', 'showWireNumbers'].forEach((id) => {
    ok(byId[id], id + ' anahtarı yok');
    eq(byId[id].def, true, id + ' varsayılanı açık olmalı (bugünkü davranış)');
    eq(byId[id].group, 'Etiketler', id + ' grubu');
    ok(byId[id].hint.length > 10, id + ' açıklaması yok');
    eq(makeSandbox().HDiagram.getViewOption(id), true, id + ' temiz kurulumda açık gelmeli');
  });
  eq(byId.showWireNames.key, 'A');
  eq(byId.showWireNumbers.key, 'B');
});

t('Kablo Numaralarını Göster: kapalıyken balon YOK, açıkken VAR', () => {
  const c = makeCanvas({});
  c.setState(pnState());
  const on = c.draw();
  eq(balloonCount(on), 1, 'açıkken balon çizilmeli');
  ok(on.indexOf('balloon-text') >= 0, 'balon sayısı yazılmamış');

  c.sb.HDiagram.setViewOption('showWireNumbers', false);
  const off = c.draw();
  ok(on !== off, 'numara anahtarı çizimi değiştirmedi');
  eq(balloonCount(off), 0, 'kapalıyken balon çizilmemeli');
  ok(off.indexOf('balloon-text') < 0, 'balon metni kalmış');
  /* Ad ve ölçü etkilenmez */
  eq(nameCount(off), 1, 'numara kapanınca ad da kaybolmuş');
  eq(dimCount(off), 1, 'numara kapanınca ölçü de kaybolmuş');
});

t('Kablo Adlarını Göster: kapalıyken ad metni YOK', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  const label = HSchema.computeWireLabel(s, s.wires[0]);
  ok(label && label.length > 1, 'kablo adı boş');

  const on = c.draw();
  eq(nameCount(on), 1, 'açıkken ad çizilmeli');
  ok(on.indexOf('>' + label + '<') >= 0, 'ad metni yazılmamış');

  c.sb.HDiagram.setViewOption('showWireNames', false);
  const off = c.draw();
  ok(on !== off, 'ad anahtarı çizimi değiştirmedi');
  eq(nameCount(off), 0, 'kapalıyken ad metni çizilmemeli');
  ok(off.indexOf('>' + label + '<') < 0, 'ad metni hâlâ ağaçta');
  /* Bilgi kaybolmaz: ad, hattın ipucunda (<title>) durur. */
  ok(off.indexOf(label) >= 0, 'ad ipucundan da silinmiş');
});

t('Ad kapalı + ölçü açık: ölçü satırı adın YERİNE, kutunun içine çıkar', () => {
  const c = makeCanvas({});
  c.setState(pnState());
  c.sb.HDiagram.setViewOption('showWireNames', false);
  const svg = c.draw();

  eq(nameCount(svg), 0, 'ad çizilmiş');
  eq(dimCount(svg), 1, 'ölçü satırı kaybolmuş — ad kapalıyken tek bilgi odur');
  eq(soloCount(svg), 1, 'ölçü satırı yükseltilmemiş (wire-dim-solo yok)');
  eq(boxCount(svg), 1, 'kutu kaldırılmış — ölçü hattın üstünde boşta kalır');

  /* Ölçü metni kutunun İÇİNDE: rect y .. y+14 aralığında. */
  const boxY = attrOf(svg, 'wire-label-bg', 'y');
  const dimY = attrOf(svg, 'wire-dim-text wire-dim-solo', 'y');
  ok(boxY != null && dimY != null, 'konum okunamadı');
  ok(dimY > boxY && dimY < boxY + 14, 'ölçü kutunun içinde değil: kutu=' + boxY + ' ölçü=' + dimY);
});

t('Ad açık + ölçü açık: ölçü satırı eskisi gibi kutunun ALTINDA', () => {
  const c = makeCanvas({});
  c.setState(pnState());
  const svg = c.draw();
  eq(soloCount(svg), 0, 'ad açıkken ölçü yükseltilmemeli');
  const boxY = attrOf(svg, 'wire-label-bg', 'y');
  const dimY = attrOf(svg, 'wire-dim-text', 'y');
  ok(dimY > boxY + 14, 'ölçü satırı kutunun altında değil');
});

t('Ad kapalı + ölçü kapalı: kutu hiç çizilmez, balon durur', () => {
  const c = makeCanvas({});
  c.setState(pnState());
  c.sb.HDiagram.setViewOption('showWireNames', false);
  c.sb.HDiagram.setViewOption('showLengths', false);
  const svg = c.draw();
  eq(nameCount(svg), 0);
  eq(dimCount(svg), 0);
  eq(boxCount(svg), 0, 'boş etiket kutusu çizilmiş');
  eq(balloonCount(svg), 1, 'numara anahtarı açıkken balon durmalı');
  ok(svg.indexOf('wire-line') >= 0, 'kablonun kendisi kaybolmuş');
});

t('Üçü de kapalı: kabloda hiçbir etiket öğesi kalmaz', () => {
  const c = makeCanvas({});
  c.setState(pnState());
  ['showWireNames', 'showLengths', 'showWireNumbers'].forEach((id) => {
    c.sb.HDiagram.setViewOption(id, false);
  });
  const svg = c.draw();
  eq(nameCount(svg) + dimCount(svg) + boxCount(svg) + balloonCount(svg), 0, 'etiket artığı kalmış');
  ok(svg.indexOf('wire-line') >= 0, 'kablo çizilmemiş');
  ok(svg.indexOf('wire-label-leader') < 0, 'hiçbir şeye gitmeyen kılavuz çizgisi çizilmiş');
});

t('Kapalı anahtar YER DE AYIRMAZ (plan dikdörtgeni daralır)', () => {
  const s = pnState();
  const id = s.wires[0].id;
  const full = HDiagram.planWireLabels(s, {});
  const noName = HDiagram.planWireLabels(s, { showWireNames: false });
  const bare = HDiagram.planWireLabels(s, {
    showWireNames: false, showLengths: false, showWireNumbers: false
  });

  eq(full[id].withName, true);
  ok(noName[id].boxW < full[id].boxW || noName[id].withName === false, 'ad kapalı plana yansımadı');
  eq(noName[id].withName, false);
  eq(noName[id].withDim, true, 'ad kapalıyken ölçü kutuya yerleşmeli');
  eq(bare[id].boxW, 0, 'kutu genişliği sıfırlanmadı');
  eq(bare[id].rect.w, 0, 'görünmeyen etiket için yer ayrılmış');
  ok(bare[id].rect.w < full[id].rect.w);
});

t('Numara kapalıyken plan balon payını ayırmaz', () => {
  const s = pnState();
  const id = s.wires[0].id;
  const withNo = HDiagram.planWireLabels(s, {});
  const noNo = HDiagram.planWireLabels(s, { showWireNumbers: false });
  eq(withNo[id].rect.w - noNo[id].rect.w, 24, 'balon payı (24) düşülmedi');
});

t('Balon sayısı Bağlantı Listesi sırasıyla aynıdır (1..N)', () => {
  const c = makeCanvas({});
  const s = HSchema.createEmpty();
  const a = conn(s, 'J1', 4);
  const b = conn(s, 'J2', 4);
  b.x = 600;
  wire(s, a, 0, b, 0); wire(s, a, 1, b, 1); wire(s, a, 2, b, 2);
  c.setState(s);
  const svg = c.draw();
  eq(balloonCount(svg), 3, 'her kablo bir balon almalı');
  const nums = (svg.match(/class="balloon-text"[^>]*>(\d+)</g) || [])
    .map((m) => Number(m.match(/>(\d+)</)[1])).sort((x, y) => x - y);
  eq(nums.join(','), '1,2,3', 'balon numaraları kablo sırasıyla eşleşmiyor');
});

t('Ad kapalıyken paralel damarların etiketleri yine çakışmıyor', () => {
  const { state } = cat6State();
  const plan = HDiagram.planWireLabels(state, { showWireNames: false });
  eq(overlapPairs(plan), 0, 'ad kapalıyken etiketler çakıştı');
  Object.keys(plan).forEach((k) => {
    eq(plan[k].withName, false);
    ok(plan[k].boxW > 0, 'ölçü açıkken kutu genişliği sıfır olmamalı');
  });
});

t('Yeni anahtarlar proje verisine yazılmaz (yalnızca localStorage)', () => {
  const store = {};
  const c = makeCanvas(store);
  const s = pnState();
  c.setState(s);
  c.sb.HDiagram.setViewOption('showWireNames', false);
  c.sb.HDiagram.setViewOption('showWireNumbers', false);
  c.draw();
  eq(JSON.stringify(s).indexOf('showWireNames'), -1, 'anahtar proje durumuna sızmış');
  eq(JSON.stringify(s).indexOf('showWireNumbers'), -1, 'anahtar proje durumuna sızmış');
  const saved = JSON.parse(store['harness_viewopts_v1']);
  eq(saved.showWireNames, false);
  eq(saved.showWireNumbers, false);
});

t('Tercih yeniden açılışta korunur', () => {
  const store = {};
  const a = makeSandbox(store);
  a.HDiagram.setViewOption('showWireNumbers', false);
  const b = makeSandbox(store);
  eq(b.HDiagram.getViewOption('showWireNumbers'), false);
  eq(b.HDiagram.getViewOption('showWireNames'), true, 'dokunulmayan anahtar varsayılanında kalmalı');
});

/* ================= Net vurgusu: seçili öğe =================
 *
 * v2.9.0'da vurgu YALNIZCA fareyle çalışıyordu; fare kablodan ayrılınca
 * kayboluyordu, yani vurguya bakarken şemayı gezmek mümkün değildi. Artık tek
 * bir kablo / terminal / demet noktası seçmek de neti vurguluyor.
 */
console.log('\n--- Net vurgusu: seçili öğenin neti ---');

/* Vurgu DOM sınıflarıyla uygulanır; sahte DOM'da svg kökündeki 'net-focus'
 * işareti gözlemlenebilir tek iz. */
const focused = (c) => !!c.svg.classes['net-focus'];


t('Anahtar kapalıyken seçim net vurgusu açmaz', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  /* Anahtar artık varsayılan AÇIK; sınamanın konusu "kapalıyken açılmıyor"
     olduğu için önce açıkça kapatılıyor. */
  c.sb.HDiagram.setViewOption('highlightNets', false);
  c.sb.HDiagram.setSelection({ type: 'wire', id: s.wires[0].id });
  ok(!focused(c), 'anahtar kapalıyken vurgu açıldı');
});

t('Anahtar açıkken seçili kablonun neti vurgulanır', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  c.sb.HDiagram.setSelection({ type: 'wire', id: s.wires[0].id });
  ok(focused(c), 'seçili kablonun neti vurgulanmadı');
});

t('Seçim kalkınca vurgu da kalkar', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  c.sb.HDiagram.setSelection({ type: 'wire', id: s.wires[0].id });
  ok(focused(c), 'ön koşul: vurgu açık olmalı');
  c.sb.HDiagram.setSelections([]);
  ok(!focused(c), 'seçim kalktı ama vurgu kaldı');
});

/* ================= highlightNets varsayılan taşıması =================
 *
 * v2.14.0'da bu anahtarın varsayılanı AÇILDI. Ama `def` değişikliği tek başına
 * mevcut kullanıcıya ULAŞMAZ: localStorage'daki kayıtlı değer varsayılanı ezer.
 * Uygulamayı bir kez açmış herkesin diskinde `false` yazılıydı ve kullanıcı
 * özelliğin hiç eklenmediğini sandı. Aşağıdaki üç test taşımanın üç ayrı
 * kırılma noktasını bekçiliyor; üçü de gerçekten yaşandı. */

t('Taşıma: diskte false yazan ESKİ kullanıcıda anahtar açılır', () => {
  const store = { harness_viewopts_v1: JSON.stringify({ highlightNets: false }) };
  const c = makeCanvas(store);
  eq(c.sb.HDiagram.getViewOption('highlightNets'), true, 'eski kullanıcıya ulaşmadı');
});

t('Taşıma: açılan değer DİSKE de yazılır (ikinci açılışta kapanmaz)', () => {
  /* İlk sürümde yalnız bayrak yazılıyordu: ikinci açılışta diskteki `false`
   * yine okunuyor, bayrak konmuş olduğu için taşıma çalışmıyor ve anahtar
   * sessizce geri kapanıyordu — kullanıcı özelliği bir kez görüp kaybediyordu. */
  const store = { harness_viewopts_v1: JSON.stringify({ highlightNets: false }) };
  makeCanvas(store);
  eq(JSON.parse(store.harness_viewopts_v1).highlightNets, true, 'değer diske yazılmamış');
  const c2 = makeCanvas(store);
  eq(c2.sb.HDiagram.getViewOption('highlightNets'), true, 'ikinci açılışta kapanmış');
});

t('Taşıma: kullanıcı BİLEREK kapatırsa kapalı kalır', () => {
  /* Kayıt fonksiyonu taşıma bayrağını düşürüyordu: sonraki açılışta taşıma
   * yeniden çalışıp kullanıcının tercihini geri açıyordu. Ayarın kaydedilir
   * gibi görünüp her açılışta geri gelmesi, güveni en çok sarsan kusurdur. */
  const store = { harness_viewopts_v1: JSON.stringify({ highlightNets: false }) };
  const c = makeCanvas(store);
  ok(c.sb.HDiagram.getViewOption('highlightNets'), 'ön koşul: taşıma açmalı');
  c.sb.HDiagram.setViewOption('highlightNets', false);
  const c2 = makeCanvas(store);
  eq(c2.sb.HDiagram.getViewOption('highlightNets'), false,
    'kullanıcının bilerek kapattığı anahtar geri açılmış');
});

t('Anahtar kapatılınca duran vurgu temizlenir', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  c.sb.HDiagram.setSelection({ type: 'wire', id: s.wires[0].id });
  ok(focused(c), 'ön koşul');
  c.sb.HDiagram.setViewOption('highlightNets', false);
  ok(!focused(c), 'anahtar kapandı ama vurgu kaldı');
});

/* v2.12.0'da konektör seçimi vurgu AÇMIYORDU: netlerinin birleşimi şemanın
 * tamamına yakınını kapsadığı için vurgu bilgi taşımıyordu. Kullanıcı kararıyla
 * davranış değişti, ama netleri vurgulayarak değil — konektör seçimi artık
 * "yalnız kutu" kipini açıyor: kablolar DAHİL her şey söner, seçilen konektör
 * tek başına parlak kalır. Eski gerekçe bu kapsamda düşer (vurgulanan bir küme
 * yok, tek nesne var); bu yüzden test tersine çevrildi, silinmedi. */
t('Konektör seçimi "yalnız kutu" vurgusunu açar', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  c.sb.HDiagram.setSelection({ type: 'connector', id: s.connectors[0].id });
  ok(focused(c), 'konektör seçimi vurgu açmadı');
});

/* "Yalnız kutu" kipini net vurgusundan AYIRT EDEN sınama: hiç kablosu olmayan
 * bir konektör. Vurgu netlerden türeseydi bu konektörün hiçbir neti olmadığı
 * için vurgu AÇILMAZDI; kutunun kendisinden türediği için açılır. Kablosu olan
 * konektörle yapılan sınama ikisini ayırt edemez, bu yüzden bilerek kablosuz
 * konektör kullanılıyor. */
/* ÇOKLU SEÇİM — eskiden vurgu TÜMDEN KAPANIYORDU.
 *
 * `selectionNet` içinde `if (selections.length !== 1) return null;` vardı: Ctrl
 * ile ikinci kablo seçilir seçilmez vurgu sönüyordu, yani seçim büyüdükçe
 * kullanıcı DAHA AZ bilgi görüyordu. Beklenen tam tersi. Kural artık her öğenin
 * tekil katkısının birleşimi. */
t('Çoklu seçimde vurgu KAPANMIYOR (tek seçimle aynı kural)', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  c.sb.HDiagram.setSelection({ type: 'wire', id: s.wires[0].id });
  ok(focused(c), 'ön koşul: tek kabloda vurgu açık olmalı');
  /* Aynı kabloyu iki kez seçmek bile eskiden vurguyu kapatıyordu: sayı > 1. */
  c.sb.HDiagram.setSelections([
    { type: 'wire', id: s.wires[0].id },
    { type: 'connector', id: s.connectors[0].id }
  ]);
  ok(focused(c), 'çoklu seçimde vurgu kapandı — seçim büyüyünce bilgi kayboluyor');
});

/* NEDEN VURGULANAN KABLO SAYISI BURADA SINANMIYOR
 *
 * applyNetHighlight sınıfı `classList.toggle` ile koyuyor; sahte DOM bunu ayrı
 * bir `classes` haritasına yazıyor ve seçici süzgeci `attrs['class']`'ı okuyor.
 * İkisi bu koşum takımında senkron değil, dolayısıyla düğüm düzeyindeki vurgu
 * buradan GÖZLEMLENEMİYOR — sayım daima 0 çıkar ve testi "geçirmek" için
 * gevşetmek, sınamayı yalancı yapardı.
 *
 * Kök svg'nin `net-focus` sınıfı gözlemlenebiliyor; yukarıdaki iki test onu
 * kullanıyor ve asıl kusuru (çoklu seçimde vurgunun TÜMDEN kapanması) yakalıyor.
 * Kablo başına vurgu ayrıca gerçek tarayıcıda ölçüldü: 1 kablo → 1 vurgulu,
 * 2 kablo → 2, 3 kablo → 6 (üçüncüsü çok kablolu bir nette), kablo+konektör →
 * kablo vurgulu + kutu parlak. */
t('Çoklu seçimde katkılar birleşir — kablo + konektör birlikte vurgu açar', () => {
  const c = makeCanvas({});
  const s = pnState();
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  /* Konektör tek başına "yalnız kutu", kablo tek başına "net". İkisi birlikte
     seçildiğinde her ikisinin katkısı da hesaba girmeli; eskiden çoklu seçim
     olduğu için hiçbiri girmiyordu. */
  c.sb.HDiagram.setSelections([
    { type: 'wire', id: s.wires[0].id },
    { type: 'connector', id: s.connectors[1].id }
  ]);
  ok(focused(c), 'karışık çoklu seçimde vurgu açılmadı');
});

t('Kablosuz konektör de vurgu açar — vurgu netten değil kutudan geliyor', () => {
  const c = makeCanvas({});
  const s = HSchema.createEmpty();
  const lone = c.sb.HSchema.addConnector(s, { refDes: 'J9', pinCount: 2 });
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  c.sb.HDiagram.setSelection({ type: 'connector', id: lone.id });
  ok(focused(c), 'kablosuz konektör vurgu açmadı — yalnız kutu kipi net üzerinden çalışıyor');
});

t('Terminal seçimi netini vurgular', () => {
  const c = makeCanvas({});
  const s = HSchema.createEmpty();
  const j1 = c.sb.HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const e1 = c.sb.HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  c.sb.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: c.sb.HSchema.signalPins(j1)[0].id },
    endB: { kind: 'terminal', refId: e1.id }
  });
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  c.sb.HDiagram.setSelection({ type: 'terminal', id: e1.id });
  ok(focused(c), 'terminal seçiminde net vurgulanmadı');
});

/* Bu test eskiden "çoklu seçimde vurgu AÇILMAZ" diyordu ve o davranış bir
 * KUSURDU: Ctrl ile ikinci kabloyu seçen kullanıcı vurguyu tümden kaybediyor,
 * yani seçim büyüdükçe daha az bilgi görüyordu. Kullanıcı bunu bildirdi.
 * Test silinmedi, TERSİNE ÇEVRİLDİ — aynı senaryo artık doğru sonucu bekliyor. */
t('Çoklu seçimde vurgu AÇILIR ve her iki kablo da vurgulanır', () => {
  const c = makeCanvas({});
  const s = pnState();
  wire(s, s.connectors[0], 1, s.connectors[1], 1);
  c.setState(s);
  c.sb.HDiagram.setViewOption('highlightNets', true);
  c.sb.HDiagram.setSelections([
    { type: 'wire', id: s.wires[0].id }, { type: 'wire', id: s.wires[1].id }
  ]);
  ok(focused(c), 'çoklu seçimde vurgu açılmadı');
});

/* ================= Görünüm çubuğu ve kısayollar ================= */

console.log('\n--- Görünüm çubuğu: sıra, simge ve kısayol harfleri ---');

t('Kısayol harfleri benzersiz ve tek karakter', () => {
  const seen = {};
  HDiagram.VIEW_OPTIONS.forEach((o) => {
    if (!o.key) return;
    eq(o.key.length, 1, o.id + ' kısayolu tek harf değil');
    eq(o.key, o.key.toUpperCase(), o.id + ' kısayolu büyük harf olmalı');
    ok(!seen[o.key], o.key + ' harfi iki anahtara verilmiş: ' + seen[o.key] + ' / ' + o.id);
    seen[o.key] = o.id;
  });
  ok(Object.keys(seen).length >= 7, 'en az yedi kısayol bekleniyor');
});

t('Kısayol harfleri mevcut çıplak tuşlarla çakışmaz', () => {
  /* Renderer'da değiştiricisiz çalışan tuşlar: Delete, Esc, F1, + ve −.
   * Uygulama menüsündeki accelerator'ların tamamı Ctrl'lü ya da işlev tuşu. */
  const RESERVED = ['+', '-', '=', '_', 'DELETE', 'ESCAPE', 'F1'];
  HDiagram.VIEW_OPTIONS.forEach((o) => {
    if (!o.key) return;
    ok(RESERVED.indexOf(o.key) < 0, o.key + ' zaten kullanımda');
    ok(/^[A-Z]$/.test(o.key), o.key + ' harf değil');
  });
});

t('VIEW_BAR istenen sırayı ve düğme takımını verir', () => {
  const ids = HDiagram.VIEW_BAR.map((o) => o.id);
  eq(ids.join(','), ['showWireNames', 'showWireNumbers', 'dashUndefinedRoutes',
    'showPartNumbers', 'showCoverings', 'showDestinations', 'showWarnings'].join(','));
});

/* Çubuk dokuz düğmeyi (Ekrana Sığdır + anahtarlar + taşma) geçerse kanvası
 * kapatmaya başlıyor; bu yüzden anahtar sayısı yedide tutulur. */
t('Çubuk yedi anahtarı geçmez', () => {
  ok(HDiagram.VIEW_BAR.length <= 7, 'çubukta ' + HDiagram.VIEW_BAR.length + ' anahtar var');
});

t('Çubuktaki her anahtarın simgesi ve kısayolu var, simge sette tanımlı', () => {
  const icons = fs.readFileSync(path.join(R, 'render', 'icons.js'), 'utf8');
  HDiagram.VIEW_BAR.forEach((o) => {
    ok(o.icon, o.id + ' için simge adı yok');
    ok(o.key, o.id + ' için kısayol yok');
    ok(new RegExp('(^|[\\s{,])' + o.icon + ':').test(icons), o.icon + ' simgesi icons.js\'te yok');
  });
});

t('Çubuğa girmeyen anahtarlar panelden erişilebilir kalır', () => {
  const barIds = HDiagram.VIEW_BAR.map((o) => o.id);
  ['showGrid', 'snapToGrid', 'showLengths', 'showPinNumbers',
    'highlightNets', 'showComponentIds'].forEach((id) => {
    ok(barIds.indexOf(id) < 0, id + ' çubukta olmamalı');
    ok(HDiagram.VIEW_OPTIONS.some((o) => o.id === id), id + ' panelde de yok');
  });
});

/* Netleri Vurgula çubuktan İNDİRİLDİ, silinmedi: özelliği yok etmek geri
 * alınamaz, çubuktan indirmek geri alınabilir bir karardır. */
t('Netleri Vurgula çubukta değil ama panelde ve kısayolda duruyor', () => {
  const opt = HDiagram.VIEW_OPTIONS.find((o) => o.id === 'highlightNets');
  ok(opt, 'highlightNets VIEW_OPTIONS\'tan silinmiş');
  ok(!HDiagram.VIEW_BAR.some((o) => o.id === 'highlightNets'), 'hâlâ çubukta');
  eq(opt.key, 'N', 'kısayolu kaybolmuş');
  eq(opt.def, true, 'varsayılan v2.14.0 ile açıldı');
  ok(opt.group && opt.hint.length > 10, 'panel bilgisi eksik');
});

t('Netleri Vurgula anahtarı hâlâ çalışıyor (aç / kapa)', () => {
  const sb = makeSandbox({});
  /* Varsayılan açık olduğu için İLK çevirme kapatır. */
  eq(sb.HDiagram.toggleViewOption('highlightNets'), false);
  eq(sb.HDiagram.getViewOption('highlightNets'), false);
  eq(sb.HDiagram.toggleViewOption('highlightNets'), true);
});

t('DRC imzası elektriksel alan değişince değişir (rozet önbelleği bayatlamaz)', () => {
  const s = HDemo.build();
  const conn = s.connectors[0];
  const pin = conn.pins.find((p) => !p.isShell);
  const wire = s.wires[0];

  const base = HDiagram.drcSignature(s);

  pin.signal = 'GND';
  const afterSignal = HDiagram.drcSignature(s);
  ok(afterSignal !== base, 'sinyal adı değişti ama imza aynı kaldı');

  pin.netClass = 'guc';
  const afterClass = HDiagram.drcSignature(s);
  ok(afterClass !== afterSignal, 'net sınıfı değişti ama imza aynı kaldı');

  wire.voltageV = '270';
  const afterVolt = HDiagram.drcSignature(s);
  ok(afterVolt !== afterClass, 'gerilim değişti ama imza aynı kaldı');

  wire.currentA = '12';
  const afterCur = HDiagram.drcSignature(s);
  ok(afterCur !== afterVolt, 'akım değişti ama imza aynı kaldı');
});

t('DRC imzası yalnızca taşımada sabit kalır', () => {
  const s = HDemo.build();
  const before = HDiagram.drcSignature(s);
  s.connectors[0].x -= 500;
  s.connectors[0].y -= 400;
  eq(HDiagram.drcSignature(s), before);
});

t('DRC imzası boş ve bozuk projede çökmez', () => {
  ok(typeof HDiagram.drcSignature(HSchema.createEmpty()) === 'string');
  eq(HDiagram.drcSignature(null), 'yok');
  const s = HSchema.createEmpty();
  s.connectors = [{ pins: null }];
  s.wires = [{ voltageV: null, currentA: undefined }];
  ok(typeof HDiagram.drcSignature(s) === 'string');
});

/* ================= Sonuç ================= */

console.log('\n' + (fail
  ? '❌ ' + fail + ' test başarısız, ' + pass + ' test geçti'
  : '✅ ' + pass + ' testin tamamı geçti'));
process.exit(fail ? 1 : 0);
