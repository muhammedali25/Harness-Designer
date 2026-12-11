/* Kanvas üstünden konektör düzenleme testleri
 *
 * Kapsam (hepsi ui/diagram.js içinde):
 *   · Seçili konektörün üstündeki şerit — cinsiyet rozeti + `−  N  +` sayacı
 *   · core/connectorfit.js YOKKEN kanvasın ayakta kalması (koruma)
 *   · libraryMenuGroups — kütüphane menüsünün pin sayısına göre gruplanması
 *   · Yerinde (inline) düzenleme — Enter / Esc / Tab ve kısayol yalıtımı
 *   · Seçim çerçevesinin cinsiyete göre sınıf alması
 *   · Mevcut kanvas davranışlarının kırılmadığı (seçim, sürükleme, sağ tık)
 *
 * Desen tests/viewsearch-test.js'ten alınmıştır: gerçek bir SVG ağacı kuran
 * SAHTE DOM. Buradaki fark, sahte düğümlerin DİNLEYİCİLERİ SAKLAMASIDIR —
 * çünkü sınanan şeylerin çoğu (çift tık, düğmeye tıklama, klavye) olayla
 * tetikleniyor. Olay göndermeden "çizildi mi" diye bakmak, düğmenin
 * çalışıp çalışmadığını hiç sınamazdı.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');

const FILES = ['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js',
  'core/schema.js', 'core/numbering.js', 'render/symbols.js', 'render/face.js',
  'data/library.js', 'data/inserts.js', 'data/wirespec.js', 'data/cables.js',
  'core/migrate.js', 'data/teststd.js', 'core/derive.js', 'core/drc.js', 'core/demo.js',
  /* GERÇEK uyum modülü yüklenir (index.html'de de ui/diagram.js'ten önce
   * gelir). Sözleşmeyi taklit etmek yerine gerçeğiyle sınamak, iki modülün
   * imza uyuşmazlığını (ör. eksik 4. argüman yüzünden boş dönen wiredLost)
   * yakalayan tek yoldur. Modülün YOKLUĞU ayrıca sınanır. */
  'core/connectorfit.js',
  /* GERÇEK simge seti. Sahtesini koymak, menüde kullanılan bir adın sette
   * OLMADIĞINI (yazım hatası → sessizce boş kutu) yakalayamazdı; sınanmak
   * istenen tam olarak bu. index.html'de de ui/diagram.js'ten önce gelir. */
  'render/icons.js',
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
    addEventListener(type, fn) {
      (this.listeners[type] || (this.listeners[type] = [])).push(fn);
    },
    removeEventListener(type, fn) {
      const l = this.listeners[type];
      if (!l) return;
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    },
    /* Testin olay göndermesi için. Gerçek yayılma (bubbling) taklit
     * EDİLMEZ: sınanan dinleyiciler hedefin kendisindedir ve kodun
     * stopPropagation çağrıları zaten sayılıyor. */
    dispatch(type, evt) {
      const e = Object.assign({
        target: node, button: 0, clientX: 0, clientY: 0,
        preventDefault() { e.defaultPrevented = true; },
        stopPropagation() { e.propagationStopped = true; }
      }, evt || {});
      e.preventDefault = () => { e.defaultPrevented = true; };
      e.stopPropagation = () => { e.propagationStopped = true; };
      (node.listeners[type] || []).slice().forEach((fn) => fn(e));
      return e;
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    closest() { return null; },
    /* Uyarı balonu "dışarı tıklandı mı"yı bununla soruyor; gerçekten
     * dolaşmazsa balonun İÇİNE tıklamak da onu kapatır ve test yanlış
     * yeşile döner. */
    contains(other) {
      let found = false;
      walk(node, (n) => { if (n === other) found = true; });
      return found;
    },
    focus() { },
    select() { },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; }
  };
  Object.defineProperty(node, 'firstChild', {
    get() { return this.children.length ? this.children[0] : null; }
  });
  /* innerHTML='' GERÇEKTEN temizler: ctx menüsü sayfa değiştirirken bunu
   * kullanıyor; sahte düğüm yalnızca alanı yazsaydı eski sayfanın satırları
   * listede kalır ve sayımlar yanlış çıkardı. */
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
    /* YAKALAMA (capture) BAYRAĞI SAKLANIR — ve dispatch ona uyar.
     *
     * NEDEN GEREKLİ: kanvas, uyarı balonunun Esc'ini belgeye YAKALAMA
     * evresinde bağlıyor (addEventListener(..., true)), kendi kısayollarını
     * ise kabarma (bubble) evresinde. Gerçek tarayıcıda yakalama evresindeki
     * stopPropagation, kabarma dinleyicisine sırayı hiç getirmez; balonun
     * Esc'i bu yüzden seçimi TEMİZLEMEZ. Bayrağı yok sayan bir sahte DOM bu
     * sözleşmeyi sınayamaz, üstelik gerçekte doğru olan davranışı yanlışmış
     * gibi gösterirdi (bu test yazılırken tam olarak bu oldu). */
    addEventListener(type, fn, capture) {
      (doc.listeners[type] || (doc.listeners[type] = [])).push({ fn: fn, capture: !!capture });
    },
    removeEventListener(type, fn) {
      const l = doc.listeners[type];
      if (!l) return;
      const i = l.findIndex((x) => x.fn === fn);
      if (i >= 0) l.splice(i, 1);
    },
    dispatch(type, evt) {
      const e = Object.assign({ target: null, button: 0, clientX: 0, clientY: 0 }, evt || {});
      e.preventDefault = () => { e.defaultPrevented = true; };
      e.stopPropagation = () => { e.propagationStopped = true; };
      const all = (doc.listeners[type] || []).slice();
      all.filter((x) => x.capture).forEach((x) => x.fn(e));
      if (e.propagationStopped) return e;
      all.filter((x) => !x.capture).forEach((x) => x.fn(e));
      return e;
    },
    body: makeNode('body'),
    activeElement: null
  };
  return doc;
}

/* --- Ağaçta gezinme yardımcıları --- */

function hasClass(node, cls) {
  if (!node) return false;
  if (node.classes && node.classes[cls]) return true;
  const bits = String(node.className || '') + ' ' + String((node.attrs && node.attrs.class) || '');
  return bits.split(/\s+/).indexOf(cls) >= 0;
}

function walk(node, fn) {
  if (!node) return;
  fn(node);
  (node.children || []).forEach((c) => walk(c, fn));
}

function findAll(root, pred) {
  const out = [];
  walk(root, (n) => { if (pred(n)) out.push(n); });
  return out;
}

function byClass(root, cls) { return findAll(root, (n) => hasClass(n, cls)); }
function byTag(root, tag) { return findAll(root, (n) => n.tagName === tag); }
function firstByClass(root, cls) { return byClass(root, cls)[0] || null; }

/* Görünen metinleri toplar (menü satırlarını bulmak için). */
function textOf(node) {
  let s = '';
  walk(node, (n) => { if (n.textContent) s += n.textContent + ' '; });
  return s.trim();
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
    innerWidth: 1400,
    innerHeight: 900,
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
  return sandbox;
}

function makeCanvas() {
  const sb = makeSandbox();
  const svgEl = makeNode('svg');
  let cur = sb.HSchema.createEmpty();
  const changes = [];
  /* onChange / onEdit app.js'teki kalıbı taklit eder: onChange TAM yeniden
   * çizim yapar, onEdit yapmaz (bkz. app.js). Sayacın kendini tazelemesi
   * buna bağlı olduğu için testte de aynısı kurulmalıdır. */
  sb.HDiagram.init({
    svg: svgEl,
    getState: () => cur,
    onChange: (why) => { changes.push(why); sb.HDiagram.render(); },
    onEdit: (why) => { changes.push('edit:' + why); },
    onSelectionChange: () => { }
  });
  return {
    sb: sb,
    svg: svgEl,
    doc: sb.document,
    changes: changes,
    setState: (s) => { cur = s; },
    getState: () => cur,
    draw: () => { sb.HDiagram.render(); return svgEl; }
  };
}

/* ================= Uyum modülünü izleme / yerine koyma =================
 *
 * VARSAYILAN GERÇEK MODÜLDÜR: çağrılar yalnızca SARILIR (kim neyle çağırdı
 * kaydedilir), davranış gerçek core/connectorfit.js + core/schema.js'ten
 * gelir. Böylece imza uyuşmazlıkları sahte bir sözleşmenin arkasına
 * saklanamaz.
 *
 * opts ile tek tek fonksiyonlar DEĞİŞTİRİLEBİLİR; yalnızca gerçek veriyle
 * kurulması zor durumlar (bozuk modül, izin verilmeyen değişiklik) için.
 */
function installFit(sb, opts) {
  opts = opts || {};
  const real = sb.HConnectorFit;
  const calls = { pinCountChange: [], setPinCount: [], rankLibrary: [], limits: [] };
  const F = Object.assign({}, real);

  F.rankLibrary = function (entries, n) {
    calls.rankLibrary.push(n);
    return (opts.rankLibrary || real.rankLibrary)(entries, n);
  };
  F.pinCountLimits = function (conn, entry) {
    calls.limits.push(conn && conn.id);
    return (opts.pinCountLimits || real.pinCountLimits)(conn, entry);
  };
  F.pinCountChange = function (conn, n, entry, o) {
    calls.pinCountChange.push({ to: n, opts: o });
    return (opts.pinCountChange || real.pinCountChange)(conn, n, entry, o);
  };
  sb.HConnectorFit = F;

  const realSet = sb.HSchema.setPinCount;
  sb.HSchema.setPinCount = function (state, conn, n, o) {
    calls.setPinCount.push({ to: n, opts: o });
    return (opts.setPinCount || realSet)(state, conn, n, o);
  };
  sb.__fitCalls = calls;
  return calls;
}

/* ================= Test çatısı ================= */

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e)); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ================= Kurulum yardımcıları ================= */

/* Tek konektörlü, seçime hazır kanvas. */
function oneConn(extra, opts) {
  const c = makeCanvas();
  const s = c.sb.HSchema.createEmpty();
  const j1 = c.sb.HSchema.addConnector(s, Object.assign({ refDes: 'J1', pinCount: 4, x: 100, y: 100 }, extra || {}));
  c.setState(s);
  if (opts && opts.noFit) {
    /* Modül GERÇEKTEN yükleniyor (FILES); yokluğunu sınamak için kaldırılır.
     * setPinCount da düşer — kanvas ikisini birlikte arar.
     *
     * SİLME BAĞLAMIN İÇİNDE YAPILIR: vm bağlamında içeriden tanımlanan genel
     * değişkenler bağlamın kendi global'inde durur; ana taraftaki sandbox
     * nesnesinden `delete` etmek onları GİZLEMEZ (denendi, içeride hâlâ
     * görünüyorlardı). */
    vm.runInContext(
      'delete window.HConnectorFit; if (window.HSchema) delete HSchema.setPinCount;',
      c.sb);
  } else {
    installFit(c.sb, (opts && opts.fit) || {});
  }
  c.conn = j1;
  c.select = () => c.sb.HDiagram.setSelection({ type: 'connector', id: j1.id });
  return c;
}

function titleBar(c) { return byClass(c.svg, 'conn-title-bar')[0]; }
function inputOf(c) { return byTag(c.svg, 'input')[0] || null; }
function refHit(c) { return byClass(c.svg, 'title-ref-hit')[0] || null; }
function nameHit(c) { return byClass(c.svg, 'title-name-hit')[0] || null; }
function rowHit(c, i) { return byClass(c.svg, 'pin-row-hit')[i || 0] || null; }

/* GERÇEK bir tek tık: mousedown + (belge düzeyinde) mouseup, arada hareket
 * YOK. Kanvas kararı mouseup'ta veriyor — sürüklemeden ayırt edebilmek için.
 * Yalnızca mousedown göndermek bu akışı hiç sınamazdı. */
function click(c, node, evt) {
  ok(node, 'tıklanacak düğüm bulunamadı');
  node.dispatch('mousedown', Object.assign({ button: 0, clientX: 200, clientY: 200 }, evt || {}));
  c.doc.dispatch('mouseup', Object.assign({ clientX: 200, clientY: 200 }, evt || {}));
}

/* Bas → HAREKET ettir → bırak. Düzenleme AÇILMAMALI, bu bir sürüklemedir. */
function dragOn(c, node, dx, dy) {
  ok(node, 'sürüklenecek düğüm bulunamadı');
  node.dispatch('mousedown', { button: 0, clientX: 200, clientY: 200 });
  c.doc.dispatch('mousemove', { clientX: 200 + (dx || 0), clientY: 200 + (dy || 0) });
  c.doc.dispatch('mouseup', { clientX: 200 + (dx || 0), clientY: 200 + (dy || 0) });
}

/* GERÇEK çift tık: iki ayrı mousedown. Hedef düğüm ARADA yeniden çizilir
 * (ilk tık seçimi değiştirip render tetikler), bu yüzden her tıklamadan önce
 * yeniden bulunur. Kanvasın çift tıkı DOM düğümüne değil mantıksal hedefe
 * göre saymasının sebebi tam olarak budur; test de aynı yoldan geçmeli. */
function dblTap(find) {
  const first = find();
  ok(first, 'çift tık hedefi bulunamadı');
  first.dispatch('mousedown', { button: 0 });
  const second = find();
  ok(second, 'çift tık hedefi ikinci turda kayboldu');
  second.dispatch('mousedown', { button: 0 });
}

/* ================= 1) Şerit yalnızca seçiliyken ================= */

console.log('\n--- Kanvas üstü şerit ---');

t('Şerit ve sayaç SEÇİM YOKKEN çizilmez', () => {
  const c = oneConn();
  c.draw();
  eq(byClass(c.svg, 'conn-edit-strip').length, 0, 'seçimsiz şerit çizilmiş');
  eq(byClass(c.svg, 'pin-counter').length, 0, 'seçimsiz sayaç çizilmiş');
});

t('Seçilince şerit ve `− N +` sayacı belirir', () => {
  const c = oneConn();
  c.select();
  eq(byClass(c.svg, 'conn-edit-strip').length, 1, 'şerit yok');
  const counter = firstByClass(c.svg, 'pin-counter');
  ok(counter, 'sayaç yok');
  eq(firstByClass(counter, 'pc-value').textContent, '4', 'sayaç değeri yanlış');
  eq(byClass(counter, 'pc-dec').length, 1, '− düğmesi yok');
  eq(byClass(counter, 'pc-inc').length, 1, '+ düğmesi yok');
});

t('Seçim kalkınca şerit yeniden kaybolur', () => {
  const c = oneConn();
  c.select();
  c.sb.HDiagram.setSelections([]);
  eq(byClass(c.svg, 'conn-edit-strip').length, 0, 'şerit seçim kalkınca kalmış');
});

t('Yalnızca SEÇİLİ konektörde şerit var (kalabalık şemada)', () => {
  const c = oneConn();
  const s = c.getState();
  c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 4, x: 500, y: 100 });
  c.select();
  eq(byClass(c.svg, 'conn-edit-strip').length, 1, 'seçili olmayan konektörde de şerit var');
});

/* ================= 2) HConnectorFit yokken koruma ================= */

console.log('\n--- Modül yokken koruma ---');

t('HConnectorFit yokken çizim çökmez, sayaç görünmez', () => {
  const c = oneConn(null, { noFit: true });
  c.select();                                  /* atmamalı */
  ok(byClass(c.svg, 'conn-box').length >= 1, 'konektör hiç çizilmemiş');
  eq(byClass(c.svg, 'pin-counter').length, 0, 'modülsüz sayaç çizilmiş');
  /* Cinsiyet rozeti connectorfit'e bağlı değildir; o çalışmaya devam eder. */
  eq(byClass(c.svg, 'gender-badge').length, 1, 'cinsiyet rozeti de düşmüş');
});

t('Yalnızca HSchema.setPinCount eksikken de sayaç çizilmez', () => {
  const c = oneConn();
  delete c.sb.HSchema.setPinCount;
  c.select();
  eq(byClass(c.svg, 'pin-counter').length, 0, 'uygulayıcı yokken sayaç çizilmiş');
});

t('HConnectorFit yokken kütüphane menüsü yine de tüm kayıtları verir', () => {
  const c = oneConn(null, { noFit: true });
  const all = c.sb.HLibrary.all();
  const groups = c.sb.HDiagram.libraryMenuGroups(all, 4);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  eq(total, all.length, 'modülsüz kayıt kaybı var');
  eq(groups.length, 1, 'modülsüz tek grup bekleniyordu');
  eq(groups[0].key, 'unknown', 'modülsüz grup nötr olmalı');
});

/* ================= 3) Pin sayacı davranışı ================= */

console.log('\n--- Pin sayacı ---');

t('+ tıklaması pinCountChange sorar ve setPinCount çağırır', () => {
  const c = oneConn();
  const calls = c.sb.__fitCalls;
  c.select();
  firstByClass(c.svg, 'pc-inc').dispatch('click', {});
  eq(calls.pinCountChange[0].to, 5, 'pinCountChange 5 ile sorulmadı');
  eq(calls.setPinCount[0].to, 5, 'setPinCount 5 ile çağrılmadı');
  eq(c.sb.HSchema.signalPins(c.conn).length, 5, 'pin sayısı artmadı');
  eq(c.changes.filter((x) => x === 'pin-sayisi').length, 1, 'onChange bir kez çağrılmalı');
});

/* SÖZLEŞME BEKÇİSİ: pinCountChange'in kablolu pinleri sayabilmesi için
 * proje durumunun 4. argümanda verilmesi ŞARTTIR (connectorfit resolveState).
 * Atlanırsa wiredLost hep boş döner ve kablolu pin onay sorulmadan silinir. */
t('pinCountChange proje durumuyla birlikte çağrılıyor (4. argüman)', () => {
  const c = oneConn();
  c.select();
  firstByClass(c.svg, 'pc-inc').dispatch('click', {});
  const call = c.sb.__fitCalls.pinCountChange[0];
  ok(call.opts && call.opts.state, 'state 4. argümanda geçilmemiş');
  eq(call.opts.state, c.getState(), 'geçilen state projenin kendisi değil');
});

t('− tıklaması pin azaltır; alt sınırda düğme sönük', () => {
  const c = oneConn({ pinCount: 2 }, { fit: { pinCountLimits: () => ({ min: 1, max: 64, step: 1, snap: null, fixed: false }) } });
  c.select();
  firstByClass(c.svg, 'pc-dec').dispatch('click', {});
  eq(c.sb.HSchema.signalPins(c.conn).length, 1, 'pin azalmadı');
  const dec = firstByClass(c.svg, 'pc-dec');
  ok(hasClass(dec, 'disabled'), 'alt sınırda − sönük değil');
  dec.dispatch('click', {});
  eq(c.sb.HSchema.signalPins(c.conn).length, 1, 'sönük düğme yine de çalışmış');
});

t('fixed:true — iki düğme de sönük ve gerekçe ipucu var', () => {
  const c = oneConn(null, {
    fit: { pinCountLimits: () => ({ min: 9, max: 9, step: 1, snap: [9], fixed: true, reason: 'D-Sub 9 sabittir.' }) }
  });
  c.select();
  const counter = firstByClass(c.svg, 'pin-counter');
  ok(hasClass(counter, 'fixed'), 'sayaç fixed işaretini almamış');
  ['pc-dec', 'pc-inc'].forEach((cls) => {
    const b = firstByClass(counter, cls);
    ok(hasClass(b, 'disabled'), cls + ' sönük değil');
    ok(textOf(b).indexOf('D-Sub 9 sabittir.') >= 0, cls + ' gerekçesi yazılmamış');
  });
  firstByClass(counter, 'pc-inc').dispatch('click', {});
  eq(c.sb.HSchema.signalPins(c.conn).length, 4, 'sabit konektörde pin sayısı değişmiş');
});

t('Shift+tık standart (snap) sayıya atlar, düz tık birer birer ilerler', () => {
  const lim = { min: 1, max: 64, step: 1, snap: [9, 15, 25, 37], fixed: false };
  const N = makeSandbox();
  eq(N.HDiagram.nextPinCount(4, 1, lim, false), 5, 'düz tık birer birer ilerlemiyor');
  eq(N.HDiagram.nextPinCount(4, 1, lim, true), 9, 'Shift ile sonraki standarda atlamadı');
  eq(N.HDiagram.nextPinCount(15, 1, lim, true), 25, 'Shift ileri atlama yanlış');
  eq(N.HDiagram.nextPinCount(15, -1, lim, true), 9, 'Shift geri atlama yanlış');
  eq(N.HDiagram.nextPinCount(37, 1, lim, true), 37, 'son standarttan öteye atlamamalı');
  eq(N.HDiagram.nextPinCount(9, -1, lim, true), 9, 'ilk standarttan geriye atlamamalı');
});

t('Shift+tık gerçekten snap değerini uygular', () => {
  const c = oneConn({ pinCount: 4 }, {
    fit: { pinCountLimits: () => ({ min: 1, max: 64, step: 1, snap: [9, 15, 25], fixed: false }) }
  });
  c.select();
  firstByClass(c.svg, 'pc-inc').dispatch('click', { shiftKey: true });
  eq(c.sb.HSchema.signalPins(c.conn).length, 9, 'Shift+tık standart sayıya atlamadı');
});

/* Son pini GERÇEKTEN kablolu bir proje. Sahte pinCountChange yanıtı yerine
 * gerçek veri kullanılır: böylece "state geçildi mi", "wiredLost okundu mu"
 * ve "schema onayı nasıl aldı" zinciri baştan sona sınanır. */
function wiredLastPin(pinCount) {
  const c = oneConn({ pinCount: pinCount || 4 });
  const s = c.getState();
  const j2 = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  const last = c.sb.HSchema.signalPins(c.conn)[(pinCount || 4) - 1];
  last.signal = '28V_PWR';
  c.sb.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.conn.id, pinId: last.id },
    endB: { kind: 'connector', refId: j2.id, pinId: c.sb.HSchema.signalPins(j2)[0].id },
    lengthMm: 250
  });
  return c;
}

t('Kablolu pin silinecekse ONAY istenir; hayır denince hiçbir şey değişmez', () => {
  const c = wiredLastPin(4);
  let asked = null;
  c.sb.confirm = (msg) => { asked = msg; return false; };
  c.select();
  firstByClass(c.svg, 'pc-dec').dispatch('click', {});
  ok(asked, 'onay istenmedi');
  ok(asked.indexOf('28V_PWR') >= 0, 'kaybolacak pin onay metninde yok:\n' + asked);
  eq(c.sb.HSchema.signalPins(c.conn).length, 4, 'hayır denmesine rağmen pin silinmiş');
  eq(c.getState().wires.length, 1, 'hayır denmesine rağmen kablo silinmiş');
  eq(c.sb.__fitCalls.setPinCount.length, 0, 'hayır denmesine rağmen setPinCount çağrılmış');
});

t('Kablolu pin silinecekse EVET denince uygulanır ve kablo temizlenir', () => {
  const c = wiredLastPin(4);
  c.sb.confirm = () => true;
  c.select();
  firstByClass(c.svg, 'pc-dec').dispatch('click', {});
  eq(c.sb.HSchema.signalPins(c.conn).length, 3, 'evet denmesine rağmen uygulanmadı');
  eq(c.getState().wires.length, 0, 'kopan kablo projede kalmış (sarkan uç)');
  eq(c.sb.__fitCalls.setPinCount[0].opts.wires, 'delete', "şemaya wires:'delete' bildirilmemiş");
});

t('confirm yoksa kablolu pin SİLİNMEZ (sessiz veri kaybı olmaz)', () => {
  const c = wiredLastPin(4);
  c.select();                                   /* c.sb.confirm tanımlı değil */
  firstByClass(c.svg, 'pc-dec').dispatch('click', {});
  eq(c.sb.HSchema.signalPins(c.conn).length, 4, 'onay penceresi yokken pin silinmiş');
  eq(c.getState().wires.length, 1, 'onay penceresi yokken kablo silinmiş');
});

t('Kablosuz pin silinirken onay SORULMAZ', () => {
  const c = oneConn({ pinCount: 4 });
  let asked = false;
  c.sb.confirm = () => { asked = true; return true; };
  c.select();
  firstByClass(c.svg, 'pc-dec').dispatch('click', {});
  eq(asked, false, 'boş pin için gereksiz onay sorulmuş');
  eq(c.sb.HSchema.signalPins(c.conn).length, 3, 'boş pin silinmedi');
});

t('Bağ kopacaksa temizlenecek alanlar onay metninde ADIYLA yazılır', () => {
  const c = oneConn({ pinCount: 4 }, {
    fit: {
      pinCountChange: (conn, n) => ({
        allowed: true, from: 4, to: n, fit: 'mismatch', detach: true,
        lostPins: [{ num: '4' }], wiredLost: [{ num: '4', signal: 'GND' }], wiredKnown: true,
        /* Gerçek biçim: [{ key, tr, value }] — arayüz 'tr' alanını yazmalı,
         * ham anahtarı ('partNumber') değil. */
        clearedFields: [
          { key: 'libraryId', tr: 'Kütüphane Kaydı', value: 'x' },
          { key: 'partNumber', tr: 'Parça Numarası', value: 'y' }
        ],
        warning: 'J1: pin sayısı 4 -> 3 yapılırsa bağ kopacak.'
      })
    }
  });
  let asked = null;
  c.sb.confirm = (m) => { asked = m; return false; };
  c.select();
  firstByClass(c.svg, 'pc-dec').dispatch('click', {});
  ok(asked, 'onay istenmedi');
  ok(asked.indexOf('Kütüphane Kaydı') >= 0, 'alan adı Türkçesiyle yazılmamış:\n' + asked);
  ok(asked.indexOf('Parça Numarası') >= 0, 'ikinci alan yazılmamış');
  ok(asked.indexOf('[object Object]') < 0, 'nesne ham hâliyle basılmış');
  ok(asked.indexOf('bağ kopacak') >= 0, 'modülün uyarı cümlesi kullanılmamış');
});

t('allowed:false ise setPinCount hiç çağrılmaz', () => {
  const c = oneConn(null, {
    fit: { pinCountChange: () => ({ allowed: false, warning: 'Sabit kayıt.', wiredLost: [], clearedFields: [] }) }
  });
  c.select();
  firstByClass(c.svg, 'pc-inc').dispatch('click', {});
  eq(c.sb.__fitCalls.setPinCount.length, 0, 'izin yokken uygulanmış');
  eq(c.sb.HSchema.signalPins(c.conn).length, 4, 'izin yokken pin sayısı değişmiş');
});

t('pinCountChange atarsa kanvas çökmez', () => {
  const c = oneConn(null, { fit: { pinCountChange: () => { throw new Error('bozuk modül'); } } });
  c.select();
  firstByClass(c.svg, 'pc-inc').dispatch('click', {});
  eq(c.sb.HSchema.signalPins(c.conn).length, 4, 'bozuk modülle pin sayısı değişmiş');
});

/* ================= 4) Kütüphane menüsü sıralaması ================= */

console.log('\n--- Kütüphane menüsü ---');

const LIB_FAKE = [
  { id: 'a', name: 'A-9', commonPinCounts: [9] },
  { id: 'b', name: 'B-4', commonPinCounts: [4] },
  { id: 'c', name: 'C-bilinmez' },
  { id: 'd', name: 'D-25', commonPinCounts: [25] },
  { id: 'e', name: 'E-4', commonPinCounts: [4] }
];

t('Uyanlar ÜSTTE, bilinmeyen AYRI, uymayan ALTTA', () => {
  const c = oneConn();
  const groups = c.sb.HDiagram.libraryMenuGroups(LIB_FAKE, 4);
  eq(groups.map((g) => g.key).join(','), 'fit,unknown,other', 'grup sırası yanlış');
  eq(groups[0].items.map((r) => r.entry.id).join(','), 'b,e', 'uyanlar yanlış');
  eq(groups[1].items.map((r) => r.entry.id).join(','), 'c', 'bilinmeyen grubu yanlış');
  eq(groups[2].items.map((r) => r.entry.id).sort().join(','), 'a,d', 'uymayanlar yanlış');
});

t("'unknown' uyumsuzdan AYRI gruptadır ve uyarı sınıfı almaz", () => {
  const c = oneConn();
  const groups = c.sb.HDiagram.libraryMenuGroups(LIB_FAKE, 4);
  const unknown = groups.find((g) => g.key === 'unknown');
  const other = groups.find((g) => g.key === 'other');
  ok(unknown && other && unknown !== other, 'bilinmeyen ile uymayan aynı grupta');
  eq(unknown.items[0].fit, 'unknown', 'bilinmeyen kayda mismatch damgası vurulmuş');
  ok(other.items.every((r) => r.fit === 'mismatch'), 'uymayan grubuna bilinmeyen sızmış');
});

t('Hiçbir kayıt kaybolmuyor — giriş sayısı = çıkış sayısı', () => {
  const c = oneConn();
  const all = c.sb.HLibrary.all();
  const groups = c.sb.HDiagram.libraryMenuGroups(all, 9);
  const out = groups.reduce((n, g) => n + g.items.length, 0);
  eq(out, all.length, 'gerçek kütüphanede kayıt kaybı');
  const ids = new Set();
  groups.forEach((g) => g.items.forEach((r) => ids.add(r.entry.id)));
  eq(ids.size, all.length, 'kayıt yinelenmiş ya da düşmüş');
});

t('Satıra ASIL kayıt bağlanır (modülün süslediği kopya değil)', () => {
  const c = oneConn();
  const all = c.sb.HLibrary.all();
  const groups = c.sb.HDiagram.libraryMenuGroups(all, 4);
  groups.forEach((g) => g.items.forEach((r) => {
    ok(all.indexOf(r.entry) >= 0, r.entry.id + ' için kopya nesne bağlanmış');
    eq(r.entry.fit, undefined, 'uyum alanı asıl kayda sızmış');
  }));
});

t('rankLibrary kayıt DÜŞÜRSE bile menü eksilmez (güvenlik ağı)', () => {
  const c = oneConn(null, {
    fit: { rankLibrary: () => ({ matching: [], other: [] }) }    /* her şeyi yutan modül */
  });
  const groups = c.sb.HDiagram.libraryMenuGroups(LIB_FAKE, 4);
  const out = groups.reduce((n, g) => n + g.items.length, 0);
  eq(out, LIB_FAKE.length, 'yutulan kayıtlar geri gelmedi');
  eq(groups.length, 1, 'kurtarılan kayıtlar nötr grupta toplanmalı');
  eq(groups[0].key, 'unknown', 'kurtarılan kayıt uymayan sayılmış');
});

t('rankLibrary kaydı İKİ listeye birden koysa da satır yinelenmez', () => {
  const c = oneConn(null, {
    fit: {
      rankLibrary: (entries) => ({
        matching: entries.map((e) => Object.assign({}, e, { fit: 'exact', reason: 'x' })),
        other: entries.map((e) => Object.assign({}, e, { fit: 'mismatch', reason: 'y' }))
      })
    }
  });
  const groups = c.sb.HDiagram.libraryMenuGroups(LIB_FAKE, 4);
  const out = groups.reduce((n, g) => n + g.items.length, 0);
  eq(out, LIB_FAKE.length, 'yinelenen kayıtlar iki kez listelenmiş');
});

t('rankLibrary atarsa menü yine tam listeyi gösterir', () => {
  const c = oneConn(null, { fit: { rankLibrary: () => { throw new Error('bozuk'); } } });
  const groups = c.sb.HDiagram.libraryMenuGroups(LIB_FAKE, 4);
  eq(groups.reduce((n, g) => n + g.items.length, 0), LIB_FAKE.length, 'bozuk modülde kayıt kaybı');
});

t('Sarmalayıcı biçim ({entry,fit,reason}) de okunur', () => {
  const c = oneConn(null, {
    fit: {
      rankLibrary: (entries) => ({
        matching: [{ entry: entries[1], fit: 'exact', reason: '4 pin' }],
        other: entries.filter((e) => e.id !== 'b').map((e) => ({ entry: e, fit: 'mismatch', reason: 'z' }))
      })
    }
  });
  const groups = c.sb.HDiagram.libraryMenuGroups(LIB_FAKE, 4);
  eq(groups[0].items[0].entry.id, 'b', 'sarmalayıcı biçimde kayıt çözülemedi');
  eq(groups[0].items[0].reason, '4 pin', 'gerekçe taşınmadı');
  eq(groups.reduce((n, g) => n + g.items.length, 0), LIB_FAKE.length, 'sarmalayıcı biçimde kayıt kaybı');
});

t('Kütüphaneden Uygula uzun liste yerine ortak aramalı seçiciyi açar', () => {
  const c = oneConn();let requested=null;
  c.sb.HInspector={render(){},openLibraryPicker:id=>{requested=id;}};
  c.select();c.sb.HDiagram.openContextMenu(20,20,{type:'connector',id:c.conn.id});
  const menu=c.doc.body.children[c.doc.body.children.length-1];
  const button=findAll(menu,n=>n.tagName==='button'&&textOf(n).includes('Kütüphaneden Uygula'))[0];
  ok(button,'kütüphane komutu yok');button.dispatch('click',{});
  eq(requested,c.conn.id,'yanlış konektör seçiciye gönderildi');
  eq(byClass(menu,'ctx-lib').length,0,'yüzlerce katalog satırı menüye basılmış');
});

t('Seçici katmanına geçiş menüyü kapatır; önizleme proje verisini değiştirmez', () => {
  const c=oneConn();let opened=0;const before=JSON.stringify(c.getState());
  c.sb.HInspector={render(){},openLibraryPicker:()=>{opened++;}};c.select();
  c.sb.HDiagram.openContextMenu(20,20,{type:'connector',id:c.conn.id});
  const menu=c.doc.body.children[c.doc.body.children.length-1];
  findAll(menu,n=>n.tagName==='button'&&textOf(n).includes('Kütüphaneden Uygula'))[0].dispatch('click',{});
  eq(opened,1);eq(JSON.stringify(c.getState()),before,'önizleme modeli değiştirdi');
  eq(menu.parentNode,null,'eski menü açık kaldı');
});

/* ================= 5) Yerinde düzenleme ================= */

console.log('\n--- Yerinde düzenleme ---');

t('Başlığa çift tık Ref Des giriş alanını açar', () => {
  const c = oneConn();
  c.select();
  dblTap(() => titleBar(c));
  const inp = inputOf(c);
  ok(inp, 'giriş alanı açılmadı');
  eq(inp.value, 'J1', 'mevcut değer yüklenmemiş');
  ok(byClass(c.svg, 'inline-edit').length === 1, 'foreignObject sarmalayıcı yok');
});

t('Başlık çubuğunun boş kısmına tek tık düzenleme açmaz (orası sürükleme yüzeyi)', () => {
  const c = oneConn();
  c.select();
  click(c, titleBar(c));
  eq(inputOf(c) == null, true, 'çubuğun kendisi tek tıkla kutu açmış');
});

t('Art arda FARKLI hedeflere tıklamak çift tık sayılmaz', () => {
  const c = oneConn();
  c.select();
  byClass(c.svg, 'pin-row-hit')[0].dispatch('mousedown', { button: 0 });
  byClass(c.svg, 'pin-row-hit')[1].dispatch('mousedown', { button: 0 });
  eq(inputOf(c) == null, true, 'farklı pinlere tık çift tık sayılmış');
});

t('Enter Ref Des değişikliğini onaylar ve kutuyu kapatır', () => {
  const c = oneConn();
  c.select();
  dblTap(() => titleBar(c));
  const inp = inputOf(c);
  inp.value = 'J42';
  inp.dispatch('keydown', { key: 'Enter' });
  eq(c.conn.refDes, 'J42', 'Ref Des yazılmadı');
  eq(inputOf(c), null, 'kutu kapanmadı');
  ok(c.changes.indexOf('ref-des') >= 0, 'değişiklik bildirilmedi');
});

t('Esc iptal eder, eski değer kalır', () => {
  const c = oneConn();
  c.select();
  dblTap(() => titleBar(c));
  const inp = inputOf(c);
  inp.value = 'BOZUK';
  inp.dispatch('keydown', { key: 'Escape' });
  eq(c.conn.refDes, 'J1', 'Esc"e rağmen yazılmış');
  eq(inputOf(c), null, 'Esc kutuyu kapatmadı');
});

t('Çakışan Ref Des kabul edilmez, eski değer korunur', () => {
  const c = oneConn();
  c.sb.HSchema.addConnector(c.getState(), { refDes: 'J7', pinCount: 2, x: 600, y: 100 });
  c.select();
  dblTap(() => titleBar(c));
  const inp = inputOf(c);
  inp.value = 'J7';
  inp.dispatch('keydown', { key: 'Enter' });
  eq(c.conn.refDes, 'J1', 'çakışan referans kabul edilmiş');
});

t('Pin satırına çift tık sinyal alanını açar, Enter yazar', () => {
  const c = oneConn();
  c.select();
  const rows = byClass(c.svg, 'pin-row-hit');
  ok(rows.length >= 4, 'pin satır bandı çizilmemiş');
  dblTap(() => byClass(c.svg, 'pin-row-hit')[0]);
  const inp = inputOf(c);
  ok(inp, 'sinyal kutusu açılmadı');
  inp.value = '28V_PWR';
  inp.dispatch('keydown', { key: 'Enter' });
  eq(c.sb.HSchema.signalPins(c.conn)[0].signal, '28V_PWR', 'sinyal yazılmadı');
});

t('Tab bir sonraki pine geçer (ardışık isimlendirme)', () => {
  const c = oneConn();
  c.conn.pins[1].signal = 'İKİNCİ';
  c.select();
  dblTap(() => byClass(c.svg, 'pin-row-hit')[0]);
  const inp = inputOf(c);
  inp.value = 'BİRİNCİ';
  inp.dispatch('keydown', { key: 'Tab' });
  eq(c.conn.pins[0].signal, 'BİRİNCİ', 'Tab öncesi değer kaydedilmedi');
  const next = inputOf(c);
  ok(next, 'Tab sonrası kutu kapanmış');
  eq(next.value, 'İKİNCİ', 'Tab sonraki pine geçmedi');
});

t('Shift+Tab bir önceki alana döner, son pinden sonra kutu kapanır', () => {
  const c = oneConn({ pinCount: 2, name: 'Ana Güç' });
  c.select();
  dblTap(() => byClass(c.svg, 'pin-row-hit')[1]);
  inputOf(c).dispatch('keydown', { key: 'Tab', shiftKey: true });
  const back = inputOf(c);
  ok(back, 'Shift+Tab sonrası kutu kapanmış');
  /* İlk pinden Shift+Tab Ad/İşlev alanına, oradan Ref Des'e döner
   * (sıra: Ref Des → Ad → pinler). */
  back.dispatch('keydown', { key: 'Tab', shiftKey: true });
  eq(inputOf(c).value, 'Ana Güç', 'Shift+Tab Ad alanına dönmedi');
  inputOf(c).dispatch('keydown', { key: 'Tab', shiftKey: true });
  eq(inputOf(c).value, c.conn.refDes, 'Shift+Tab Ref Des"e dönmedi');

  /* SON pin: shell (gövde) pini de listede olduğu için sondan alınır. */
  const d = oneConn({ pinCount: 2 });
  d.select();
  const dRows = byClass(d.svg, 'pin-row-hit');
  dblTap(() => { const r = byClass(d.svg, 'pin-row-hit'); return r[r.length - 1]; });
  inputOf(d).dispatch('keydown', { key: 'Tab' });
  eq(inputOf(d) == null, true, 'son pinden sonra kutu kapanmadı');
});

t('Pin numarası yazısına çift tık numarayı düzenletir; boş değer yutulur', () => {
  const c = oneConn();
  c.sb.HDiagram.setViewOption('showPinNumbers', true);
  c.select();
  const labels = byClass(c.svg, 'pin-label');
  ok(labels.length >= 4, 'pin numarası yazısı çizilmemiş');
  dblTap(() => byClass(c.svg, 'pin-label')[0]);
  const inp = inputOf(c);
  ok(inp, 'numara kutusu açılmadı');
  inp.value = '   ';
  inp.dispatch('keydown', { key: 'Enter' });
  eq(c.conn.pins[0].num, '1', 'boş numara kabul edilmiş');
});

/* ---- 5b) TEK TIKLA düzenleme (seçili konektörde) ----
 *
 * Kalıp: ilk tık SEÇER, seçili öğenin metnine yapılan ikinci tık DÜZENLER.
 * Aşağıdaki testler hem yeteneği hem de bozulmaması gereken dört davranışı
 * (seçme, sürükleme, kablolama, kement) bekçiler. */

console.log('\n--- Tek tıkla düzenleme ---');

t('SEÇİLİ OLMAYAN konektörde isabet alanları hiç çizilmez', () => {
  const c = oneConn({ name: 'Ana Güç' });
  c.draw();
  eq(refHit(c), null, 'seçimsiz konektörde Ref Des isabet alanı çizilmiş');
  eq(nameHit(c), null, 'seçimsiz konektörde Ad isabet alanı çizilmiş');
});

t('Seçili OLMAYAN konektöre tam tık düzenleme AÇMAZ, yalnızca seçer', () => {
  const c = oneConn();
  c.draw();
  eq(c.sb.HDiagram.getSelection(), null, 'başlangıçta seçim varmış');
  click(c, titleBar(c));
  eq(inputOf(c) == null, true, 'seçili olmayan konektörde tık kutu açmış');
  const sel = c.sb.HDiagram.getSelection();
  ok(sel && sel.id === c.conn.id, 'tık konektörü seçmedi');
  /* İKİNCİ tık — artık seçili — Ref Des alanını açmalı. */
  click(c, refHit(c));
  ok(inputOf(c), 'seçiliyken ikinci tık düzenleme açmadı');
});

t('Seçili konektörün Ref Des"ine TEK tık düzenleme açar', () => {
  const c = oneConn();
  c.select();
  click(c, refHit(c));
  const inp = inputOf(c);
  ok(inp, 'Ref Des kutusu açılmadı');
  eq(inp.value, 'J1', 'mevcut Ref Des yüklenmedi');
  inp.value = 'J9';
  inp.dispatch('keydown', { key: 'Enter' });
  eq(c.conn.refDes, 'J9', 'Enter yazmadı');
});

t('Seçili konektörün Ad/İşlev alanına TEK tık düzenleme açar, Enter yazar', () => {
  const c = oneConn({ name: 'Eski Ad' });
  c.select();
  const nh = nameHit(c);
  ok(nh, 'Ad isabet alanı çizilmemiş');
  click(c, nh);
  const inp = inputOf(c);
  ok(inp, 'Ad kutusu açılmadı');
  eq(inp.value, 'Eski Ad', 'mevcut ad yüklenmedi');
  inp.value = 'Ana Güç Girişi';
  inp.dispatch('keydown', { key: 'Enter' });
  eq(c.conn.name, 'Ana Güç Girişi', 'ad yazılmadı');
  eq(inputOf(c), null, 'kutu kapanmadı');
  ok(c.changes.indexOf('edit:ad') >= 0, 'ad değişikliği bildirilmedi');
});

t('Ad alanında Esc ESKİ DEĞERİ geri getirir', () => {
  const c = oneConn({ name: 'Doğru Ad' });
  c.select();
  click(c, nameHit(c));
  const inp = inputOf(c);
  inp.value = 'BOZUK';
  inp.dispatch('keydown', { key: 'Escape' });
  eq(c.conn.name, 'Doğru Ad', 'Esc"e rağmen yazılmış');
  eq(inputOf(c), null, 'Esc kutuyu kapatmadı');
});

t('Adı boş konektörde de seçiliyken tıklanacak bir alan var (yer tutucu)', () => {
  const c = oneConn();
  eq(c.conn.name, '', 'başlangıçta ad boş değil');
  c.select();
  ok(nameHit(c), 'adı boşken Ad isabet alanı yok');
  ok(byClass(c.svg, 'conn-name-text').some((n) => hasClass(n, 'empty')),
    'boş ad için sönük yer tutucu yazılmamış');
  click(c, nameHit(c));
  const inp = inputOf(c);
  ok(inp, 'boş adda kutu açılmadı');
  eq(inp.value, '', 'boş adda yer tutucu metni kutuya sızmış');
});

t('Seçili pinin SİNYAL metnine TEK tık düzenleme açar', () => {
  const c = oneConn();
  c.select();
  click(c, rowHit(c, 0));
  const inp = inputOf(c);
  ok(inp, 'sinyal kutusu açılmadı');
  inp.value = '28V';
  inp.dispatch('keydown', { key: 'Enter' });
  eq(c.sb.HSchema.signalPins(c.conn)[0].signal, '28V', 'sinyal yazılmadı');
});

t('Seçili pinin NUMARA yazısına TEK tık düzenleme açar', () => {
  const c = oneConn();
  c.sb.HDiagram.setViewOption('showPinNumbers', true);
  c.select();
  click(c, byClass(c.svg, 'pin-label')[0]);
  const inp = inputOf(c);
  ok(inp, 'numara kutusu açılmadı');
  inp.value = '7';
  inp.dispatch('keydown', { key: 'Enter' });
  eq(c.conn.pins[0].num, '7', 'numara yazılmadı');
});

t('SÜRÜKLEME düzenleme AÇMAZ (bas → hareket ettir → bırak)', () => {
  const c = oneConn({ name: 'Ad' });
  c.select();
  const x0 = c.conn.x;
  dragOn(c, refHit(c), 90, 40);
  eq(inputOf(c), null, 'Ref Des"ten sürükleme düzenleme açmış');
  ok(c.conn.x !== x0, 'Ref Des isabet alanından sürükleme taşımıyor');

  const d = oneConn({ name: 'Ad' });
  d.select();
  const dy0 = d.conn.y;
  dragOn(d, nameHit(d), 0, 70);
  eq(inputOf(d), null, 'Ad alanından sürükleme düzenleme açmış');
  ok(d.conn.y !== dy0, 'Ad isabet alanından sürükleme taşımıyor');

  /* Pin satırı sürüklemez (seçim yüzeyi) ama hareket eden fare yine de
   * düzenleme açmamalı — eşik iki yerde de aynı çalışır. */
  const e = oneConn();
  e.select();
  dragOn(e, rowHit(e, 0), 60, 0);
  eq(inputOf(e), null, 'pin satırında sürükleme düzenleme açmış');
});

t('Eşik ALTINDA kalan titreşim hâlâ tık sayılır (düzenleme açılır)', () => {
  const c = oneConn();
  c.select();
  const rh = refHit(c);
  rh.dispatch('mousedown', { button: 0, clientX: 200, clientY: 200 });
  c.doc.dispatch('mousemove', { clientX: 202, clientY: 201 });   /* < 5 px */
  c.doc.dispatch('mouseup', { clientX: 202, clientY: 201 });
  ok(inputOf(c), 'birkaç pikselik titreşim tıklamayı iptal etmiş');
});

t('Pin NOKTASINA tık hâlâ kablo çizimini başlatır (metin alanı yutmuyor)', () => {
  const c = oneConn();
  const s = c.getState();
  const j2 = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  c.select();                                   /* SEÇİLİ — en riskli durum */
  const dots = byClass(c.svg, 'pin-dot');
  click(c, dots[0]);
  ok(byClass(c.svg, 'pin-dot').some((d) => hasClass(d, 'pending')),
    'seçili konektörde nokta tıklaması kablo çizimini başlatmadı');
  eq(inputOf(c), null, 'nokta tıklaması sinyal kutusunu açmış');
  const target = byClass(c.svg, 'pin-dot').find((d) => (d.getAttribute('data-end') || '').indexOf(j2.id) >= 0);
  click(c, target);
  eq(c.getState().wires.length, 1, 'kablo kurulmadı');
});

t('Pin noktası, satır bandının ÜSTÜNDE çizilir (isabet sırası korunur)', () => {
  /* Geometri zaten örtüşmüyor; bu test ikinci katmanı — çizim sırasını —
   * bekçiler. Bant noktadan önce eklenmiş olmalı ki nokta üstte kalsın. */
  const c = oneConn();
  c.select();
  const grp = byClass(c.svg, 'conn-group')[0];
  const flat = [];
  walk(grp, (n) => flat.push(n));
  const iBand = flat.findIndex((n) => hasClass(n, 'pin-row-hit'));
  const iDot = flat.findIndex((n) => hasClass(n, 'pin-dot'));
  ok(iBand >= 0 && iDot >= 0, 'bant ya da nokta çizilmemiş');
  ok(iBand < iDot, 'satır bandı pin noktasının ÜSTÜNE çizilmiş (kabloyu yutar)');
});

t('Çoklu seçimde tek tık düzenleme açmaz (yalnızca seçimi daraltır)', () => {
  const c = oneConn();
  const s = c.getState();
  const j2 = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  c.sb.HDiagram.setSelections([
    { type: 'connector', id: c.conn.id }, { type: 'connector', id: j2.id }]);
  eq(c.sb.HDiagram.getSelections().length, 2, 'çoklu seçim kurulamadı');
  click(c, refHit(c));
  eq(inputOf(c), null, 'çoklu seçimde tık düzenleme açmış');
  eq(c.sb.HDiagram.getSelections().length, 1, 'tık seçimi daraltmadı');
});

t('Tab sırası: Ref Des → Ad → pinler', () => {
  const c = oneConn({ name: 'Güç' });
  c.conn.pins[0].signal = 'PIN1';
  c.select();
  click(c, refHit(c));
  eq(inputOf(c).value, 'J1', 'Ref Des açılmadı');
  inputOf(c).dispatch('keydown', { key: 'Tab' });
  eq(inputOf(c).value, 'Güç', 'Ref Des"ten Tab Ad alanına geçmedi');
  inputOf(c).dispatch('keydown', { key: 'Tab' });
  eq(inputOf(c).value, 'PIN1', 'Ad"dan Tab ilk pine geçmedi');
});

t('Tek tıkla açılan kutu da kanvas kısayollarını susturuyor', () => {
  const c = oneConn();
  const s = c.getState();
  c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  c.select();
  click(c, refHit(c));
  const inp = inputOf(c);
  ok(inp, 'kutu açılmadı');
  c.doc.dispatch('keydown', { key: 'a', ctrlKey: true, target: inp });
  eq(c.sb.HDiagram.getSelections().length, 1, 'Ctrl+A metin kutusundan sızmış');
  /* Karşı deney: aynı olay KANVASTAN gelirse çalışmalı. */
  c.doc.dispatch('keydown', { key: 'a', ctrlKey: true, target: c.svg });
  ok(c.sb.HDiagram.getSelections().length > 1, 'Ctrl+A kanvasta da çalışmıyor');
});

t('Başka öğe seçilince kurulmuş tek tık beklentisi de düşer', () => {
  const c = oneConn();
  const s = c.getState();
  const j2 = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  c.select();
  /* mousedown kurulumu yapar; mouseup gelmeden seçim değişirse... */
  refHit(c).dispatch('mousedown', { button: 0, clientX: 200, clientY: 200 });
  c.sb.HDiagram.setSelection({ type: 'connector', id: j2.id });
  c.doc.dispatch('mouseup', { clientX: 200, clientY: 200 });
  /* ...açılan kutu J1'in Ref Des'i olurdu ama J1 artık seçili değil; kutu
   * setSelections tarafından zaten düşürülür, yani ekranda kalmamalı. */
  eq(inputOf(c), null, 'seçim değişmesine rağmen kutu asılı kalmış');
});

t('Başka bir öğe seçilince açık kutu kapanır', () => {
  const c = oneConn();
  const s = c.getState();
  const j2 = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  c.select();
  dblTap(() => titleBar(c));
  ok(inputOf(c), 'kutu açılmadı');
  c.sb.HDiagram.setSelection({ type: 'connector', id: j2.id });
  eq(inputOf(c), null, 'seçim değişince kutu kapanmadı');
});

/* ================= 5c) Uyarı rozeti =================
 *
 * Bildirilen kusur: "Uyarıları Göster açık, rozet görünüyor ama tıklayınca
 * hiçbir şey olmuyor." Kök sebep rozetin `pointerEvents = 'none'` ile
 * çizilmesiydi — tıklama altındaki konektöre düşüyordu. Aşağıdaki ilk test
 * doğrudan o kök sebebi bekçiler.
 */

console.log('\n--- Uyarı rozeti ---');

/* Uyarıları açık, bulgusu OLAN tek konektörlü kanvas. */
function warnConn() {
  const c = oneConn();
  c.sb.HDiagram.setViewOption('showWarnings', true);
  c.select();
  return c;
}

function badgeOf(c) { return byClass(c.svg, 'warn-badge')[0] || null; }
function popOf(c) {
  return c.doc.body.children.filter((n) => hasClass(n, 'warn-pop')).pop() || null;
}

t('Rozet çiziliyor ve fare olaylarını ARTIK yok saymıyor', () => {
  const c = warnConn();
  const b = badgeOf(c);
  ok(b, 'uyarı rozeti çizilmemiş');
  ok(b.style.pointerEvents !== 'none',
    'rozet hâlâ pointerEvents:none — tıklama altındaki konektöre düşüyor (kök sebep geri geldi)');
  ok((b.listeners.mousedown || []).length > 0, 'rozette mousedown dinleyicisi yok');
  ok(hasClass(b, 'clickable'), 'tıklanabilir sınıfı yazılmamış (imleç ipucu)');
});

t('<title> ipucu KALDIRILMADI (klavye / erişilebilirlik)', () => {
  const c = warnConn();
  const ttl = byTag(badgeOf(c), 'title')[0];
  ok(ttl && ttl.textContent, 'rozetin <title> ipucu kaybolmuş');
});

t('Rozete tıklayınca bulgular gösteriliyor (mesaj + ipucu + kural)', () => {
  const c = warnConn();
  click(c, badgeOf(c));
  const pop = popOf(c);
  ok(pop, 'balon açılmadı');
  const rows = byClass(pop, 'warn-pop-row');
  ok(rows.length > 0, 'balonda hiç bulgu satırı yok');
  ok(byClass(pop, 'warn-pop-msg').some((n) => n.textContent), 'bulgu metni yazılmamış');
  ok(byClass(pop, 'warn-pop-hint').some((n) => n.textContent),
    'ipucu (ne yapmalı) yazılmamış — kullanıcının aradığı asıl bilgi bu');
  ok(byClass(pop, 'warn-pop-rule').some((n) => n.textContent), 'kural kimliği yazılmamış');
  ok(textOf(pop).indexOf('J1') >= 0, 'balon hangi varlığa ait olduğunu söylemiyor');
  c.sb.HDiagram.closeWarnPopup();
});

t('Bulgusu OLMAYAN varlıkta rozet hiç çizilmez', () => {
  const c = oneConn();
  c.sb.HDiagram.setViewOption('showWarnings', true);
  /* Bulguları boşaltılmış bir denetim: rozet için veri kalmaz. */
  c.sb.HDrc.check = () => ({ findings: [], summary: { error: 0, warning: 0, info: 0, total: 0 } });
  c.sb.HDiagram.invalidateWarnings();
  c.select();
  eq(badgeOf(c), null, 'bulgusuz varlıkta rozet çizilmiş');
});

t('Rozete tıklamak konektörü SÜRÜKLEMEYİ engellemiyor (balon da açılmıyor)', () => {
  const c = warnConn();
  const x0 = c.conn.x;
  dragOn(c, badgeOf(c), 80, 50);
  ok(c.conn.x !== x0, 'rozetten sürükleme konektörü taşımıyor');
  eq(popOf(c), null, 'sürüklerken balon açılmış');
  ok(c.changes.indexOf('tasi') >= 0, 'taşıma bildirilmedi');
});

t('Rozete tıklamak varlığı SEÇİYOR', () => {
  const c = warnConn();
  c.sb.HDiagram.setSelections([]);
  c.sb.HDiagram.setViewOption('showWarnings', true);
  click(c, badgeOf(c));
  const sel = c.sb.HDiagram.getSelection();
  ok(sel && sel.id === c.conn.id, 'rozet tıklaması varlığı seçmiyor');
  c.sb.HDiagram.closeWarnPopup();
});

t('Balon Esc ile kapanıyor (ve Esc seçimi temizlemiyor)', () => {
  const c = warnConn();
  click(c, badgeOf(c));
  ok(popOf(c), 'balon açılmadı');
  const e = c.doc.dispatch('keydown', { key: 'Escape', target: c.svg });
  eq(popOf(c), null, 'Esc balonu kapatmadı');
  ok(e.propagationStopped, 'Esc yayılmayı durdurmuyor — seçim de temizlenirdi');
  eq(c.sb.HDiagram.getSelections().length, 1, 'Esc balonla birlikte seçimi de temizlemiş');
});

t('Balon dışarı tıklayınca kapanıyor, İÇİNE tıklayınca kapanmıyor', () => {
  const c = warnConn();
  click(c, badgeOf(c));
  const pop = popOf(c);
  ok(pop, 'balon açılmadı');
  /* İçeri: kapanmamalı (metin seçilebilmeli). */
  c.doc.dispatch('mousedown', { target: byClass(pop, 'warn-pop-msg')[0] });
  ok(popOf(c), 'balonun içine tıklamak onu kapatmış');
  /* Dışarı: kapanmalı. */
  c.doc.dispatch('mousedown', { target: c.svg });
  eq(popOf(c), null, 'dışarı tıklayınca balon kapanmadı');
});

t('Balonda "Kural Denetimi"nde aç" bağlantısı var ve sekmeye geçiyor', () => {
  const c = warnConn();
  const tabs = [];
  c.sb.HApp = { switchTab: (t2) => tabs.push(t2) };
  click(c, badgeOf(c));
  const link = byClass(popOf(c), 'warn-pop-link')[0];
  ok(link, 'Kural Denetimi bağlantısı yok');
  link.dispatch('click', {});
  eq(tabs.join(','), 'drc', 'bağlantı Kural Denetimi sekmesine geçmiyor');
  eq(popOf(c), null, 'sekmeye geçerken balon kapanmadı');
});

t('drcSignature önbelleği BOZULMADI: aynı durumda HDrc.check iki kez koşmaz', () => {
  const c = oneConn();
  c.sb.HDiagram.setViewOption('showWarnings', true);
  const real = c.sb.HDrc.check;
  let calls = 0;
  c.sb.HDrc.check = (s, o) => { calls++; return real(s, o); };
  c.sb.HDiagram.invalidateWarnings();

  c.select();                       /* 1. denetim (önbellek boştu) */
  eq(calls, 1, 'ilk çizimde denetim çalışmadı');
  c.draw(); c.draw(); c.draw();     /* imza aynı → yeniden koşmamalı */
  eq(calls, 1, 'aynı durumda denetim tekrar koştu (sürüklemede kare düşerdi)');

  /* Balon açmak da ÖNBELLEKTEN okumalı, yeni bir denetim başlatmamalı. */
  click(c, badgeOf(c));
  ok(popOf(c), 'balon açılmadı');
  eq(calls, 1, 'balon açmak fazladan denetim koşusu başlatmış');
  c.sb.HDiagram.closeWarnPopup();

  /* Sürükleme boyunca (her mousemove renderSvg çağırır) da koşmamalı. */
  const bar = titleBar(c);
  bar.dispatch('mousedown', { button: 0, clientX: 200, clientY: 200 });
  for (let i = 1; i <= 6; i++) c.doc.dispatch('mousemove', { clientX: 200 + i * 9, clientY: 200 });
  c.doc.dispatch('mouseup', {});
  eq(calls, 1, 'sürükleme sırasında denetim yeniden koştu');

  /* Proje GERÇEKTEN değişince yeniden koşmalı — önbellek asılı kalmamalı. */
  c.sb.HSchema.addConnector(c.getState(), { refDes: 'J9', pinCount: 2, x: 700, y: 100 });
  c.draw();
  ok(calls > 1, 'proje değişmesine rağmen denetim tazelenmedi');
});

t('Proje değişince açık balon kapanır (bayat bulgu göstermez)', () => {
  const c = warnConn();
  click(c, badgeOf(c));
  ok(popOf(c), 'balon açılmadı');
  c.sb.HSchema.addConnector(c.getState(), { refDes: 'J9', pinCount: 2, x: 700, y: 100 });
  c.draw();
  eq(popOf(c), null, 'proje değişmesine rağmen bayat balon ekranda kalmış');
});

t('Uyarılar KAPALIYKEN rozet de balon da yok', () => {
  const c = oneConn();
  c.sb.HDiagram.setViewOption('showWarnings', false);
  c.select();
  eq(badgeOf(c), null, 'uyarılar kapalıyken rozet çizilmiş');
});

/* ================= 6) Klavye yalıtımı ================= */

console.log('\n--- Klavye yalıtımı ---');

/* Yerinde düzenleme açıkken kanvasın belge düzeyindeki kısayolları
 * ÇALIŞMAMALI. Denetim isTypingTarget üzerinden yapılır (ui/diagram.js). */
function openRefEditor(c) {
  c.select();
  dblTap(() => titleBar(c));
  const inp = inputOf(c);
  ok(inp, 'giriş alanı açılmadı');
  return inp;
}

t('Giriş alanı odaktayken Ctrl+A tümünü seçmez', () => {
  const c = oneConn();
  const s = c.getState();
  c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  const inp = openRefEditor(c);
  c.doc.dispatch('keydown', { key: 'a', ctrlKey: true, target: inp });
  eq(c.sb.HDiagram.getSelections().length, 1, 'metin kutusundayken Ctrl+A kanvasa sızmış');
  /* Karşı deney: aynı olay KANVASTAN gelirse çalışmalı. */
  c.doc.dispatch('keydown', { key: 'a', ctrlKey: true, target: c.svg });
  ok(c.sb.HDiagram.getSelections().length > 1, 'Ctrl+A kanvasta da çalışmıyor');
});

t('Giriş alanı odaktayken Esc seçimi temizlemez', () => {
  const c = oneConn();
  const inp = openRefEditor(c);
  c.doc.dispatch('keydown', { key: 'Escape', target: inp });
  eq(c.sb.HDiagram.getSelections().length, 1, 'metin kutusundayken Esc seçimi temizlemiş');
});

t('Giriş alanı odaktayken tek harfli görünüm kısayolu tetiklenmez', () => {
  const c = oneConn();
  const letter = c.sb.HDiagram.VIEW_OPTIONS.find((o) => o.key);
  ok(letter, 'tek harfli kısayolu olan anahtar yok');
  const before = c.sb.HDiagram.getViewOption(letter.id);
  const inp = openRefEditor(c);
  c.doc.dispatch('keydown', { key: letter.key, target: inp });
  eq(c.sb.HDiagram.getViewOption(letter.id), before, 'harf kısayolu metin kutusundan tetiklenmiş');
  /* Karşı deney: kanvastan gelirse anahtar dönmeli. */
  c.doc.dispatch('keydown', { key: letter.key, target: c.svg });
  eq(c.sb.HDiagram.getViewOption(letter.id), !before, 'harf kısayolu kanvasta da çalışmıyor');
});

t('Giriş alanının kendi tuşları kanvasa yayılmaz (stopPropagation)', () => {
  const c = oneConn();
  const inp = openRefEditor(c);
  const e = inp.dispatch('keydown', { key: 'Enter' });
  ok(e.propagationStopped, 'tuş olayı yayılmayı durdurmuyor');
});

/* ================= 7) Cinsiyet ================= */

console.log('\n--- Cinsiyet ---');

t('Seçim çerçevesi cinsiyete göre farklı sınıf alır', () => {
  const c = oneConn({ gender: 'pin' });
  c.select();
  const box = firstByClass(c.svg, 'conn-box');
  ok(hasClass(box, 'selected'), 'seçim sınıfı yok');
  ok(hasClass(box, 'sel-pin'), 'pin çerçeve sınıfı yok');
  ok(!hasClass(box, 'sel-socket'), 'iki cinsiyet sınıfı birden var');

  const d = oneConn({ gender: 'socket' });
  d.select();
  ok(hasClass(firstByClass(d.svg, 'conn-box'), 'sel-socket'), 'soket çerçeve sınıfı yok');

  const h = oneConn({ gender: 'herm' });
  h.select();
  ok(hasClass(firstByClass(h.svg, 'conn-box'), 'sel-herm'), 'hermafrodit çerçeve sınıfı yok');
});

t('Seçili değilken cinsiyet sınıfı yazılmaz', () => {
  const c = oneConn({ gender: 'socket' });
  c.draw();
  const box = firstByClass(c.svg, 'conn-box');
  ok(!hasClass(box, 'sel-socket'), 'seçimsiz kutuya cinsiyet sınıfı yazılmış');
});

t('Rozet renk DIŞINDA da ayrışır (şekil işareti)', () => {
  const pin = oneConn({ gender: 'pin' });
  pin.select();
  ok(firstByClass(pin.svg, 'gender-mark'), 'pin işareti yok');
  eq(byClass(pin.svg, 'gender-half').length, 0, 'pinde yarım daire çizilmiş');

  const herm = oneConn({ gender: 'herm' });
  herm.select();
  eq(byClass(herm.svg, 'gender-half').length, 1, 'hermafrodit yarım daire işareti yok');
});

t('Rozete tek tık cinsiyeti sıradakine çevirir (kontak tipi de döner)', () => {
  const c = oneConn({ gender: 'pin' });
  c.select();
  firstByClass(c.svg, 'gender-badge').dispatch('click', {});
  eq(c.conn.gender, 'socket', 'cinsiyet dönmedi');
  ok(c.sb.HSchema.signalPins(c.conn).every((p) => p.contactType === 'socket'), 'kontak tipi güncellenmedi');
  firstByClass(c.svg, 'gender-badge').dispatch('click', {});
  eq(c.conn.gender, 'herm', 'ikinci tıkta hermafrodite geçmedi');
  firstByClass(c.svg, 'gender-badge').dispatch('click', {});
  eq(c.conn.gender, 'pin', 'döngü başa dönmedi');
  ok(c.changes.filter((x) => x === 'cinsiyet').length === 3, 'değişiklikler bildirilmedi');
});

/* ================= 7b) Sağ tık menüsü simgeleri ================= */

console.log('\n--- Menü simgeleri ---');

/* Menüyü açar ve kök sayfanın kök elemanını döndürür. */
function openMenu(c, hit) {
  c.sb.HDiagram.openContextMenu(20, 20, hit === undefined ? { type: 'connector', id: c.conn.id } : hit);
  return c.doc.body.children[c.doc.body.children.length - 1];
}
function cmdRows(menu) {
  return findAll(menu, (n) => n.tagName === 'button' && hasClass(n, 'ctx-row'));
}
function iconNamesIn(menu) {
  return byClass(menu, 'ctx-icon')
    .map((n) => n.getAttribute('data-icon'))
    .filter(Boolean);
}

t('Kullanılan HER simge adı HIcons"ta GERÇEKTEN var (yazım hatası bekçisi)', () => {
  const c = oneConn();
  const map = c.sb.HDiagram.CTX_ICON;
  ok(map && Object.keys(map).length, 'CTX_ICON eşleme tablosu dışarı açılmamış');
  Object.keys(map).forEach((k) => {
    ok(c.sb.HIcons.has(map[k]),
      'CTX_ICON.' + k + ' = "' + map[k] + '" — HIcons"ta böyle bir simge YOK (boş kutu çizilir)');
  });
});

t('Menüde çizilen simge adları da sette var (tabloyu atlayan satır yok)', () => {
  const c = oneConn();
  c.select();
  const seen = [];
  [{ type: 'connector', id: c.conn.id }, null].forEach((hit) => {
    const menu = openMenu(c, hit);
    iconNamesIn(menu).forEach((n) => { if (seen.indexOf(n) < 0) seen.push(n); });
    c.sb.HDiagram.closeContextMenu();
  });
  ok(seen.length >= 5, 'menüde neredeyse hiç simge yok: ' + seen.join(', '));
  seen.forEach((n) => ok(c.sb.HIcons.has(n), 'menüde bilinmeyen simge adı: "' + n + '"'));
});

t('Beklenen komutlar simgelerini alıyor (konektör ve boşluk menüsü)', () => {
  const c = oneConn();
  c.select();
  const I = c.sb.HDiagram.CTX_ICON;

  /* Satırın etiketinden simgesine bakabilmek için eşleştirici. */
  const iconFor = (menu, label) => {
    const row = cmdRows(menu).find((b) => textOf(b).indexOf(label) >= 0);
    if (!row) return '(satır yok)';
    const ic = byClass(row, 'ctx-icon')[0];
    return (ic && ic.getAttribute('data-icon')) || '(simgesiz)';
  };

  const m1 = openMenu(c);
  eq(iconFor(m1, 'Ekrana Sığdır'), I.fit, 'Ekrana Sığdır simgesi yanlış');
  eq(iconFor(m1, 'Kütüphaneden Uygula'), I.library, 'Kütüphaneden Uygula simgesi yanlış');
  eq(iconFor(m1, 'Sil'), I.del, 'Sil simgesi yanlış');
  c.sb.HDiagram.closeContextMenu();

  const m2 = openMenu(c, null);
  eq(iconFor(m2, 'Konektör Ekle'), I.addConnector, 'Konektör Ekle simgesi yanlış');
  eq(iconFor(m2, 'Terminal Ekle'), I.addTerminal, 'Terminal Ekle simgesi yanlış');
  eq(iconFor(m2, 'Demet Noktası Ekle'), I.addNode, 'Demet Noktası simgesi yanlış');
  eq(iconFor(m2, 'Eleman Ekle'), I.addComponent, 'Eleman Ekle simgesi yanlış');
  eq(iconFor(m2, 'Hazır Kablaj Ekle'), I.readyAssembly, 'Hazır Kablaj simgesi yanlış');
  c.sb.HDiagram.closeContextMenu();
});

t('Simgesiz komut satırları da HİZAYI koruyor (boş simge sütunu var)', () => {
  const c = oneConn();
  c.select();
  const menu = openMenu(c);
  const rows = cmdRows(menu);
  ok(rows.length > 3, 'komut satırı bulunamadı');
  /* Her komut satırında tam bir simge sütunu VE bir metin sütunu olmalı —
   * simgesi olsun olmasın. Eksik sütun = kayık satır. */
  rows.forEach((b) => {
    eq(byClass(b, 'ctx-icon').length, 1, '"' + textOf(b) + '" satırında simge sütunu yok/çift');
    eq(byClass(b, 'ctx-text').length, 1, '"' + textOf(b) + '" satırında metin sütunu yok/çift');
  });
  /* Ve gerçekten simgesiz satır da var (bilerek boş bırakılanlar). */
  const bare = rows.filter((b) => !byClass(b, 'ctx-icon')[0].getAttribute('data-icon'));
  ok(bare.length > 0, 'bilerek simgesiz bırakılan satır kalmamış (yanlış simge takılmış olabilir)');
  c.sb.HDiagram.closeContextMenu();
});

t('Tehlikeli satır ctx-danger sınıfını KORUYOR (simge de o rengi izler)', () => {
  const c = oneConn();
  c.select();
  const menu = openMenu(c);
  const del = findAll(menu, (n) => n.tagName === 'button' && hasClass(n, 'ctx-danger'))[0];
  ok(del, 'ctx-danger satırı kaybolmuş');
  ok(textOf(del).indexOf('Sil') >= 0, 'ctx-danger satırı Sil değil');
  ok(hasClass(del, 'ctx-row'), 'Sil satırı simge sütunu almamış');
  eq(byClass(del, 'ctx-icon')[0].getAttribute('data-icon'), c.sb.HDiagram.CTX_ICON.del,
    'Sil satırında çöp kutusu simgesi yok');
  c.sb.HDiagram.closeContextMenu();
});

t('Gezinme satırları (‹ Geri, katalog, tip listesi) simge ALMIYOR', () => {
  const c = oneConn();
  c.select();
  const menu = openMenu(c, null);
  /* Tip listesi alt sayfasına geç. */
  findAll(menu, (n) => n.tagName === 'button' && textOf(n).indexOf('Terminal Ekle') >= 0)[0]
    .dispatch('click', {});
  const back = findAll(menu, (n) => n.tagName === 'button' && textOf(n).indexOf('‹ Geri') >= 0)[0];
  ok(back, 'alt sayfaya geçilmedi (‹ Geri yok)');
  ok(!hasClass(back, 'ctx-row'), '‹ Geri satırına simge sütunu eklenmiş');
  const typeRows = findAll(menu, (n) => n.tagName === 'button' && !hasClass(n, 'ctx-row'));
  ok(typeRows.length > 2, 'tip listesi satırları bulunamadı');
  eq(byClass(menu, 'ctx-icon').length, 0, 'alt sayfada simge sütunu çizilmiş');
  c.sb.HDiagram.closeContextMenu();
});

t('Uzun etiket kırpılmıyor: metin sütunu tam etiketi taşıyor', () => {
  const c = oneConn();
  c.select();
  const menu = openMenu(c);
  const long = cmdRows(menu).find((b) => textOf(b).indexOf('Hazır Kablaj Ekle') >= 0);
  ok(long, 'uzun etiketli satır yok');
  const lab = byClass(long, 'ctx-label')[0];
  ok(lab && lab.textContent.indexOf('Hazır Kablaj Ekle') === 0,
    'etiket metni kırpılmış / bölünmüş: "' + (lab && lab.textContent) + '"');
  c.sb.HDiagram.closeContextMenu();
});

t('Menü davranışları KIRILMADI: tıklama, alt sayfa geçişi, keepOpen', () => {
  const c = oneConn();
  c.select();

  /* 1) Normal komut tıklaması menüyü KAPATIR ve çalışır. */
  let menu = openMenu(c);
  const before = c.getState().connectors.length;
  findAll(menu, (n) => n.tagName === 'button' && textOf(n).indexOf('Çoğalt') >= 0)[0]
    .dispatch('click', {});
  eq(c.getState().connectors.length, before + 1, 'Çoğalt komutu çalışmadı');
  eq(c.doc.body.children.indexOf(menu), -1, 'komut tıklaması menüyü kapatmadı');

  /* 2) keepOpen satırı menüyü AÇIK bırakıp sayfa değiştirir. */
  menu = openMenu(c, null);
  const rootCount = findAll(menu, (n) => n.tagName === 'button').length;
  findAll(menu, (n) => n.tagName === 'button' && textOf(n).indexOf('Eleman Ekle') >= 0)[0]
    .dispatch('click', {});
  ok(c.doc.body.children.indexOf(menu) >= 0, 'keepOpen satırı menüyü kapatmış');
  ok(textOf(menu).indexOf('Hat Üstü Elemanlar') >= 0, 'alt sayfaya geçilmedi');

  /* 3) ‹ Geri kök sayfaya döndürür (satır sayısı geri gelir). */
  findAll(menu, (n) => n.tagName === 'button' && textOf(n).indexOf('‹ Geri') >= 0)[0]
    .dispatch('click', {});
  eq(findAll(menu, (n) => n.tagName === 'button').length, rootCount,
    'geri dönüşte kök sayfa satır sayısı değişti');
  c.sb.HDiagram.closeContextMenu();
});

t('Sönük (disabled) satır hâlâ sönük ve tıklanamıyor', () => {
  const c = oneConn();
  const s = c.getState();
  const j2 = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  const w = c.sb.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.conn.id, pinId: c.conn.pins[0].id },
    endB: { kind: 'connector', refId: j2.id, pinId: j2.pins[0].id }
  });
  c.sb.HDiagram.setSelection({ type: 'wire', id: w.id });
  const menu = openMenu(c, { type: 'wire', id: w.id });
  /* Tek başına bir net: "Netteki Kabloları Seç" sönük olmalı ve simgesini
   * yine de taşımalı (sönük satır da hizada durur). */
  const row = cmdRows(menu).find((b) => textOf(b).indexOf('Netteki Kabloları Seç') >= 0);
  ok(row, 'net satırı yok');
  eq(row.disabled, true, 'tek kablolu nette satır sönük değil');
  eq(byClass(row, 'ctx-icon')[0].getAttribute('data-icon'), c.sb.HDiagram.CTX_ICON.selectNet,
    'sönük satır simgesini kaybetmiş');
  c.sb.HDiagram.closeContextMenu();
});

/* ================= 8) Mevcut davranışlar kırılmadı ================= */

console.log('\n--- Gerileme (regresyon) ---');

t('Kutuya tıklama hâlâ seçiyor', () => {
  const c = oneConn();
  c.draw();
  firstByClass(c.svg, 'conn-box').dispatch('mousedown', { button: 0 });
  const sel = c.sb.HDiagram.getSelection();
  ok(sel && sel.type === 'connector' && sel.id === c.conn.id, 'kutu tıklaması seçmiyor');
});

t('Ctrl+tık çoklu seçime ekliyor', () => {
  const c = oneConn();
  const s = c.getState();
  const j2 = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  c.draw();
  const boxes = byClass(c.svg, 'conn-box');
  boxes[0].dispatch('mousedown', { button: 0 });
  byClass(c.svg, 'conn-box')[1].dispatch('mousedown', { button: 0, ctrlKey: true });
  eq(c.sb.HDiagram.getSelections().length, 2, 'Ctrl+tık çoklu seçim yapmıyor');
  ok(j2, 'ikinci konektör kurulamadı');
});

t('Başlıktan sürükleme hâlâ taşıyor', () => {
  const c = oneConn();
  c.draw();
  const x0 = c.conn.x;
  titleBar(c).dispatch('mousedown', { button: 0, clientX: 200, clientY: 200 });
  c.doc.dispatch('mousemove', { clientX: 300, clientY: 260 });
  c.doc.dispatch('mouseup', {});
  ok(c.conn.x !== x0, 'sürükleme konumu değiştirmedi');
  ok(c.changes.indexOf('tasi') >= 0, 'taşıma bildirilmedi');
});

t('Seçili konektörde şerit varken sürükleme yine çalışıyor', () => {
  const c = oneConn();
  c.select();
  const y0 = c.conn.y;
  titleBar(c).dispatch('mousedown', { button: 0, clientX: 200, clientY: 200 });
  c.doc.dispatch('mousemove', { clientX: 200, clientY: 320 });
  c.doc.dispatch('mouseup', {});
  ok(c.conn.y !== y0, 'şerit açıkken sürükleme kırılmış');
});

t('Sağ tık menüsü konektörde eski komutlarını koruyor', () => {
  const c = oneConn();
  c.select();
  c.sb.HDiagram.openContextMenu(20, 20, { type: 'connector', id: c.conn.id });
  const menu = c.doc.body.children[c.doc.body.children.length - 1];
  const txt = textOf(menu);
  ['Kütüphaneden Uygula', 'Çoğalt', 'Denetçide Düzenle', 'Sil', 'Ekrana Sığdır'].forEach((label) => {
    ok(txt.indexOf(label) >= 0, 'menüde "' + label + '" yok');
  });
  c.sb.HDiagram.closeContextMenu();
  eq(c.doc.body.children.indexOf(menu), -1, 'menü kapanmadı');
});

t('Pin menüsü doğru pini açar ve çizime başlamadan proje modelini korur', () => {
  const c = oneConn();
  const pin = c.conn.pins[1];
  const end = { kind: 'connector', refId: c.conn.id, pinId: pin.id };
  let sent;
  c.sb.HInspector = {
    render() {},
    openConnectorPin(id, pinId) { sent = [id, pinId]; return true; }
  };
  const before = JSON.stringify(c.getState());
  const hit = { type: 'connector', id: c.conn.id, end };
  const menu = openMenu(c, hit);
  const rows = cmdRows(menu);
  ok(textOf(rows[0]).includes('Pini düzenle'));
  rows[0].dispatch('click');
  eq(sent[0], c.conn.id);
  eq(sent[1], pin.id);
  eq(JSON.stringify(c.getState()), before);
  openMenu(c, hit);
  const again = c.doc.body.children.at(-1);
  cmdRows(again).find(b => textOf(b).includes('Bu pinden kablo çiz')).dispatch('click');
  const pending = byClass(c.svg, 'pin-dot').find(dot => hasClass(dot, 'pending'));
  ok(pending && pending.getAttribute('data-end').endsWith(':' + pin.id), 'yanlış kaynaktan tel çizimi başladı');
  eq(JSON.stringify(c.getState()), before);
});

t('Telin bağlam komutu doğru tel ile Bağlantı İzi açar', () => {
  const c = oneConn();
  const s = c.getState();
  const next = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  const wire = c.sb.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.conn.id, pinId: c.conn.pins[0].id },
    endB: { kind: 'connector', refId: next.id, pinId: next.pins[0].id }
  });
  let chosen;
  c.sb.HApp = { openConnectionTrace(id) { chosen = id; } };
  const before = JSON.stringify(s);
  const menu = openMenu(c, { type: 'wire', id: wire.id });
  const button = cmdRows(menu)[0];
  ok(textOf(button).includes('Montajda bağlantıyı izle'));
  button.dispatch('click');
  eq(chosen, wire.id);
  eq(JSON.stringify(s), before);
});

t('Kanvas boşluğunda doğrudan ve alt sayfadan ekleme tıklanan ızgara noktasını kullanır', () => {
  const c = oneConn();
  const view = c.sb.HDiagram.getView();
  view.panX = 108;
  view.panY = 52;
  view.zoom = 1.5;
  c.sb.HDiagram.setSnap(true);
  const pitch = view.gridSize || 10;
  const expected = (screen, pan) => Math.round((screen - pan) / view.zoom / pitch) * pitch;
  const open = () => {
    c.sb.HDiagram.openContextMenu(545, 304, null);
    return c.doc.body.children.at(-1);
  };
  const checkPosition = (entity) => {
    eq(entity.x, expected(545, view.panX), 'x');
    eq(entity.y, expected(304, view.panY), 'y');
  };
  const second = c.sb.HSchema.addConnector(c.getState(), { refDes: 'J2', x: 600, y: 100 });
  c.sb.HDiagram.setSelections([c.conn, second].map(conn => ({ type: 'connector', id: conn.id })));
  let menu = open();
  eq(c.sb.HDiagram.getSelections().length, 2, 'boşlukta menü açınca seçim kayboldu');
  cmdRows(menu).find(b => textOf(b).includes('Konektör Ekle (elle)')).dispatch('click');
  checkPosition(c.getState().connectors.at(-1));
  menu = open();
  cmdRows(menu).find(b => textOf(b).includes('Demet Noktası Ekle')).dispatch('click');
  findAll(menu, n => n.tagName === 'button' && !hasClass(n, 'ctx-back'))[0].dispatch('click');
  checkPosition(c.getState().nodes.at(-1));
});

t('Hazır kablaj alt sayfası boş uzunlukla işlem yapmaz', () => {
  const c = oneConn();
  const menu = openMenu(c, null);
  cmdRows(menu).find(b => textOf(b).includes('Hazır Kablaj Ekle')).dispatch('click');
  const length = findAll(menu, n => n.tagName === 'input')[0];
  let flagged = false;
  length.reportValidity = () => { flagged = true; };
  length.value = '';
  const before = JSON.stringify(c.getState());
  findAll(menu, n => n.tagName === 'button' && !hasClass(n, 'ctx-back'))[0].dispatch('click');
  eq(flagged, true);
  eq(JSON.stringify(c.getState()), before);
  ok(menu.parentNode, 'boş alanda menü kapandı');
});

t('Kanvas boşluğunda sağ tık menüsü hâlâ açılıyor', () => {
  const c = oneConn();
  c.sb.HDiagram.openContextMenu(20, 20, null);
  const menu = c.doc.body.children[c.doc.body.children.length - 1];
  ok(textOf(menu).indexOf('Konektör Ekle') >= 0, 'boşluk menüsü bozulmuş');
  c.sb.HDiagram.closeContextMenu();
});

t('Pin noktasından kablo çizimi hâlâ başlıyor', () => {
  const c = oneConn();
  const s = c.getState();
  const j2 = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 2, x: 600, y: 100 });
  c.select();
  const dots = byClass(c.svg, 'pin-dot');
  ok(dots.length >= 4, 'pin noktaları çizilmemiş');
  dots[0].dispatch('mousedown', { button: 0 });
  ok(byClass(c.svg, 'pin-dot').some((d) => hasClass(d, 'pending')), 'kablo çizimi başlamadı');
  /* İkinci uca tıklayınca kablo kurulmalı. */
  const target = byClass(c.svg, 'pin-dot').find((d) => {
    const k = d.getAttribute('data-end') || '';
    return k.indexOf(j2.id) >= 0;
  });
  ok(target, 'karşı pin bulunamadı');
  target.dispatch('mousedown', { button: 0 });
  eq(c.getState().wires.length, 1, 'kablo kurulmadı');
});

t('Kanvas pinleri tek Tab durağında gezinir ve klavyeyle aynı tel komutunu çalıştırır', () => {
  const c = oneConn({ pinCount: 16, shell: { present: false } });
  const s = c.getState();
  const second = c.sb.HSchema.addConnector(s, { refDes: 'J2', pinCount: 1, shell: { present: false } });
  c.draw();
  const ports = () => findAll(c.svg, node => node.getAttribute('data-keyboard-port') !== null);
  const byLabel = name => ports().find(node => node.getAttribute('aria-label') === name);
  const press = (key, target, repeat = false) => c.svg.dispatch('keydown', { key, target, repeat });

  eq(ports().length, 17);
  eq(ports().filter(node => node.getAttribute('tabindex') === '0').length, 1);
  c.svg.dispatch('focusin', { target: byLabel('J1-16') });
  eq(byLabel('J1-16').getAttribute('tabindex'), '0');
  eq(byLabel('J1-1').getAttribute('tabindex'), '-1');

  ok(press('Enter', byLabel('J1-16')).defaultPrevented);
  eq(byLabel('J1-16').getAttribute('aria-pressed'), 'true');
  press('Enter', byLabel('J1-16'), true);
  eq(byLabel('J1-16').getAttribute('aria-pressed'), 'true', 'tekrar olayı bekleyen teli iptal etti');
  press('Escape', byLabel('J2-1'));
  eq(byLabel('J1-16').getAttribute('aria-pressed'), 'false');
  eq(s.wires.length, 0);
  eq(c.changes.length, 0);

  press(' ', byLabel('J1-16'));
  press('Enter', byLabel('J2-1'));
  eq(s.wires.length, 1);
  eq(s.wires[0].endA.pinId, c.conn.pins[15].id);
  eq(s.wires[0].endB.refId, second.id);
  eq(c.sb.HDiagram.getSelection().id, s.wires[0].id);
  eq(c.changes.join(','), 'kablo-ekle');

  let traced;
  c.sb.HApp = { openConnectionTrace(id) { traced = id; } };
  press('t', byLabel('J2-1'));
  eq(traced, s.wires[0].id, 'klavye iz komutu başka teli açtı');
});

t('Eski dosyada pinId null olan terminalin Bağlantı İzi klavyeyle açılır', () => {
  const c = oneConn();
  const s = c.getState();
  const terminal = c.sb.HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  const wire = c.sb.HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.conn.id, pinId: c.conn.pins[0].id },
    endB: { kind: 'terminal', refId: terminal.id, pinId: null }
  });
  c.draw();
  const port = findAll(c.svg, node => node.getAttribute('aria-label') === 'E1')[0];
  let traced;
  c.sb.HApp = { openConnectionTrace(id) { traced = id; } };
  c.svg.dispatch('keydown', { key: 't', target: port });
  eq(traced, wire.id);
});

function connectFreePins(c) {
  const other = c.getState().connectors[1];
  const schema = c.sb.HSchema;
  const from = schema.signalPins(c.conn)[0];
  const to = schema.signalPins(other)[1];
  const dot = (conn, pin) => byClass(c.svg, 'pin-dot').find(
    (n) => n.getAttribute('data-end') === 'connector:' + conn.id + ':' + pin.id);
  c.draw();
  click(c, dot(c.conn, from));
  click(c, dot(other, to));
  return c.getState().wires[c.getState().wires.length - 1];
}

function fakeMotionTimers(c) {
  const pending = new Set();
  c.sb.setTimeout = (callback) => { pending.add(callback); return callback; };
  c.sb.clearTimeout = (callback) => pending.delete(callback);
  return pending;
}

t('Yeni bağlantının vurgusu bir kez oluşur ve sürüklerken aynı SVG yolu güncellenir', () => {
  const c = wiredLastPin();
  const timers = fakeMotionTimers(c);
  const trace = () => firstByClass(c.svg, 'wire-creation-trace');
  const old = c.getState().wires[0];
  c.sb.HDiagram.setSelection({ type: 'wire', id: old.id });
  c.draw();
  eq(trace(), null, 'mevcut kablo seçimde hareket etti');

  const wire = connectFreePins(c);
  eq(c.getState().wires.length, 2, 'ikinci tel kurulmadı');
  eq(c.sb.HDiagram.getSelection().id, wire.id, 'yeni tel seçilmedi');
  const effect = trace();
  ok(effect, 'oluşturma vurgusu yok');
  eq(effect.getAttribute('pathLength'), '1', 'vurgu seviyesi yol uzunluğuna göre ölçeklenmemiş');
  const before = effect.getAttribute('d');
  c.select();
  dragOn(c, titleBar(c), 0, 150);
  c.draw();
  eq(trace(), effect, 'seçim, sürükleme veya çizim animasyonu yeniden başlattı');
  ok(effect.getAttribute('d') !== before, 'vurgu taşınan tele uymadı');
  const wireGroup = byClass(c.svg, 'wire-group').find((n) => n.getAttribute('data-id') === wire.id);
  eq(effect.getAttribute('d'), firstByClass(wireGroup, 'wire-line').getAttribute('d'),
    'vurgu kablonun gerçek yolundan saptı');
  eq(timers.size, 1, 'temizlik zamanlayıcısı yeniden başlatıldı');

  effect.dispatch('animationend');
  eq(trace(), null, 'tamamlanan vurgu görünür kaldı');
  eq(timers.size, 0, 'tamamlanan vurgunun zamanlayıcısı temizlenmedi');
  c.sb.HDiagram.setSelection({ type: 'wire', id: wire.id });
  c.draw();
  eq(trace(), null, 'aynı kablo yeniden vurgulandı');
});

t('Hareket azaltıldığında bağlantı doğar ve seçilir, geçici vurgu oluşmaz', () => {
  const c = wiredLastPin();
  c.sb.matchMedia = (query) => ({ matches: query === '(prefers-reduced-motion: reduce)' });
  const timers = fakeMotionTimers(c);
  const wire = connectFreePins(c);
  eq(c.getState().wires.length, 2, 'hareket tercihi bağlantı kurulumunu etkiledi');
  eq(c.sb.HDiagram.getSelection().id, wire.id, 'statik seçim geri bildirimi kayboldu');
  eq(byClass(c.svg, 'wire-creation-trace').length, 0, 'hareket azaltma tercihi atlandı');
  eq(timers.size, 0, 'hareket azaltma tercihinde animasyon zamanlayıcısı oluştu');
});

t('Tel hareketi sırasında azaltılmış hareket açılırsa yalnız geçici katman kalkar', () => {
  const c = wiredLastPin();
  const timers = fakeMotionTimers(c);
  const listeners = new Set();
  const preference = {
    matches: false,
    addEventListener(type, callback) { if (type === 'change') listeners.add(callback); },
    removeEventListener(type, callback) { if (type === 'change') listeners.delete(callback); }
  };
  c.sb.matchMedia = () => preference;
  const wire = connectFreePins(c);
  eq(listeners.size, 1, 'aktif vurgu için tercih dinleyicisi yok');
  preference.matches = true;
  for (const change of listeners) change(preference);
  eq(listeners.size, 0, 'geçici tercih dinleyicisi kalmış');
  eq(timers.size, 0, 'geçici zamanlayıcı kalmış');
  eq(byClass(c.svg, 'wire-creation-trace').length, 0, 'vurgu hâlâ açık');
  eq(c.sb.HDiagram.getSelection().id, wire.id, 'tel seçimi kayboldu');
  preference.matches = false;
  c.draw();
  eq(byClass(c.svg, 'wire-creation-trace').length, 0, 'tercihi geri almak eski vurgu başlattı');
});

t('Olay gelmediğinde, animasyon kesildiğinde ve proje değiştiğinde vurgu temizlenir', () => {
  const c = wiredLastPin();
  const timers = fakeMotionTimers(c);
  const initial = JSON.parse(JSON.stringify(c.getState()));
  connectFreePins(c);
  const callback = [...timers][0];
  ok(callback, 'animasyon bitişi için yedek temizlik yok');
  callback();
  eq(byClass(c.svg, 'wire-creation-trace').length, 0, 'yedek temizlik vurguyu kaldırmadı');

  c.setState(JSON.parse(JSON.stringify(initial)));
  connectFreePins(c);
  firstByClass(c.svg, 'wire-creation-trace').dispatch('animationcancel');
  eq(byClass(c.svg, 'wire-creation-trace').length, 0, 'kesilen animasyon vurguyu açık bıraktı');
  eq(timers.size, 0, 'kesilen animasyonun zamanlayıcısı açık kaldı');

  c.setState(initial);
  connectFreePins(c);
  c.setState(JSON.parse(JSON.stringify(c.getState())));
  c.draw();
  eq(byClass(c.svg, 'wire-creation-trace').length, 0, 'proje değiştiğinde vurgu açık kaldı');
  eq(timers.size, 0, 'proje değiştiğinde zamanlayıcı açık kaldı');
});

t('Pin satır bandı seçim davranışını bozmuyor', () => {
  const c = oneConn();
  c.draw();
  byClass(c.svg, 'pin-row-hit')[0].dispatch('mousedown', { button: 0 });
  const sel = c.sb.HDiagram.getSelection();
  ok(sel && sel.id === c.conn.id, 'satır bandı tıklaması seçmiyor');
});

t('Boş projede ve seçim varken çizim çökmüyor', () => {
  const c = makeCanvas();
  installFit(c.sb, {});
  c.draw();
  c.sb.HDiagram.setSelections([{ type: 'connector', id: 'yok' }]);
  ok(byClass(c.svg, 'conn-edit-strip').length === 0, 'olmayan konektör için şerit çizilmiş');
});

/* ================= Sonuç ================= */

console.log('\n' + (fail ? '❌ ' + fail + ' test başarısız (' + pass + ' geçti)' : '✅ ' + pass + ' testin tamamı geçti'));
process.exit(fail ? 1 : 0);
