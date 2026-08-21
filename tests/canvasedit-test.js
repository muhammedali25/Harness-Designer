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
    addEventListener(type, fn) { (doc.listeners[type] || (doc.listeners[type] = [])).push(fn); },
    removeEventListener(type, fn) {
      const l = doc.listeners[type];
      if (!l) return;
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    },
    dispatch(type, evt) {
      const e = Object.assign({ target: null, button: 0, clientX: 0, clientY: 0 }, evt || {});
      e.preventDefault = () => { e.defaultPrevented = true; };
      e.stopPropagation = () => { e.propagationStopped = true; };
      (doc.listeners[type] || []).slice().forEach((fn) => fn(e));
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

t('Menü DOM"unda her kayıt bir satır alır; gerekçe ve rozet yazılır', () => {
  const c = oneConn();
  c.select();
  c.sb.HDiagram.openContextMenu(20, 20, { type: 'connector', id: c.conn.id });
  const menu = c.doc.body.children[c.doc.body.children.length - 1];
  ok(menu, 'menü açılmadı');
  const libBtn = findAll(menu, (n) => n.tagName === 'button' && textOf(n).indexOf('Kütüphaneden Uygula') >= 0)[0];
  ok(libBtn, 'kütüphane satırı yok');
  libBtn.dispatch('click', {});
  const rows = byClass(menu, 'ctx-lib');
  eq(rows.length, c.sb.HLibrary.all().length, 'menüde kayıt sayısı tutmuyor');
  /* İlk satır uyan gruptan gelmeli ve gerekçesini yazmalı. */
  ok(hasClass(rows[0], 'ctx-fit-exact'), 'ilk satır tam uyum değil');
  /* Gerekçe cümlesi MODÜLDEN gelir; burada yeniden yazılmadığı, yalnızca
   * satıra TAŞINDIĞI doğrulanır. */
  const first = c.sb.HDiagram.libraryMenuGroups(c.sb.HLibrary.all(), 4)[0].items[0];
  ok(first.reason, 'modül gerekçe üretmedi');
  ok(textOf(rows[0]).indexOf(first.entry.name) >= 0, 'ilk satır beklenen kayıt değil');
  ok(textOf(rows[0]).indexOf(first.reason) >= 0,
    'gerekçe satırı yazılmamış:\n  satır: ' + textOf(rows[0]) + '\n  gerekçe: ' + first.reason);
  ok(textOf(rows[0]).indexOf('Tam uyum') >= 0, 'uyum rozeti yazılmamış');
  /* Bilinmeyen satırlar nötr sınıf alır, uyumsuz sınıfı ALMAZ. */
  const unknownRows = rows.filter((r) => hasClass(r, 'ctx-fit-unknown'));
  ok(unknownRows.every((r) => !hasClass(r, 'ctx-fit-mismatch')), 'bilinmeyen satır uyumsuz da işaretlenmiş');
  c.sb.HDiagram.closeContextMenu();
});

t('Menüde grup başlıkları uyandan uymayana doğru sıralı', () => {
  const c = oneConn();
  /* Gerçek kütüphanede pin sayısı bilgisi olmayan kayıt YOK; üç grubun
   * sırasını görebilmek için sahte bir katalog konur. */
  c.sb.HLibrary.all = () => LIB_FAKE;
  c.select();
  c.sb.HDiagram.openContextMenu(20, 20, { type: 'connector', id: c.conn.id });
  const menu = c.doc.body.children[c.doc.body.children.length - 1];
  findAll(menu, (n) => n.tagName === 'button' && textOf(n).indexOf('Kütüphaneden Uygula') >= 0)[0]
    .dispatch('click', {});
  const heads = byClass(menu, 'dropdown-head').map((h) => h.textContent);
  const iFit = heads.findIndex((h) => h.indexOf('Uyan Kayıtlar') === 0);
  const iUnk = heads.findIndex((h) => h.indexOf('Pin Sayısı Bilinmeyen') === 0);
  const iBad = heads.findIndex((h) => h.indexOf('Farklı Pin Sayılı') === 0);
  ok(iFit >= 0 && iUnk >= 0 && iBad >= 0, 'grup başlıkları eksik: ' + heads.join(' | '));
  ok(iFit < iUnk && iUnk < iBad, 'grup sırası yanlış: ' + heads.join(' | '));
  c.sb.HDiagram.closeContextMenu();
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

t('TEK tık düzenleme kutusunu açmaz (yalnızca seçer)', () => {
  const c = oneConn();
  c.select();
  titleBar(c).dispatch('mousedown', { button: 0 });
  eq(inputOf(c) == null, true, 'tek tık kutuyu açmış');
  byClass(c.svg, 'pin-row-hit')[0].dispatch('mousedown', { button: 0 });
  eq(inputOf(c) == null, true, 'satırda tek tık kutuyu açmış');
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
  const c = oneConn({ pinCount: 2 });
  c.select();
  dblTap(() => byClass(c.svg, 'pin-row-hit')[1]);
  inputOf(c).dispatch('keydown', { key: 'Tab', shiftKey: true });
  const back = inputOf(c);
  ok(back, 'Shift+Tab sonrası kutu kapanmış');
  /* İlk pinden Shift+Tab başlığa (Ref Des) döner. */
  back.dispatch('keydown', { key: 'Tab', shiftKey: true });
  eq(inputOf(c).value, c.conn.refDes, 'Shift+Tab başlığa dönmedi');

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
