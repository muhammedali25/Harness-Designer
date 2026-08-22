/* Blok şema kanvasının çeviri testleri — ui/diagram.js, ad alanı 'ui.diag.*'
 *
 * BU PAKETİN ASIL AMACI: SESSİZ eksik çeviriyi yakalamak.
 *
 * HI18n eksik bir anahtarı bilerek Türkçe'ye düşürür (core/i18n.js bölüm 2):
 * ekran BOZULMAZ, yalnızca yanlış dilde kalır. Yani "İngilizceye çevrildi"
 * denen bir ekran, gözle bakıldığında da testte de sağlam görünürken tek tek
 * satırları Türkçe kalabilir. Nitekim ui/bom.js'te tam bu oldu: iki sütun
 * başlığı kullanıldı ama sözlüğe hiç yazılmadı, kimse fark etmedi.
 *
 * Bu yüzden üç ayrı kapı vardır ve üçü de KAYNAK METNİ okur, ekranı değil:
 *   1) iki dilin anahtar kümesi AYNI mı,
 *   2) kaynakta geçen HER 'ui.diag.*' anahtarı sözlükte tanımlı mı,
 *   3) kanvas çizildikten sonra HI18n.missing() boş mu.
 *
 * Ayrıca çevrilmemesi GEREKENLER bekçilenir: sinyal adı, Ref Des ve pin
 * numarası dil değişince AYNEN durmalıdır — kablo etiketi, test cihazının
 * nokta listesi ve müşteri belgesi birbirini tutmak zorunda.
 *
 * Sahte DOM deseni tests/viewsearch-test.js ve tests/canvasedit-test.js'ten
 * alınmıştır; buradaki fark, yığının core/i18n.js İLE ve ONSUZ iki kez
 * kurulmasıdır (yedek yol da sınanmalı).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const DIAGRAM_SRC = fs.readFileSync(path.join(R, 'ui', 'diagram.js'), 'utf8');

/* index.html ile aynı sıra. core/i18n.js EN BAŞTA: register() çağrısı onu
 * bulamazsa sözlük hiç kaydolmaz ve testin tamamı yanlış yeşile döner. */
const BASE_FILES = ['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js',
  'core/schema.js', 'core/numbering.js', 'render/symbols.js', 'render/face.js',
  'data/library.js', 'data/inserts.js', 'data/wirespec.js', 'data/cables.js',
  'core/migrate.js', 'data/teststd.js', 'core/derive.js', 'core/drc.js', 'core/demo.js',
  'core/connectorfit.js', 'core/pinpropagate.js', 'render/icons.js',
  'ui/diagram.js'];

/* ================= Sahte DOM ================= */

function makeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    attrs: {},
    style: {},
    listeners: {},
    textContent: '',
    value: '',
    className: '',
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
    addEventListener(type, fn) { (this.listeners[type] || (this.listeners[type] = [])).push(fn); },
    removeEventListener(type, fn) {
      const l = this.listeners[type];
      if (!l) return;
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    },
    dispatch(type, evt) {
      const e = Object.assign({ target: node, button: 0, clientX: 0, clientY: 0 }, evt || {});
      e.preventDefault = () => { e.defaultPrevented = true; };
      e.stopPropagation = () => { e.propagationStopped = true; };
      (node.listeners[type] || []).slice().forEach((fn) => fn(e));
      return e;
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    closest() { return null; },
    contains() { return false; },
    focus() { },
    select() { },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; }
  };
  Object.defineProperty(node, 'firstChild', {
    get() { return this.children.length ? this.children[0] : null; }
  });
  Object.defineProperty(node, 'innerHTML', {
    get() { return ''; },
    set(v) {
      if (v) return;
      node.children.forEach((c) => { c.parentNode = null; });
      node.children.length = 0;
    }
  });
  node.classList = {
    add(...cs) { cs.forEach((c) => { node.classes[c] = true; }); },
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

function makeDocument() {
  const doc = {
    createElementNS: (ns, tag) => makeNode(tag),
    createElement: (tag) => makeNode(tag),
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
    listeners: {},
    addEventListener(type, fn) { (doc.listeners[type] || (doc.listeners[type] = [])).push(fn); },
    removeEventListener(type, fn) {
      const l = doc.listeners[type];
      if (!l) return;
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    },
    body: makeNode('body'),
    activeElement: null
  };
  return doc;
}

function walk(node, fn) {
  if (!node) return;
  fn(node);
  (node.children || []).forEach((c) => walk(c, fn));
}

/* Görünen tüm metin — hem textContent hem <title> düğümleri. */
function textOf(node) {
  let s = '';
  walk(node, (n) => { if (n.textContent) s += n.textContent + ''; });
  return s;
}

/* Metni verilen parçayı içeren ilk düğmeye tıklar. Alt sayfalar (tip listesi,
 * katalog) ancak tıklamayla kurulduğu için gerekiyor. */
function clickRow(root, needle) {
  let hit = null;
  walk(root, (n) => {
    if (hit || n.tagName !== 'button') return;
    if (textOf(n).indexOf(needle) >= 0) hit = n;
  });
  if (!hit) return false;
  hit.dispatch('click');
  return true;
}

/* ================= Sandbox ================= */

function makeSandbox(opts) {
  opts = opts || {};
  const backing = opts.store || {};
  const files = opts.noI18n ? BASE_FILES : ['core/i18n.js'].concat(BASE_FILES);
  const sandbox = {
    console,
    localStorage: {
      getItem: (k) => (k in backing ? backing[k] : null),
      setItem: (k, v) => { backing[k] = String(v); },
      removeItem: (k) => { delete backing[k]; }
    },
    document: makeDocument(),
    navigator: { languages: ['tr-TR'], language: 'tr-TR' },
    innerWidth: 1400,
    innerHeight: 900,
    addEventListener: () => { },
    removeEventListener: () => { },
    matchMedia: () => ({ matches: false }),
    /* Bildirim metinleri de sınanır: HApp.toast kancası burada toplanır. */
    HApp: { toast: (m, k) => { sandbox.__toasts.push({ msg: m, kind: k || null }); } },
    confirm: () => true,
    setTimeout, clearTimeout,
    Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite
  };
  sandbox.window = sandbox;
  sandbox.__toasts = [];
  vm.createContext(sandbox);
  files.forEach((rel) => {
    vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });
  });
  return sandbox;
}

function makeCanvas(opts) {
  const sb = makeSandbox(opts);
  const svgEl = makeNode('svg');
  let cur = sb.HSchema.createEmpty();
  sb.HDiagram.init({
    svg: svgEl,
    getState: () => cur,
    onChange: () => { sb.HDiagram.render(); },
    onEdit: () => { },
    onSelectionChange: () => { }
  });
  return {
    sb: sb,
    svg: svgEl,
    doc: sb.document,
    setState: (s) => { cur = s; },
    getState: () => cur,
    draw: () => { sb.HDiagram.render(); return svgEl; }
  };
}

/* ================= Test çatısı ================= */

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) {
    fail++;
    console.log('  ✗ ' + name + '\n      ' +
      (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e));
  }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ================= Kaynak taraması =================
 *
 * NEDEN KAYNAK METNİ OKUYORUZ: "kullanılan ama tanımlanmayan anahtar" ekranda
 * hiçbir iz bırakmaz (Türkçe'ye düşer). Onu görmenin tek yolu, çağrıların
 * kendisini saymaktır.
 *
 * NOKTAYLA BİTEN PARÇALAR ATLANIR: kod bazı anahtarları parça parça kuruyor
 * ('ui.diag.view.' + id + '.name'). Bu parçalar anahtar DEĞİLDİR; onların
 * karşılığı ayrı bir testte (VIEW_OPTIONS kapısı) doğrulanır. */
function keysUsedInSource() {
  const re = /'(ui\.diag\.[A-Za-z0-9_.-]*)'/g;
  const out = new Set();
  let m;
  while ((m = re.exec(DIAGRAM_SRC))) {
    const k = m[1];
    if (k.charAt(k.length - 1) === '.') continue;   /* parça, anahtar değil */
    out.add(k);
  }
  return Array.from(out).sort();
}

const BASE = makeSandbox();
const { HI18n, HSchema, HDiagram } = BASE;

function diagKeys(lang) {
  return HI18n.keysOf(lang).filter((k) => k.indexOf('ui.diag.') === 0).sort();
}

/* ================= Kurulum yardımcıları ================= */

/* Türkçe sinyal adı, Ref Des ve pin numarası taşıyan küçük proje.
 * Bu değerler MÜHENDİSLİK KAYDIDIR; dil değişince değişmemeleri sınanıyor. */
const USER_SIGNAL = 'GND_ŞASİ';
const USER_REFDES = 'J1';
const USER_PINNUM = '7';

function demoState(sb) {
  const S = sb || BASE;
  const s = S.HSchema.createEmpty();
  const j1 = S.HSchema.addConnector(s, { refDes: USER_REFDES, pinCount: 4, x: 100, y: 100, name: 'Güç Girişi' });
  const j2 = S.HSchema.addConnector(s, { refDes: 'J2', pinCount: 4, x: 600, y: 100 });
  const p0 = S.HSchema.signalPins(j1)[0];
  p0.signal = USER_SIGNAL;
  p0.num = USER_PINNUM;
  S.HSchema.signalPins(j2)[0].signal = USER_SIGNAL;
  S.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: p0.id },
    endB: { kind: 'connector', refId: j2.id, pinId: S.HSchema.signalPins(j2)[0].id },
    lengthMm: 250
  });
  S.HSchema.addTerminal(s, { refDes: 'E1', type: 'ring', x: 300, y: 400 });
  S.HSchema.addNode(s, { refDes: 'SP1', type: 'splice', x: 400, y: 300 });
  S.HSchema.addComponent(s, { refDes: 'D1', type: 'diode', x: 200, y: 500 });
  return { state: s, j1: j1, j2: j2 };
}

/* Kanvası çizer ve sağ tık menüsünü üç ayrı hedefte açar; menü metinlerini
 * tek dizede döndürür. Menüler DOM'a body altına giriyor. */
function menuTextAll(c) {
  const d = demoState(c.sb);
  c.setState(d.state);
  c.draw();
  let s = '';
  const grab = () => {
    const body = c.doc.body;
    s += textOf(body);
    body.children.forEach((x) => { x.parentNode = null; });
    body.children.length = 0;
  };
  c.sb.HDiagram.setSelections([]);
  c.sb.HDiagram.openContextMenu(10, 10, null);            /* boşluk */
  grab();
  c.sb.HDiagram.closeContextMenu();
  c.sb.HDiagram.openContextMenu(10, 10, { type: 'connector', id: d.j1.id });
  grab();
  c.sb.HDiagram.closeContextMenu();
  const w = d.state.wires[0];
  c.sb.HDiagram.openContextMenu(10, 10, { type: 'wire', id: w.id });
  grab();
  c.sb.HDiagram.closeContextMenu();
  return s;
}

console.log('\n--- Sözlük bütünlüğü ---');

t('ui.diag.* sözlüğü gerçekten kayıtlı (yığın doğru kurulmuş)', () => {
  ok(diagKeys('tr').length > 100, 'tr sözlüğü boş ya da eksik: ' + diagKeys('tr').length);
});

t('İki dilin anahtar kümesi AYNI — bir dilde eksik ekran yok', () => {
  const tr = diagKeys('tr'), en = diagKeys('en');
  const onlyTr = tr.filter((k) => en.indexOf(k) < 0);
  const onlyEn = en.filter((k) => tr.indexOf(k) < 0);
  eq(onlyTr.join(', '), '', 'yalnızca Türkçede olan anahtar:');
  eq(onlyEn.join(', '), '', 'yalnızca İngilizcede olan anahtar:');
});

t('Kaynakta KULLANILAN her anahtar iki dilde de tanımlı (bom.js kusuru)', () => {
  const used = keysUsedInSource();
  ok(used.length > 100, 'kaynak taraması anahtar bulamadı: ' + used.length);
  const undefTr = used.filter((k) => !HI18n.has(k, 'tr'));
  const undefEn = used.filter((k) => !HI18n.has(k, 'en'));
  eq(undefTr.join(', '), '', 'Türkçede tanımsız kullanılan anahtar:');
  eq(undefEn.join(', '), '', 'İngilizcede tanımsız kullanılan anahtar:');
});

t('Sözlükte KULLANILMAYAN anahtar yok (bayat metin birikmiyor)', () => {
  const used = keysUsedInSource();
  /* Görünüm anahtarlarınınki parça parça kuruluyor; onlar ayrı kapıda. */
  const dynamic = (k) => k.indexOf('ui.diag.view.') === 0 && k.indexOf('ui.diag.view.group.') !== 0;
  const stale = diagKeys('tr').filter((k) => used.indexOf(k) < 0 && !dynamic(k));
  eq(stale.join(', '), '', 'sözlükte var ama hiç kullanılmayan anahtar:');
});

t('Hiçbir karşılık BOŞ değil (boş etiket yanlış etiketten kötüdür)', () => {
  ['tr', 'en'].forEach((lang) => {
    diagKeys(lang).forEach((k) => {
      ok(String(HI18n.d(k, lang)).length > 0, lang + ' boş: ' + k);
    });
  });
});

t('Görünüm anahtarlarının ad / kısa ad / açıklaması iki dilde de tanımlı', () => {
  HDiagram.VIEW_OPTIONS.forEach((o) => {
    ['name', 'short', 'hint'].forEach((f) => {
      const k = 'ui.diag.view.' + o.id + '.' + f;
      ['tr', 'en'].forEach((lang) => ok(HI18n.has(k, lang), lang + ' tanımsız: ' + k));
    });
    ok(o.groupKey && HI18n.has(o.groupKey, 'tr') && HI18n.has(o.groupKey, 'en'),
      o.id + ' grup anahtarı tanımsız: ' + o.groupKey);
  });
});

console.log('\n--- Ekran çizildikten sonra eksik çeviri kalmıyor ---');

t('Kanvas çizildikten sonra HI18n.missing() BOŞ', () => {
  const c = makeCanvas();
  c.sb.HI18n.clearMissing();
  const d = demoState(c.sb);
  c.setState(d.state);
  c.sb.HDiagram.setViewOption('showWarnings', true);
  c.sb.HDiagram.setSelections([{ type: 'connector', id: d.j1.id }]);
  c.draw();
  const miss = c.sb.HI18n.missing();
  eq(miss.map((m) => m.lang + ' ' + m.key).join(', '), '', 'eksik çeviri:');
});

t('Sağ tık menüsü açıldıktan sonra da missing() BOŞ (her iki dilde)', () => {
  ['tr', 'en'].forEach((lang) => {
    const c = makeCanvas();
    c.sb.HI18n.setUiLang(lang);
    c.sb.HI18n.clearMissing();
    menuTextAll(c);
    const miss = c.sb.HI18n.missing();
    eq(miss.map((m) => m.lang + ' ' + m.key).join(', '), '', lang + ' eksik çeviri:');
  });
});

console.log('\n--- Dil değişince metinler GERÇEKTEN değişiyor ---');

t('Görünüm anahtarlarının adı / kısa adı / açıklaması dile göre değişir', () => {
  const c = makeCanvas();
  const byId = {};
  c.sb.HDiagram.VIEW_OPTIONS.forEach((o) => { byId[o.id] = o; });
  c.sb.HI18n.setUiLang('tr');
  const trName = byId.showWarnings.tr;
  const trHint = byId.showWarnings.hint;
  const trGroup = byId.showWarnings.group;
  c.sb.HI18n.setUiLang('en');
  ok(byId.showWarnings.tr !== trName, 'ad değişmedi: ' + trName);
  ok(byId.showWarnings.hint !== trHint, 'açıklama değişmedi');
  ok(byId.showWarnings.group !== trGroup, 'grup başlığı değişmedi');
  eq(byId.showWarnings.tr, 'Show Warnings', 'İngilizce ad');
  eq(byId.showWarnings.group, 'Warnings', 'İngilizce grup');
});

t('VIEW_OPTIONS nesneleri dil değişince YENİDEN KURULMUYOR (kimlik sabit)', () => {
  const c = makeCanvas();
  const first = c.sb.HDiagram.VIEW_OPTIONS[0];
  c.sb.HI18n.setUiLang('en');
  ok(c.sb.HDiagram.VIEW_OPTIONS[0] === first, 'liste yeniden kurulmuş — app.js referansları bayatlar');
});

t('Sağ tık menüsünün TÜM satırları dile göre değişir', () => {
  const tr = makeCanvas();
  tr.sb.HI18n.setUiLang('tr');
  const trText = menuTextAll(tr);
  const en = makeCanvas();
  en.sb.HI18n.setUiLang('en');
  const enText = menuTextAll(en);

  ok(trText.indexOf('Konektör Ekle') >= 0, 'Türkçe menü satırı yok');
  ok(enText.indexOf('Add Connector') >= 0, 'İngilizce menü satırı yok');
  ok(enText.indexOf('Konektör Ekle') < 0, 'İngilizce menüde Türkçe satır kalmış');
  ok(enText.indexOf('Ekrana Sığdır') < 0, 'İngilizce menüde "Ekrana Sığdır" kalmış');
  ok(enText.indexOf('Çoğalt') < 0, 'İngilizce menüde "Çoğalt" kalmış');
  ok(enText.indexOf('Ara Nokta Ekle') < 0, 'İngilizce menüde ara nokta satırı Türkçe kalmış');
  ok(enText.indexOf('Add Waypoint') >= 0, 'ara nokta satırı İngilizceye çevrilmemiş');
  ok(enText.indexOf('Swap Ends') >= 0, 'kablo menüsü İngilizceye çevrilmemiş');
});

t('Kanvas ipuçları (<title>) dile göre değişir', () => {
  const tr = makeCanvas();
  tr.sb.HI18n.setUiLang('tr');
  const d1 = demoState(tr.sb);
  tr.setState(d1.state);
  const trText = textOf(tr.draw());

  const en = makeCanvas();
  en.sb.HI18n.setUiLang('en');
  const d2 = demoState(en.sb);
  en.setState(d2.state);
  const enText = textOf(en.draw());

  ok(trText.indexOf('taşımak için sürükleyin') >= 0, 'Türkçe ipucu yok');
  ok(enText.indexOf('taşımak için sürükleyin') < 0, 'İngilizce çizimde Türkçe ipucu kalmış');
  ok(enText.toLowerCase().indexOf('drag') >= 0, 'İngilizce ipucu yok');
});

t('Bildirim (toast) metinleri dile göre değişir', () => {
  ['tr', 'en'].forEach((lang) => {
    const c = makeCanvas();
    c.sb.HI18n.setUiLang(lang);
    const d = demoState(c.sb);
    c.setState(d.state);
    c.draw();
    c.sb.__toasts.length = 0;
    c.sb.HDiagram.autoArrange();
    ok(c.sb.__toasts.length > 0, lang + ': bildirim üretilmedi');
    const msg = c.sb.__toasts[0].msg;
    if (lang === 'en') ok(/[A-Za-z]/.test(msg) && msg.indexOf('öğe') < 0, 'İngilizce bildirim Türkçe kalmış: ' + msg);
    else ok(msg.indexOf('öğe') >= 0 || msg.indexOf('Yerleşim') >= 0, 'Türkçe bildirim yok: ' + msg);
  });
});

t('Durum satırı (alt bar) metni dile göre değişir', () => {
  const seen = {};
  ['tr', 'en'].forEach((lang) => {
    const c = makeCanvas();
    const el = makeNode('div');
    c.doc.getElementById = (id) => (id === 'statusText' ? el : null);
    c.sb.HI18n.setUiLang(lang);
    const d = demoState(c.sb);
    c.setState(d.state);
    c.draw();
    c.sb.HDiagram.autoArrange();
    seen[lang] = el.textContent;
    ok(seen[lang].length > 0, lang + ': durum satırı yazılmadı');
  });
  ok(seen.tr !== seen.en, 'durum satırı dile göre değişmiyor: ' + seen.tr);
});

console.log('\n--- KULLANICI VERİSİ çevrilmez ---');

t('Sinyal adı, Ref Des ve pin numarası dil değişince AYNEN durur', () => {
  const c = makeCanvas();
  const d = demoState(c.sb);
  c.setState(d.state);
  c.sb.HDiagram.setViewOption('showPinNumbers', true);

  c.sb.HI18n.setUiLang('tr');
  const trText = textOf(c.draw());
  ok(trText.indexOf(USER_SIGNAL) >= 0, 'Türkçe çizimde sinyal adı yok');

  c.sb.HI18n.setUiLang('en');
  const enText = textOf(c.draw());
  ok(enText.indexOf(USER_SIGNAL) >= 0, 'İngilizce çizimde sinyal adı KAYBOLDU / çevrildi');
  ok(enText.indexOf(USER_REFDES) >= 0, 'İngilizce çizimde Ref Des kayboldu');
  ok(enText.indexOf(USER_PINNUM) >= 0, 'İngilizce çizimde pin numarası kayboldu');

  /* Veri nesnesinin kendisi de dokunulmamış olmalı — çeviri katmanı proje
   * durumuna asla yazmaz. */
  eq(c.sb.HSchema.signalPins(d.j1)[0].signal, USER_SIGNAL, 'sinyal adı değişmiş');
  eq(d.j1.refDes, USER_REFDES, 'Ref Des değişmiş');
});

t('Kullanıcı verisi İngilizce menüde de aynen görünür', () => {
  const c = makeCanvas();
  c.sb.HI18n.setUiLang('en');
  const text = menuTextAll(c);
  ok(text.indexOf(USER_REFDES) >= 0, 'menüde Ref Des yok');
  ok(text.indexOf('Güç Girişi') >= 0, 'menüde kullanıcının yazdığı ad çevrilmiş / kaybolmuş');
});

console.log('\n--- Başka modülün metni buraya kopyalanmadı ---');

t('Tip adları core/schema.js kaynağından O DİLDE okunur (kendi sözlüğümüzde yok)', () => {
  const c = makeCanvas();
  c.sb.HI18n.setUiLang('en');
  c.setState(demoState(c.sb).state);
  c.draw();
  c.sb.HDiagram.setSelections([]);
  c.sb.HDiagram.openContextMenu(10, 10, null);
  /* Tip listesi bir ALT SAYFADIR: satıra tıklanmadan hiç kurulmaz. */
  ok(clickRow(c.doc.body, 'Add Harness Point'), 'demet noktası satırı bulunamadı');
  const text = textOf(c.doc.body);
  /* NODE_TYPES'ın İngilizcesi şemada tanımlı; alt sayfada o görünmeli. */
  ok(text.indexOf('Breakout') >= 0, 'demet noktası tipi İngilizce gelmedi');
  ok(text.indexOf('Dallanma') < 0, 'tip adı Türkçe kalmış');
  c.sb.HDiagram.closeContextMenu();

  /* Ve bu metin bizim sözlüğümüzde DURMAMALI (iki kopya ayrışır). */
  const dict = diagKeys('en').map((k) => HI18n.d(k, 'en')).join(' ');
  ok(dict.indexOf('Dallanma Noktası') < 0, 'şema tip adı sözlüğe kopyalanmış');
  ok(dict.indexOf('Breakout') < 0, 'şema tip adı sözlüğe kopyalanmış (en)');
});

t('DRC bulguları HDrc\'den gelir; kanvas metni kendi çevirmez', () => {
  const c = makeCanvas();
  const d = demoState(c.sb);
  /* Kablosuz bir konektör bulgu üretir. */
  c.sb.HSchema.addConnector(d.state, { refDes: 'J9', pinCount: 2, x: 900, y: 400 });
  c.setState(d.state);
  c.sb.HDiagram.setViewOption('showWarnings', true);

  c.sb.HI18n.setUiLang('tr');
  const trText = textOf(c.draw());
  c.sb.HI18n.setUiLang('en');
  const enText = textOf(c.draw());
  ok(trText !== enText, 'uyarı rozeti metni dile göre değişmiyor (HDrc\'ye dil verilmemiş)');
});

console.log('\n--- Yedek yol: HI18n hiç yokken ---');

t('HI18n YOKKEN kanvas çökmüyor ve Türkçe gösteriyor', () => {
  const c = makeCanvas({ noI18n: true });
  ok(!c.sb.HI18n, 'i18n yüklenmiş — test kurulumu yanlış');
  const d = demoState(c.sb);
  c.setState(d.state);
  const text = textOf(c.draw());
  ok(text.indexOf('taşımak için sürükleyin') >= 0, 'yedek yolda Türkçe ipucu yok');
  ok(text.indexOf(USER_SIGNAL) >= 0, 'yedek yolda kullanıcı verisi yok');
});

t('HI18n YOKKEN sağ tık menüsü Türkçe kurulur', () => {
  const c = makeCanvas({ noI18n: true });
  const text = menuTextAll(c);
  ok(text.indexOf('Konektör Ekle') >= 0, 'yedek yolda menü Türkçe değil');
  ok(text.indexOf('ui.diag.') < 0, 'yedek yolda ham anahtar sızmış');
});

t('HI18n YOKKEN görünüm anahtarları Türkçe adlarını verir', () => {
  const c = makeCanvas({ noI18n: true });
  const byId = {};
  c.sb.HDiagram.VIEW_OPTIONS.forEach((o) => { byId[o.id] = o; });
  eq(byId.showWarnings.tr, 'Uyarıları Göster');
  eq(byId.showWarnings.group, 'Uyarılar');
  ok(byId.showWarnings.hint.length > 10, 'açıklama yok');
});

console.log('\n--- Ham anahtar ekrana sızmıyor ---');

t('Çizimde ve menüde hiçbir yerde ham "ui.diag." anahtarı görünmüyor', () => {
  ['tr', 'en'].forEach((lang) => {
    const c = makeCanvas();
    c.sb.HI18n.setUiLang(lang);
    const d = demoState(c.sb);
    c.setState(d.state);
    c.sb.HDiagram.setSelections([{ type: 'connector', id: d.j1.id }]);
    const drawn = textOf(c.draw());
    ok(drawn.indexOf('ui.diag.') < 0, lang + ': çizimde ham anahtar');
    ok(menuTextAll(c).indexOf('ui.diag.') < 0, lang + ': menüde ham anahtar');
  });
});

t('Doldurulmamış {yer tutucu} ekrana çıkmıyor', () => {
  ['tr', 'en'].forEach((lang) => {
    const c = makeCanvas();
    c.sb.HI18n.setUiLang(lang);
    const text = menuTextAll(c);
    const m = text.match(/\{[A-Za-z0-9_]+\}/);
    eq(m ? m[0] : '', '', lang + ': ham yer tutucu kalmış');
  });
});

console.log('\n' + (fail ? '❌ ' + fail + ' test başarısız (' + pass + ' geçti)'
  : '✅ ' + pass + ' testin tamamı geçti'));
process.exit(fail ? 1 : 0);
