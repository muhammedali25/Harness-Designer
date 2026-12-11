/* Pin ↔ kontak boyutu ve kütle / demet çapı testleri
 *
 * Kapsam
 *   data/inserts.js  — pin boyutu sorguları (bilinen / bilinmeyen ayrımı)
 *   core/drc.js      — cavity-contact-size-mismatch, cavity-size-capacity
 *   ui/faces.js      — yüz diyagramına işlenen pin boyutu katmanı
 *   core/mass.js     — kütle dökümü, demet çapı, kaplama
 *
 * Bu paketin ASIL amacı iki yanlışı birden önlemektir: uyumsuz kontağın
 * yakalanması ve veri yokken KARAR VERİLMEMESİ. "Bulgu üretti" kadar
 * "bulgu üretmedi" de sınanır.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');

/* ================= Sahte DOM =================
 * ui/faces.js üretilmiş SVG dizesini DOM'a yazıp üzerinde dolaşır; bu yüzden
 * innerHTML ataması gerçekten AYRIŞTIRILMALIDIR. Aşağıdaki küçük ayrıştırıcı
 * yalnızca render/face.js'in ürettiği biçim için yeterlidir. */

function matches(node, sel) {
  /* Desteklenen biçimler: 'tag', '.cls', '.cls[attr]', 'tag.cls' */
  const m = /^([a-zA-Z]*)((?:\.[\w-]+)*)(?:\[([\w-]+)\])?$/.exec(sel.trim());
  if (!m) return false;
  const [, tag, classes, attr] = m;
  if (tag && node.tagName !== tag) return false;
  const classesOnNode = new Set(String(node.attrs['class'] || '').split(/\s+/));
  if (classes.split('.').filter(Boolean).some(cls => !classesOnNode.has(cls))) return false;
  if (attr && node.attrs[attr] == null) return false;
  return true;
}

function makeNode(tag) {
  const listeners = new Map();
  const node = {
    tagName: tag,
    children: [],
    attrs: {},
    style: { setProperty(key, value) { this[key] = value; } },
    textContent: '',
    parentNode: null,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    append(...children) { children.forEach(child => this.appendChild(child)); },
    addEventListener(event, listener) {
      const callbacks = listeners.get(event) || [];
      callbacks.push(listener);
      listeners.set(event, callbacks);
    },
    click() { for (const callback of listeners.get('click') || []) callback({ target: this }); },
    removeEventListener() { },
    all() {
      const out = [];
      this.children.forEach((c) => { out.push(c); c.all().forEach((x) => out.push(x)); });
      return out;
    },
    querySelectorAll(sel) { return this.all().filter((n) => matches(n, sel)); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  };
  Object.defineProperty(node, 'dataset', {
    get() {
      return Object.fromEntries(Object.entries(this.attrs)
        .filter(([key]) => key.startsWith('data-'))
        .map(([key, value]) => [key.slice(5).replace(/-([a-z])/g, (_, char) => char.toUpperCase()), value]));
    }
  });
  Object.defineProperty(node, 'className', {
    get() { return this.attrs['class'] || ''; },
    set(v) { this.attrs['class'] = String(v); }
  });
  node.classList = {
    add(...values) {
      node.className = [...new Set([...node.className.split(/\s+/).filter(Boolean), ...values])].join(' ');
    },
    toggle(value, enabled) {
      if (enabled ?? !node.className.split(/\s+/).includes(value)) { this.add(value); return true; }
      node.className = node.className.split(/\s+/).filter(item => item && item !== value).join(' ');
      return false;
    }
  };
  Object.defineProperty(node, 'innerHTML', {
    get() { return this._html || ''; },
    set(v) { this._html = String(v); this.children = parseMarkup(String(v), this); }
  });
  return node;
}

/* Basit etiket ayrıştırıcı: <t a="b">, </t>, <t/>, aradaki metin */
function parseMarkup(src, parent) {
  const root = [];
  const stack = [];
  const push = (n) => {
    const target = stack.length ? stack[stack.length - 1].children : root;
    target.push(n);
    n.parentNode = stack.length ? stack[stack.length - 1] : parent;
  };
  const re = /<\/?([a-zA-Z][\w:-]*)((?:\s+[\w:-]+\s*=\s*"[^"]*")*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[4] != null) {                                  // metin
      const txt = m[4];
      if (stack.length && txt.trim()) {
        stack[stack.length - 1].textContent += txt;
      }
      continue;
    }
    const closing = m[0].charAt(1) === '/';
    if (closing) { stack.pop(); continue; }
    const n = makeNode(m[1]);
    const ra = /([\w:-]+)\s*=\s*"([^"]*)"/g;
    let a;
    while ((a = ra.exec(m[2] || ''))) n.attrs[a[1]] = a[2];
    push(n);
    if (!m[3]) stack.push(n);
  }
  return root;
}

function makeDocument() {
  return {
    createElement: (tag) => makeNode(tag),
    createElementNS: (ns, tag) => makeNode(tag),
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => { },
    body: makeNode('body')
  };
}

/* ================= Sandbox ================= */

const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  document: makeDocument(),
  addEventListener: () => { },
  setTimeout, clearTimeout,
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js', 'core/drc.js',
  'core/mass.js', 'ui/faces.js'].forEach(load);

const { HSchema, HDrc, HInserts, HWireSpec, HMass, HLibrary, HDemo, HFaces } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }
function near(a, b, tol, m) {
  if (a == null || Math.abs(a - b) > (tol == null ? 0.01 : tol)) {
    throw new Error((m || '') + ' ' + a + ' ≈ ' + b + ' değil');
  }
}
function findings(state, ruleId) { return HDrc.checkRule(state, ruleId); }

/* Kütüphane kaydından konektör kuran yardımcı */
function mkConn(libId, pinCount, shellSize) {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: pinCount });
  const lib = HLibrary.findById(libId);
  if (lib) HLibrary.applyToConnector(c, lib);
  if (shellSize) c.shell.size = shellSize;
  return { s, c };
}

/* ==================================================================== */
console.log('\n=== Pin boyutu: bilinen durumlar ===');

t('tek boyutlu düzende her pin o boyutu kabul eder', () => {
  const r = HInserts.cavitySize('38999', '15-35', 'A');
  ok(r.known, 'karar verilemedi: ' + r.reason);
  eq(r.size, '22D');
  eq(r.source, 'tek boyutlu düzen');
  /* Etiketten bağımsız olmalı */
  eq(HInserts.cavitySize('38999', '15-35', '37').size, '22D');
});

t('Micro-D ve D-Sub tek boyutlu düzenleri de çözülür', () => {
  eq(HInserts.cavitySize('microd', '25', '3').size, '23');
  eq(HInserts.cavitySize('dsub', 'DE-9', '1').size, '20');
  eq(HInserts.cavitySize('dsub', 'DE-15HD', '1').size, '22');
});

t('pin haritası olan düzende pin bazında boyut döner', () => {
  const sig = HInserts.cavitySize('dsub', 'DB-13W3', '4');
  ok(sig.known, sig.reason);
  eq(sig.size, '20');
  eq(sig.source, 'pin haritası');
});

t('kontak boyutu yazımı normalleştirilir', () => {
  eq(HInserts.normSize('#22d'), '22D');
  eq(HInserts.normSize(' size 20 '), '20');
  eq(HInserts.normSize(null), '');
});

t('düzendeki boyut adedi sorgulanabilir', () => {
  eq(HInserts.sizeCapacity('38999', '13-35', '22D'), 22);
  eq(HInserts.sizeCapacity('dsub', 'DB-13W3', '20'), 10);
  eq(HInserts.sizeCapacity('38999', '13-35', '16'), null);
});

/* ==================================================================== */
console.log('\n=== Pin boyutu: BİLİNMEYEN durumlar (karar verilmez) ===');

t('boyut dağılımı tanımsız düzende karar verilmez', () => {
  const r = HInserts.cavitySize('nanod', '25', '1');     // sizes: null
  eq(r.known, false);
  ok(r.size === null, 'boyut uydurulmuş');
  ok(r.reason.length > 5, 'gerekçe yazılmamış');
});

t('doğrulanmamış düzende karar verilmez', () => {
  const rec = HInserts.lookup('38999', '17-26');
  eq(rec.verified, false);
  const r = HInserts.cavitySize('38999', '17-26', 'A');
  eq(r.known, false);
  ok(/doğrulanmam/.test(r.reason), 'gerekçe doğrulama demiyor: ' + r.reason);
});

t('karışık düzende haritada olmayan pin bilinmiyor kalır', () => {
  const r = HInserts.cavitySize('dsub', 'DB-13W3', '12');  // haritada yok
  eq(r.known, false);
  ok(r.size === null);
});

t('özel (koaksiyel / güç) pinde boyut kararı verilmez', () => {
  const r = HInserts.cavitySize('dsub', 'DB-13W3', 'A2');
  eq(r.known, false);
  ok(/özel pin/.test(r.reason), r.reason);
});

t('bilinmeyen aile / kod çökmez, bilinmiyor döner', () => {
  [['yok', 'yok'], ['38999', 'yok'], [null, null], [undefined, 'A']].forEach(([f, c]) => {
    const r = HInserts.cavitySize(f, c, 'A');
    eq(r.known, false);
    eq(r.size, null);
  });
});

t('repertuvar sorgusu üç durumlu (evet / hayır / bilinmiyor)', () => {
  eq(HInserts.acceptsSize('38999', '15-35', '22D'), true);
  eq(HInserts.acceptsSize('38999', '15-35', '16'), false);
  eq(HInserts.acceptsSize('nanod', '25', '23'), null);      // sizes yok
  eq(HInserts.acceptsSize('38999', '17-26', '20'), null);   // doğrulanmamış
  /* 'özel' pinsi olan düzende bilinmeyen boyut için karar verilmez */
  eq(HInserts.acceptsSize('dsub', 'DB-13W3', '8'), null);
});

/* ==================================================================== */
console.log('\n=== Düzen eşleştirme (yanlış eşleşme koruması) ===');

t('kabuk boyutu tutmayan düzen tek aday olsa bile seçilmez', () => {
  /* Kabuk 13, 6 pin: 6 pinli tek kayıt 9-35 (kabuk 9) — eşleşmemeli.
   * Bu koruma olmasaydı W-2201 kablajı yanlış düzene bağlanırdı. */
  const { c } = mkConn('d38999-3-recep', 6, '13');
  eq(HInserts.forConnector(c), null);
});

t('kabuk boyutu tutan düzen bulunur', () => {
  const { c } = mkConn('d38999-3-recep', 13, '11');
  const rec = HInserts.forConnector(c);
  ok(rec, 'düzen bulunamadı');
  eq(rec.code, '11-35');
  eq(rec.contacts, 13);
});

t('insert ailesi tanımsız konektörde düzen çözülmez', () => {
  const { c } = mkConn('m26482-plug', 6, '10');   // 26482 -> MIL-STD-1669, tabloda yok
  eq(HInserts.forConnector(c), null);
});

/* ==================================================================== */
console.log('\n=== DRC: pin ↔ kontak boyutu ===');

function mixedD38999() {
  const { s, c } = mkConn('d38999-3-recep', 13, '11');   // 11-35 -> 13 × 22D
  HSchema.signalPins(c).forEach((p) => { p.contactSize = '22D'; });
  return { s, c };
}

t('uyumsuz kontak boyutu hata olarak yakalanır', () => {
  const { s, c } = mixedD38999();
  HSchema.signalPins(c)[0].contactSize = '16';
  const f = findings(s, 'cavity-contact-size-mismatch');
  eq(f.length, 1, 'bulgu sayısı');
  eq(f[0].severity, 'error');
  ok(/22D/.test(f[0].message) && /16/.test(f[0].message), 'ileti boyutları yazmıyor: ' + f[0].message);
  ok(f[0].entity && f[0].entity.pinId, 'bulgu pine bağlanmamış');
  ok(f[0].hint.length > 10, 'öneri yok');
});

t('doğru kontak boyutlarında bulgu üretilmez', () => {
  const { s } = mixedD38999();
  eq(findings(s, 'cavity-contact-size-mismatch').length, 0);
  eq(findings(s, 'cavity-size-capacity').length, 0);
});

t('düzende hiç bulunmayan boyut ayrı iletiyle yakalanır', () => {
  const { s, c } = mixedD38999();
  HSchema.signalPins(c)[2].contactSize = '8';
  const f = findings(s, 'cavity-contact-size-mismatch');
  eq(f.length, 1);
  ok(/8/.test(f[0].message), f[0].message);
});

t('pin boyutu bilinmeyen konektörde HİÇ bulgu üretilmez', () => {
  /* Nano-D: pin sayısı bilinir, kontak boyutu bilinmez */
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J5', pinCount: 25 });
  c.insertFamily = 'nanod';
  HSchema.signalPins(c).forEach((p) => { p.contactSize = '16'; });
  const rep = HInserts.connectorSizeReport(c);
  eq(rep.decidable, false, 'nano-D karar verilebilir sayıldı');
  eq(findings(s, 'cavity-contact-size-mismatch').length, 0);
});

t('doğrulanmamış düzende bulgu üretilmez', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J6', pinCount: 26 });
  c.insertFamily = '38999';
  c.shell.size = '17';
  HSchema.signalPins(c).forEach((p) => { p.contactSize = '22D'; });  // tabloda 20 yazıyor
  eq(HInserts.forConnector(c).code, '17-26');
  eq(findings(s, 'cavity-contact-size-mismatch').length, 0,
    'doğrulanmamış veriden karar verildi');
});

t('kontak boyutu boş pinlerde bulgu üretilmez', () => {
  const { s, c } = mixedD38999();
  HSchema.signalPins(c).forEach((p) => { p.contactSize = ''; });
  eq(findings(s, 'cavity-contact-size-mismatch').length, 0);
});

t('kapasite aşımı uyarı olarak raporlanır', () => {
  /* Kombine-D: 10 adet #20 pin var, 12 pine #20 yazılırsa aşım. */
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J7', pinCount: 13 });
  c.insertFamily = 'dsub';
  c.insertCode = 'DB-13W3';
  HSchema.signalPins(c).forEach((p) => { p.contactSize = '20'; });
  const f = findings(s, 'cavity-size-capacity');
  eq(f.length, 1, 'kapasite bulgusu yok');
  eq(f[0].severity, 'warning');
  ok(/10/.test(f[0].message) && /13/.test(f[0].message), f[0].message);
});

t('bozuk konektör verisinde denetim çökmez', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J8', pinCount: 3 });
  c.insertFamily = '38999';
  c.shell = null;
  c.pins.push(null);
  c.pins.push({ id: 'x', contactSize: 22 });          // sayı, dize değil
  const res = HDrc.check(s);
  ok(res.summary.total >= 0, 'denetim sonuç vermedi');
  ok(!res.findings.some((x) => /çalıştırılamadı/.test(x.message)),
    'kural çalışma anı hatası verdi: ' +
    JSON.stringify(res.findings.filter((x) => /çalıştırılamadı/.test(x.message))));
});

t('yeni kurallar kural listesinde tanımlı', () => {
  ['cavity-contact-size-mismatch', 'cavity-size-capacity'].forEach((id) => {
    const r = HDrc.ruleById(id);
    ok(r, id + ' tanımlı değil');
    ok(r.tr && r.tr.length > 10, id + ' Türkçe açıklaması yok');
    ok(HDrc.categoryLabel(r.category), id + ' kategorisi yok');
  });
});

/* ==================================================================== */
console.log('\n=== Gerçek projelerde yanlış alarm yok ===');

const NEW_RULES = ['cavity-contact-size-mismatch', 'cavity-size-capacity'];

function newFindings(state) {
  return HDrc.check(state).findings.filter((f) => NEW_RULES.indexOf(f.ruleId) >= 0);
}

t('örnek projede yeni kurallar bulgu üretmiyor', () => {
  const f = newFindings(HDemo.build());
  eq(f.length, 0, 'yanlış alarm: ' + f.map((x) => x.message).join(' | '));
});

t('örnek projenin genel DRC dengesi bozulmadı', () => {
  const sum = HDrc.check(HDemo.build()).summary;
  eq(sum.error, 0, 'örnek projede hata çıktı');
});

const W2201 = path.resolve(__dirname, '..', '..', 'W-2201 Test Kablajı.json');
t('W-2201 test kablajı 0/0/0 kalıyor', () => {
  if (!fs.existsSync(W2201)) { console.log('      (dosya yok, atlandı)'); return; }
  const st = JSON.parse(fs.readFileSync(W2201, 'utf8'));
  const sum = HDrc.check(st).summary;
  eq(sum.error, 0, 'hata çıktı: ' +
    HDrc.check(st).findings.filter((f) => f.severity === 'error').map((f) => f.message).join(' | '));
  eq(sum.warning, 0, 'uyarı çıktı');
  eq(newFindings(st).length, 0, 'yeni kurallar bulgu üretti');
});

/* ==================================================================== */
console.log('\n=== Yüz diyagramı pin boyutu katmanı ===');

function renderFaces(state) {
  const container = makeNode('div');
  HFaces.init({ container: container, getState: () => state, onChange: () => { } });
  HFaces.render();
  return container;
}

t('Yüz geçişi seçili pin kimliğini ve takılı yedek kontak durumunu korur', () => {
  const state = HSchema.createEmpty();
  const connector = HSchema.addConnector(state, { refDes: 'J1', pinCount: 7 });
  const pin = HSchema.signalPins(connector)[2];
  pin.contactInstalled = true;
  pin.signal = 'QA-SIGNAL';
  const box = renderFaces(state);
  const findPin = () => box.querySelectorAll('.fc-cav[data-pin]').find(group => group.dataset.pin === String(pin.id));
  findPin().click();
  eq(findPin().getAttribute('aria-pressed'), 'true');
  ok(findPin().querySelector('.fc-installed'));
  ok(box.querySelector('.face-pin-details').querySelector('span').textContent.includes('QA-SIGNAL'));
  connector.faceView = 'rear';
  HFaces.render();
  eq(findPin().getAttribute('aria-pressed'), 'true');
  ok(findPin().classList && findPin().className.includes('face-pin-flip'));
});

t('tek boyutlu düzende pinler yazıyla kalabalıklaştırılmaz', () => {
  /* Boyut kartın altında bir kez verilir; her pine aynı yazı basılmaz. */
  const { s } = mixedD38999();
  const box = renderFaces(s);
  eq(box.querySelectorAll('.fc-cav-size').length, 0, 'gereksiz boyut yazısı basıldı');
  eq(box.querySelectorAll('.fc-cav-bad').length, 0);
});

t('karışık boyutlu düzende her bilinen pine boyut yazılır', () => {
  /* Kombine-D: 1–10 pinsi #20, A1–A3 özel (bilinmiyor) */
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 13 });
  c.insertFamily = 'dsub';
  c.insertCode = 'DB-13W3';
  const box = renderFaces(s);
  const labels = box.querySelectorAll('.fc-cav-size');
  eq(labels.length, 10, 'boyut yazısı adedi (yalnız haritada olan pinler)');
  ok(labels.every((n) => n.textContent === '20'), 'boyut yazısı yanlış');
});

t('boyut yazısı pinin İÇİNE konur (komşu pine binmez)', () => {
  const { s, c } = mixedD38999();
  HSchema.signalPins(c)[0].contactSize = '16';
  const box = renderFaces(s);
  const g = box.querySelectorAll('.fc-cav-bad')[0];
  const circle = g.querySelector('.fc-contact');
  const txt = g.querySelector('.fc-cav-size');
  const cy = parseFloat(circle.getAttribute('cy'));
  const r = parseFloat(circle.getAttribute('r'));
  const y = parseFloat(txt.getAttribute('y'));
  ok(y > cy && y < cy + r, 'boyut yazısı pinin dışına düştü: y=' + y + ' cy=' + cy + ' r=' + r);
});

t('uyumsuz pin göze çarpacak biçimde işaretlenir', () => {
  const { s, c } = mixedD38999();
  HSchema.signalPins(c)[0].contactSize = '16';
  const box = renderFaces(s);
  eq(box.querySelectorAll('.fc-cav-bad').length, 1, 'kırmızı işaretlenen pin sayısı');
  /* Uyumsuz pinde PİNDE YAZILI boyut gösterilir */
  const labels = box.querySelectorAll('.fc-cav-size');
  eq(labels.length, 1, 'yalnız uyumsuz pinde yazı olmalı');
  eq(labels[0].textContent, '16');
});

t('boyut bilinmiyorsa diyagrama hiçbir şey yazılmaz', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 25 });
  c.insertFamily = 'nanod';
  HSchema.signalPins(c).forEach((p) => { p.contactSize = '16'; });
  const box = renderFaces(s);
  eq(box.querySelectorAll('.fc-cav-size').length, 0, 'bilinmeyen boyut yazılmış');
  eq(box.querySelectorAll('.fc-cav-bad').length, 0, 'bilinmeyen boyutta pin kırmızı');
});

t('örnek proje yüz sayfası uyumsuz pin göstermiyor', () => {
  const box = renderFaces(HDemo.build());
  eq(box.querySelectorAll('.fc-cav-bad').length, 0);
});

/* ==================================================================== */
console.log('\n=== Kablo kütlesi (elle doğrulanabilir) ===');

function oneWire(opts) {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  const w = HSchema.addWire(s, Object.assign({
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id },
    lengthMm: 1000, awg: '22', partNumber: 'M22759/16-22'
  }, opts || {}));
  return { s, w, a, b };
}

t('M22759/16 AWG22 birim kütlesi elle hesapla uyuşuyor', () => {
  /* iletken = 0.3255 mm² × 8.89 g/cm³ × 1.02 = 2.9516 g/m
   * yalıtım = π/4 × (1.14² − 0.80²) mm² × 1.70 g/cm³ = 0.8806 g/m
   * toplam  = 3.832 g/m  (katalog ~4.0 g/m; fark yalıtım toleransı) */
  const { s, w } = oneWire();
  const m = HMass.wireMassPerM(s, w);
  ok(m.known, 'kütle bilinmiyor');
  eq(m.assumed, false, 'parça numarası varken varsayım yapıldı');
  near(m.gPerM, 3.832, 0.01, 'birim kütle');
});

t('1 m kablo kütlesi birim kütleye eşit', () => {
  const { s, w } = oneWire();
  near(HMass.wireMass(s, w).grams, 3.83, 0.02);
});

t('kütle uzunlukla doğru orantılı', () => {
  const a = oneWire({ lengthMm: 1000 });
  const b = oneWire({ lengthMm: 2500 });
  near(HMass.wireMass(b.s, b.w).grams / HMass.wireMass(a.s, a.w).grams, 2.5, 0.02);
});

t('kalın kablo daha ağır', () => {
  const a = oneWire({ awg: '22', partNumber: 'M22759/16-22' });
  const b = oneWire({ awg: '12', partNumber: 'M22759/16-12' });
  ok(HMass.wireMassPerM(b.s, b.w).gPerM > HMass.wireMassPerM(a.s, a.w).gPerM);
});

t('iletken / yalıtım ayrımı raporlanabilir', () => {
  const { s, w } = oneWire();
  const b = HMass.wireMassBreakdown(s, w);
  near(b.conductorGPerM, 2.9516, 0.005, 'iletken payı');
  near(b.insulationGPerM, 0.8806, 0.005, 'yalıtım payı');
  near(b.conductorGPerM + b.insulationGPerM, b.totalGPerM, 0.001, 'paylar toplamı');
  /* Mevcut çağıranların okuduğu alanların anlamı DEĞİŞMEDİ: source hâlâ
     yöntemdir (tip adı değil), bayrak eklemek bunu bozmamalı. */
  eq(b.source, 'hesaplanan', 'source alanının anlamı değişmiş');
});

/* ----- wireMassBreakdown: sessiz varsayım tuzağı kapatıldı -----
 * Fonksiyon parça numarası çözülemeyen kabloyu varsayılan tipe düşürüyor ama
 * bunu SÖYLEMİYORDU; çağıran varsayımı "bilinen" diye raporlardı. Aşağıdaki
 * testlerin asıl değeri, bayrağın projectMass'in assumedWireCount ölçütüyle
 * AYNI olduğunu kanıtlamaktır — iki ayrı "varsayım" kavramı doğarsa yakalanır. */

t('parça numarası çözülen kabloda breakdown.assumed false', () => {
  const { s, w } = oneWire();
  const b = HMass.wireMassBreakdown(s, w);
  eq(b.assumed, false, 'parça numarası varken varsayım işaretlendi');
  eq(b.assumedTypeId, null, 'varsayım yokken tip yazılmış');
  ok(b.totalGPerM > 0, 'değer üretilmedi');
});

t('parça numarası çözülemeyen kabloda breakdown.assumed true ve tip yazılı', () => {
  const { s, w } = oneWire({ partNumber: 'BİLİNMEYEN-KABLO-99' });
  const b = HMass.wireMassBreakdown(s, w);
  eq(b.assumed, true, 'varsayım işaretlenmedi — sessiz düşüş tuzağı geri geldi');
  eq(b.assumedTypeId, HMass.DEFAULT_TYPE, 'hangi tipe düşüldüğü söylenmiyor');
  ok(b.totalGPerM > 0, 'varsayılan tipten değer üretilmedi');
});

t('breakdown.assumed ile wireMassPerM.assumed AYNI ölçüte dayanır', () => {
  /* Aynı kablo iki yoldan sorulur; cevaplar ayrışırsa ikinci bir varsayım
     kavramı doğmuş demektir. */
  [{ partNumber: 'M22759/16-22', awg: '22' },
    { partNumber: 'BİLİNMEYEN-KABLO-99', awg: '22' },
    { partNumber: '', awg: '22' },
    { partNumber: 'M27500-22TG2T14', awg: '22' }].forEach((o) => {
    const { s, w } = oneWire(o);
    const perM = HMass.wireMassPerM(s, w);
    const b = HMass.wireMassBreakdown(s, w);
    eq(b.assumed, perM.assumed,
      'ayrıştı (' + (o.partNumber || 'parça no yok') + '): breakdown=' + b.assumed +
      ' wireMassPerM=' + perM.assumed);
    /* Bilinen/bilinmeyen ayrımı da aynı olmalı: biri değer üretip diğeri
       üretmiyorsa ölçüt yine ikiye ayrılmış demektir. */
    eq(b.totalGPerM != null, perM.known,
      'değer üretme kararı ayrıştı (' + (o.partNumber || 'parça no yok') + ')');
  });
});

t('breakdown.assumed, projectMass.assumedWireCount ile sayı sayı tutuyor', () => {
  /* Projedeki kabloları tek tek breakdown'dan sorup sayınca çekirdek modülün
     kendi sayacıyla aynı sayı çıkmalı — bu testin ASIL değeri budur. */
  const check = (s) => {
    const m = HMass.projectMass(s);
    let n = 0;
    (Array.isArray(s.wires) ? s.wires : []).forEach((w) => {
      if (!w) return;
      const b = HMass.wireMassBreakdown(s, w);
      /* assumedWireCount yalnızca DEĞER ÜRETİLEN kabloları sayar; kütlesi hiç
         bilinmeyen kablo varsayım değil, bilinmeyendir. */
      if (b.assumed && b.totalGPerM != null) n++;
    });
    eq(n, m.assumedWireCount, 'varsayım sayısı ayrıştı');
    return n;
  };
  check(HDemo.build());
  /* Karşı sınama: sayaç sabit sıfır değil, veriye bağlı hareket ediyor. */
  const { s } = oneWire({ partNumber: 'BİLİNMEYEN-KABLO-99' });
  eq(check(s), 1, 'varsayım üretilen projede sayaç 1 olmalı');
  const { s: s2 } = oneWire();
  eq(check(s2), 0, 'parça numarası çözülen projede varsayım sayılmamalı');
});

t('kütlesi hiç bilinmeyen kabloda breakdown varsayım İDDİA ETMEZ', () => {
  /* Tablo dışı AWG: varsayılan tip de değer üretemez. Bilinmeyen, "varsayıldı"
     diye raporlanmamalı — sıfır uydurmamakla aynı ilke. */
  const { s, w } = oneWire({ awg: '999', partNumber: '' });
  const b = HMass.wireMassBreakdown(s, w);
  eq(b.totalGPerM, null, 'bilinmeyen kütle sayıya çevrilmiş');
  eq(b.assumed, false, 'değer üretilmeden varsayım iddia edildi');
  eq(b.assumedTypeId, null);
  eq(b.conductorGPerM, null);
  eq(b.source, 'bilinmiyor');
});

t('breakdown bozuk / eksik girdide çökmez', () => {
  /* null/undefined kablo listede YOK: HSchema.wireAwg zaten kablo nesnesi
     bekliyor ve wireMassPerM de onu korumasız çağırıyor. Bayrak eklerken
     fonksiyonun dayanıklılık sözleşmesi genişletilmedi — sınanmayan güvence
     vermek, veri uydurmakla aynı türden bir yanlıştır. */
  [{}, { partNumber: 42 }, { partNumber: 'M22759/16-22', awg: 'zzz' }, 'metin'].forEach((bad) => {
    const b = HMass.wireMassBreakdown(HSchema.createEmpty(), bad);
    ok(b && typeof b.assumed === 'boolean', 'çıktı üretilmedi: ' + JSON.stringify(bad));
  });
});

t('parça numarası çözülemeyen kablo VARSAYIM olarak işaretlenir', () => {
  const { s, w } = oneWire({ partNumber: 'BİLİNMEYEN-KABLO-99' });
  const m = HMass.wireMassPerM(s, w);
  ok(m.known, 'değer üretilmedi');
  eq(m.assumed, true, 'varsayım işaretlenmedi');
  ok(/varsayılan/.test(m.source), m.source);
});

/* ----- Koaksiyel: katalog "bilmiyorum" dediğinde varsayıma düşülmez -----
 * data/wirespec.js koaksiyellerde massGm'i BİLEREK null bırakıyor ("uydurulmadı").
 * RG-316 örgü ekran + dielektrik + kılıf taşır; aynı nominal AWG'de M22759/16
 * montaj telinden bambaşka ağırlıktadır. Oraya varsayılan tipin gramını koyup
 * "varsayıldı" demek, BAŞKA BİR NESNENİN değerini bu nesneninmiş gibi
 * raporlamaktır — `assumed` "makul varsayılan" diye okunur ve orada makul değildir. */

t('katalogda kütlesi olmayan tipte (koaksiyel) DEĞER ÜRETİLMEZ', () => {
  const { s, w } = oneWire({ partNumber: 'RG-316', awg: '' });
  /* Ön koşul: tip gerçekten çözülüyor ve katalog kütlesini bilmediğini söylüyor. */
  eq(HWireSpec.parsePartNumber('RG-316').typeId, 'RG-316', 'tip çözülemedi — test anlamsız');
  eq(HWireSpec.massPerMeter('RG-316', ''), null, 'katalog koaksiyel ağırlığı vermeye başlamış');
  const m = HMass.wireMassPerM(s, w);
  eq(m.known, false, 'katalog bilmiyorum derken değer üretildi');
  eq(m.assumed, false, 'uydurulan değere "varsayıldı" etiketi yapıştırıldı');
  eq(m.gPerM, null, 'bilinmeyen kütle sayıya çevrilmiş');
  ok(/RG-316/.test(m.source), 'hangi tipin kütlesinin bilinmediği yazılmıyor: ' + m.source);
});

t('koaksiyel SESSİZCE varsayılan tipin kütlesine düşmüyor', () => {
  /* Karşı sınama: known/assumed bayrakları doğru olsa bile sayı geri düşmüş
     olabilir. Değer varsayılan tipinkine EŞİT ÇIKMAMALI. */
  const coax = oneWire({ partNumber: 'RG-316', awg: '22' });
  const def = oneWire({ partNumber: '', awg: '22' });
  const dm = HMass.wireMassPerM(def.s, def.w);
  ok(dm.known && dm.assumed, 'varsayılan tip yolu çalışmıyor — sınama anlamsız');
  const cm = HMass.wireMassPerM(coax.s, coax.w);
  ok(cm.gPerM !== dm.gPerM, 'koaksiyel ' + HMass.DEFAULT_TYPE + ' kütlesine düşmüş: ' + cm.gPerM);
  eq(HMass.wireMass(coax.s, coax.w).known, false, 'kablo kütlesi bilinen sayıldı');
  eq(HMass.wireMass(coax.s, coax.w).grams, 0, 'bilinmeyen kütle grama çevrilmiş');
});

t('koaksiyelin ÇAPI hâlâ biliniyor (kütle ile çap yolu ayrı)', () => {
  /* Ayrımın kanıtı: katalog koaksiyelin AĞIRLIĞINI bilmiyor ama ÇAPINI biliyor
     (fixedOdMm). Kütle yolundaki kural çap yoluna taşınırsa bu test düşer. */
  const { s, w } = oneWire({ partNumber: 'RG-316', awg: '' });
  const od = HMass.wireOd(s, w);
  eq(od.known, true, 'koaksiyel çapı da bilinmiyor sayılmış');
  eq(od.assumed, false, 'gerçek katalog çapı varsayım işaretlendi');
  near(od.od, 2.49, 0.001, 'RG-316 dış çapı');
  /* Demet çapı hesabı bu kablodan hâlâ besleniyor. */
  ok(HMass.segmentSummary(s)[0].odMm >= 2.49, 'koaksiyel demet çapına girmedi');
});

t('koaksiyel BİLİNMEYEN kalem olarak sayılıyor, varsayım olarak değil', () => {
  const { s, w } = oneWire({ partNumber: 'RG-316', awg: '' });
  const m = HMass.projectMass(s);
  eq(m.wires, 0, 'bilinmeyen kablo kütlesi toplama girdi');
  eq(m.assumedWireCount, 0, 'koaksiyel varsayım sayıldı');
  eq(m.unknownWireCount, 1, 'koaksiyel bilinmeyen sayılmadı');
  ok(m.unknown.some((x) => /RG-316/.test(x)), 'bilinmeyen listesinde koaksiyel yok: ' + m.unknown.join(' | '));
  /* Kablonun kendisi bilinmiyor ama üstündeki kılıf hâlâ hesaplanabilir:
     kılıf kütlesi çaptan gelir, çap biliniyor. */
  w.sleeveType = 'convoluted';
  ok(HMass.projectMass(s).sleeving > 0, 'kılıf kütlesi de düştü — çap yolu bozulmuş');
});

t('koaksiyelde wireMassPerM ile wireMassBreakdown aynı kararı veriyor', () => {
  ['RG-316', 'RG-142', 'RG-178'].forEach((pn) => {
    const { s, w } = oneWire({ partNumber: pn, awg: '' });
    const perM = HMass.wireMassPerM(s, w);
    const b = HMass.wireMassBreakdown(s, w);
    eq(perM.known, false, pn + ' değer üretti');
    eq(b.totalGPerM, null, pn + ' breakdown değer üretti');
    eq(b.assumed, perM.assumed, pn + ' varsayım kararı ayrıştı');
    eq(b.assumed, false, pn + ' varsayım iddia etti');
    eq(b.assumedTypeId, null, pn + ' varsayım tipi yazılmış');
    eq(b.conductorGPerM, null, pn + ' iletken payı uydurulmuş');
  });
});

t('tanınmayan tipte VARSAYIM hakkı korunuyor (iki durum birleştirilmedi)', () => {
  /* "İkisi de bilinmiyor, sadeleştirelim" diyen biri bu testi düşürür:
     hiçbir bilgi yokken tipik montaj teli varsaymak meşrudur, katalog
     "bilmiyorum" derken başka bir telin değerini koymak değildir. */
  [{ partNumber: 'BİLİNMEYEN-KABLO-99', awg: '22' }, { partNumber: '', awg: '22' }].forEach((o) => {
    const { s, w } = oneWire(o);
    const m = HMass.wireMassPerM(s, w);
    eq(m.known, true, (o.partNumber || 'parça no yok') + ' için taban değer üretilmedi');
    eq(m.assumed, true, (o.partNumber || 'parça no yok') + ' varsayım işaretlenmedi');
    eq(HMass.wireMassBreakdown(s, w).assumed, true, 'breakdown ayrıştı');
  });
});

t('tablo dışı AWG kütlesi bilinmiyor kalır, sıfır değil', () => {
  const { s, w } = oneWire({ awg: '999', partNumber: '' });
  const m = HMass.wireMassPerM(s, w);
  eq(m.known, false);
  eq(m.gPerM, null, 'bilinmeyen kütle sayıya çevrilmiş');
});

/* ==================================================================== */
console.log('\n=== Elle girilen birim kütle (wire.massGPerM, g/m) ===');

/* Bu bölüm bir ÇIKMAZ SOKAĞIN kapandığını sınar: katalog koaksiyellerin birim
 * ağırlığını bilmediğini söylüyor (ve BİLEREK uydurmuyor), kullanıcının ise o
 * satırı kapatacak hiçbir alanı yoktu. Alan eklendi; buradaki testlerin yarısı
 * alanın ÇALIŞTIĞINI, diğer yarısı ise alan BOŞKEN eski üç durumlu davranışın
 * (değer / bilinmiyor / yok) hiç değişmediğini bekçiler. */

t('elle girilen değer katalog hesabının ÖNÜNE geçer', () => {
  const { s, w } = oneWire();                       // M22759/16 AWG22 -> 3.832 g/m
  near(HMass.wireCatalogMassPerM(s, w).gPerM, 3.832, 0.01, 'ön koşul: katalog değeri');
  w.massGPerM = 6.5;
  const m = HMass.wireMassPerM(s, w);
  eq(m.known, true, 'elle girilen değer bilinmiyor sayıldı');
  eq(m.gPerM, 6.5, 'katalog değeri kullanıcınınkini ezmiş');
  eq(m.assumed, false, 'kullanıcının ÖLÇÜMÜ varsayım diye işaretlendi');
  ok(/elle/.test(m.source), 'kütlenin nereden geldiği yazılmıyor: ' + m.source);
  /* Katalog kendi cevabını vermeye devam eder — denetçi "neyi eziyorsun"
     diyebilmek için ona muhtaçtır. */
  near(HMass.wireCatalogMassPerM(s, w).gPerM, 3.832, 0.01, 'katalog yolu ezilmiş');
  near(HMass.wireMass(s, w).grams, 6.5, 0.01, '1 m kabloda gram = g/m');
});

t('koaksiyelde girilen değer kalemi KAPATIR (çıkmaz sokak açıldı)', () => {
  const { s, w } = oneWire({ partNumber: 'RG-316', awg: '', lengthMm: 450 });
  /* Ön koşul: alan boşken kalem hâlâ bilinmiyor. */
  eq(HMass.projectMass(s).unknownWireCount, 1, 'ön koşul bozuk');
  w.massGPerM = 12.0;                               // ölçülmüş değer (g/m)
  const m = HMass.wireMassPerM(s, w);
  eq(m.known, true, 'girilen değerle bile bilinmiyor kaldı');
  eq(m.assumed, false, 'girilen değer varsayım sayıldı');
  eq(m.gPerM, 12.0);
  const pm = HMass.projectMass(s);
  eq(pm.unknownWireCount, 0, 'bilinmeyen kablo sayacı düşmedi');
  eq(pm.knownWireCount, 1);
  eq(pm.assumedWireCount, 0, 'ölçülen değer varsayım sayacına yazıldı');
  near(pm.wires, 12.0 * 0.45, 0.01, 'kütle toplama girmedi');
  ok(!pm.unknown.some((x) => /RG-316/.test(x)), 'kapatılan kalem hâlâ listede');
});

t('alan BOŞKEN üç durumlu davranış aynen çalışıyor (gerileme yakalayıcı)', () => {
  /* Alanın varlığı eski kararların HİÇBİRİNİ değiştirmemelidir:
       değer      -> M22759/16 hesaplanır
       bilinmiyor -> koaksiyel varsayıma düşmez
       yok        -> tanınmayan tip varsayılan tiple hesaplanır */
  const bos = oneWire();
  eq(bos.w.massGPerM, null, 'varsayılan null değil');
  near(HMass.wireMassPerM(bos.s, bos.w).gPerM, 3.832, 0.01, 'değer durumu bozuldu');
  eq(HMass.wireMassPerM(bos.s, bos.w).assumed, false);

  const coax = oneWire({ partNumber: 'RG-316', awg: '' });
  eq(HMass.wireMassPerM(coax.s, coax.w).known, false, 'bilinmiyor durumu bozuldu');
  eq(HMass.wireMassPerM(coax.s, coax.w).assumed, false, 'koaksiyel varsayıma düşürüldü');

  const yok = oneWire({ partNumber: 'BİLİNMEYEN-KABLO-99' });
  eq(HMass.wireMassPerM(yok.s, yok.w).known, true, 'yok durumu bozuldu');
  eq(HMass.wireMassPerM(yok.s, yok.w).assumed, true, 'varsayım hakkı kaybolmuş');

  /* ESKİ PROJE: alan dosyada HİÇ YOK (undefined) — null ile aynı davranmalı. */
  const eski = oneWire();
  delete eski.w.massGPerM;
  eq('massGPerM' in eski.w, false, 'kurulum bozuk');
  near(HMass.wireMassPerM(eski.s, eski.w).gPerM, 3.832, 0.01, 'eski proje kütlesi değişti');
});

t('negatif ve geçersiz değer BİLİNMİYOR sayılır, katalog yoluna düşülür', () => {
  /* Denetçi negatifi zaten reddeder; burada sınanan, elle düzenlenmiş ya da
     bozuk bir dosyanın modele negatif kütle sokamamasıdır. */
  [-5, 'on gram', NaN, Infinity, {}].forEach((bad) => {
    const { s, w } = oneWire();
    w.massGPerM = bad;
    const m = HMass.wireMassPerM(s, w);
    near(m.gPerM, 3.832, 0.01, JSON.stringify(bad) + ' için kataloga düşülmedi');
    eq(HMass.manualWireMassPerM(s, w).gPerM, null, JSON.stringify(bad) + ' değer sayıldı');
  });
  /* Koaksiyelde geçersiz değer kalemi KAPATMAZ: bozuk veri, veri değildir. */
  const c = oneWire({ partNumber: 'RG-316', awg: '' });
  c.w.massGPerM = -1;
  eq(HMass.wireMassPerM(c.s, c.w).known, false, 'negatif değerle kalem kapandı');
});

t('0 g/m geçerli bir DEĞERDİR (boş alandan farkı budur)', () => {
  /* massG ile aynı sözleşme: 0 bir iddiadır ("ağırlığı yok"), boş alan
     iddiasızdır. İkinci bir kural icat edilmedi. */
  const { s, w } = oneWire({ partNumber: 'RG-316', awg: '' });
  w.massGPerM = 0;
  const m = HMass.wireMassPerM(s, w);
  eq(m.known, true, '0 g/m bilinmiyor sayıldı');
  eq(m.gPerM, 0);
  const pm = HMass.projectMass(s);
  eq(pm.unknownWireCount, 0, '0 g/m girilen kablo hâlâ bilinmiyor');
  eq(pm.wires, 0);
});

t('metin biçimli sayı (elle düzenlenmiş dosya) okunur', () => {
  const { s, w } = oneWire({ partNumber: 'RG-316', awg: '' });
  w.massGPerM = '12.5';
  eq(HMass.wireMassPerM(s, w).gPerM, 12.5, 'JSON metni sayıya çevrilmedi');
});

t('wireMassPerM ile wireMassBreakdown elle girilen değerde de AYNI kararı verir', () => {
  /* İki yolun ayrışmaması bu paketin eski bir bekçiliğidir; yeni yol da aynı
     ölçüte bağlanmalıdır. */
  [{ partNumber: 'M22759/16-22', awg: '22' }, { partNumber: 'RG-316', awg: '' },
    { partNumber: 'BİLİNMEYEN-KABLO-99', awg: '22' }].forEach((o) => {
    const { s, w } = oneWire(o);
    w.massGPerM = 7.25;
    const perM = HMass.wireMassPerM(s, w);
    const b = HMass.wireMassBreakdown(s, w);
    eq(perM.gPerM, 7.25, o.partNumber + ' perM ayrıştı');
    eq(b.totalGPerM, 7.25, o.partNumber + ' breakdown ayrıştı');
    eq(b.assumed, perM.assumed, o.partNumber + ' varsayım kararı ayrıştı');
    eq(b.assumed, false, o.partNumber + ' ölçüm varsayım sayıldı');
    eq(b.assumedTypeId, null);
    /* AYRIM UYDURULMAZ: kullanıcı tek sayı girdi, iletken/yalıtım payını
       bilmiyoruz. Katalogun oranıyla bölmek ölçümü varsayımla karıştırırdı. */
    eq(b.conductorGPerM, null, o.partNumber + ' iletken payı uydurulmuş');
    eq(b.insulationGPerM, null, o.partNumber + ' yalıtım payı uydurulmuş');
    ok(/elle/.test(b.source), 'kütlenin kaynağı yazılmıyor: ' + b.source);
  });
});

t('elle girilen kütle ÇAP yolunu etkilemez (iki yol ayrı kalmalı)', () => {
  const { s, w } = oneWire({ partNumber: 'RG-316', awg: '' });
  const odBefore = HMass.wireOd(s, w);
  const segBefore = HMass.segmentSummary(s)[0];
  w.massGPerM = 99;
  const odAfter = HMass.wireOd(s, w);
  eq(odAfter.od, odBefore.od, 'kütle alanı çapı değiştirdi');
  eq(odAfter.known, odBefore.known);
  eq(odAfter.assumed, odBefore.assumed);
  eq(odAfter.source, odBefore.source);
  const segAfter = HMass.segmentSummary(s)[0];
  eq(segAfter.odMm, segBefore.odMm, 'demet çapı kütleden etkilendi');
  eq(segAfter.unknownOdCount, segBefore.unknownOdCount);
  /* Ama parça KÜTLESİ değişmeli — yoksa değer hiç kullanılmıyor demektir. */
  ok(segAfter.massPerMeter > segBefore.massPerMeter, 'parça kütlesi güncellenmedi');
  eq(segAfter.unknownMassCount, 0, 'parça bilinmeyen kütle sayacı düşmedi');
});

/* ----- Çok damarlı kablo: değer damara değil kabloya aittir -----
 * Tartılan şey çok damarlı kablonun TAMAMIDIR. 12 damarın her birine yazmak
 * toplamı 12 katına çıkarırdı ve her satır tek başına makul görünürdü. */

function cableWire(condCount, opts) {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4 });
  const cab = HSchema.addCable(s, { refDes: 'W1', conductorCount: condCount, awg: '22', partNumber: 'M27500-22TG2T14' });
  const ws = cab.conductors.map((cd, i) => HSchema.addWire(s, Object.assign({
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[i].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[i].id },
    cableId: cab.id, conductorId: cd.id, awg: '22', lengthMm: 1000
  }, opts || {})));
  return { s, cab, ws };
}

t('çok damarlı kablonun damarında elle giriş KABUL EDİLMEZ', () => {
  const { s, cab, ws } = cableWire(4);
  const pol = HMass.manualWireMassPerM(s, ws[0]);
  eq(pol.allowed, false, 'çok damarlı kabloda giriş açık kalmış');
  ok(pol.reason && pol.reason.length > 20, 'gerekçe yazılmamış: ' + pol.reason);
  ok(new RegExp(cab.refDes).test(pol.reason), 'gerekçe hangi kablo olduğunu söylemiyor');
});

t('çok damarlı kabloda girilen değer toplamı damar sayısıyla ÇARPMAZ', () => {
  const { s, ws } = cableWire(4);
  const before = HMass.projectMass(s).wires;
  ws.forEach((w) => { w.massGPerM = 45; });          // kablonun TAMAMININ ağırlığı
  const after = HMass.projectMass(s).wires;
  eq(after, before, 'damara yazılan değer hesaba katıldı — toplam katlandı');
  ws.forEach((w) => {
    eq(HMass.wireMassPerM(s, w).source !== 'elle girildi (g/m)', true, 'değer kullanıldı');
    eq(HMass.manualWireMassPerM(s, w).gPerM, null);
    /* Değer SİLİNMEZ: kullanıcının verisidir, denetçi yok sayıldığını yazar. */
    eq(w.massGPerM, 45, 'kullanıcının girdiği değer silinmiş');
    eq(HMass.manualWireMassPerM(s, w).present, true, 'girilmiş değer görünmüyor');
  });
});

t('tek damarlı kablo kaydında giriş KABUL EDİLİR', () => {
  /* Sınır: damar ile kablo aynı fiziksel nesneyse çift sayma riski yoktur. */
  const { s, ws } = cableWire(1);
  eq(HMass.manualWireMassPerM(s, ws[0]).allowed, true, 'tek damarlı kabloda giriş kapatılmış');
  ws[0].massGPerM = 8;
  eq(HMass.wireMassPerM(s, ws[0]).gPerM, 8);
});

t('kablo kaydı bulunamayan damar bağımsız sayılır', () => {
  /* Kopuk bağda modelin geri kalanı (AWG, renk, parça no) damarın kendi
     alanlarına düşer; kütlede farklı davranıp ölçümü çöpe atmak tutarsız
     olurdu. */
  const { s, ws } = cableWire(4);
  ws[0].cableId = 'olmayan_kablo';
  ws[0].massGPerM = 8;
  eq(HMass.manualWireMassPerM(s, ws[0]).allowed, true);
  eq(HMass.wireMassPerM(s, ws[0]).gPerM, 8);
});

t('bağımsız damarda (cableId yok) giriş her zaman açıktır', () => {
  const { s, w } = oneWire();
  eq(HMass.manualWireMassPerM(s, w).allowed, true);
});

t('elle girilen kütle katalog olmadan da çalışır', () => {
  /* Kullanıcının verisi data/wirespec.js'e muhtaç değildir; katalog
     yüklenmemişse bile okunmalıdır (script sırası eksik olan kurulum). */
  const { s, w } = oneWire({ partNumber: 'RG-316', awg: '' });
  w.massGPerM = 4.4;
  const spec = sandbox.HWireSpec;
  sandbox.HWireSpec = null;
  try {
    eq(HMass.wireMassPerM(s, w).gPerM, 4.4, 'katalogsuz ortamda kullanıcı verisi kayboldu');
    eq(HMass.wireMassBreakdown(s, w).totalGPerM, 4.4, 'breakdown katalogsuz ortamda ayrıştı');
  } finally { sandbox.HWireSpec = spec; }
});

/* ----- Bağ bekçisi: alanın GİRİLEBİLİR olduğu doğrulanır -----
 * Bu bölümün tamamı, kullanıcının değeri GİREBİLDİĞİ varsayımına dayanır.
 * Denetçideki alan silinir ya da adı yanlış yazılırsa buradaki hesapların
 * hepsi geçmeye devam eder, ekranda ise yine çıkmaz sokak olur — bu tam
 * olarak massui-test.js'in anlattığı "yetim modül" hatasıdır. Kaynak metnine
 * bakmak DOM kurmadan bu kopukluğu yakalar. */
t('denetçi kablo panelinde birim kütle alanı GERÇEKTEN bağlı', () => {
  const src = fs.readFileSync(path.join(R, 'ui', 'inspector.js'), 'utf8');
  ok(/massGPerM/.test(src), 'ui/inspector.js alanı hiç tanımıyor — giriş yolu yok');
  ok(/Birim Kütle \(g\/m\)/.test(src), 'alanın Türkçe etiketi yok');
  /* Alan yalnızca tanımlı olmasın, kablo panelinde ÇAĞRILSIN. */
  ok(/wireMassPerMField\(state, w\)/.test(src), 'alan kablo panelinde çağrılmıyor');
  /* Yazım hatası istisna fırlatmaz, sessizce undefined döner: kullanılan her
     HMass adı modülün dışa açtığı listede olmalı. */
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const used = new Set();
  let mm;
  const re = /HMass\.([A-Za-z_$][\w$]*)/g;
  while ((mm = re.exec(code))) used.add(mm[1]);
  ok(used.size > 0, 'denetçi HMass\'i hiç çağırmıyor');
  [...used].forEach((n) => ok(Object.keys(HMass).indexOf(n) >= 0, 'HMass.' + n + ' dışa açık değil'));
});

t('manualWireMassPerM bozuk / eksik girdide çökmez', () => {
  [null, undefined, 'metin', 42, {}, { massGPerM: 5 }, { cableId: 'x', massGPerM: 5 }].forEach((bad) => {
    const r = HMass.manualWireMassPerM(HSchema.createEmpty(), bad);
    ok(r && typeof r.allowed === 'boolean', 'çıktı üretilmedi: ' + JSON.stringify(bad));
  });
  [null, undefined, 'metin', 42].forEach((badState) => {
    const r = HMass.manualWireMassPerM(badState, { cableId: 'x', massGPerM: 5 });
    ok(r && typeof r.allowed === 'boolean', 'bozuk durumda çıktı üretilmedi');
  });
});

/* ==================================================================== */
console.log('\n=== Proje kütle dökümü: bilinmeyen sıfır sayılmaz ===');

t('kütlesi tanımsız konektör toplama katkı vermez ama sayılır', () => {
  const { s } = oneWire();
  const m = HMass.projectMass(s);
  near(m.wires, 3.83, 0.02, 'kablo kütlesi');
  eq(m.connectors, 0, 'tanımsız konektör kütlesi toplama girdi');
  ok(m.unknownCount >= 2, 'bilinmeyen konektör sayılmadı: ' + m.unknownCount);
  ok(m.unknown.some((x) => /Konektör/.test(x)), 'bilinmeyen listesinde konektör yok');
  near(m.total, m.wires, 0.001, 'toplam yalnız bilinenlerden oluşmalı');
});

t('massG tanımlandığında toplama girer', () => {
  const { s, a, b } = oneWire();
  a.massG = 12.5;
  b.massG = 12.5;
  const m = HMass.projectMass(s);
  near(m.connectors, 25, 0.001);
  near(m.total, m.wires + 25, 0.01);
  ok(!m.unknown.some((x) => /Konektör gövde/.test(x)), 'kütlesi girilmiş konektör bilinmiyor sayıldı');
});

t('geçersiz massG değeri bilinmiyor sayılır (sıfır değil)', () => {
  const { s, a } = oneWire();
  a.massG = 'yirmi gram';
  eq(HMass.massGOf(a), null);
  const m = HMass.projectMass(s);
  eq(m.connectors, 0);
  ok(m.unknownCount > 0);
});

t('massG = 0 geçerli bir değerdir', () => {
  const { s, a, b } = oneWire();
  a.massG = 0; b.massG = 0;
  eq(HMass.massGOf(a), 0);
  const m = HMass.projectMass(s);
  ok(!m.unknown.some((x) => /Konektör gövde/.test(x)), '0 g bilinmiyor sayıldı');
});

t('kontak / terminal / eleman kütleleri ayrı kalemdir', () => {
  const { s, a } = oneWire();
  HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  const m = HMass.projectMass(s);
  ok(m.unknown.some((x) => /Kontak/.test(x)), 'kontak kalemi yok');
  ok(m.unknown.some((x) => /Terminal/.test(x)), 'terminal kalemi yok');
  eq(m.terminals, 0);
  /* Kontak kütlesi girilirse toplama girer */
  HSchema.signalPins(a)[0].massG = 0.4;
  near(HMass.projectMass(s).contacts, 0.4, 0.001);
});

t('döküm kalemlerinin toplamı toplam kütleye eşit', () => {
  const m = HMass.projectMass(HDemo.build());
  const sum = HMass.BUCKETS.reduce((acc, b) => acc + m[b], 0);
  near(sum, m.total, 0.05, 'kalem toplamı');
});

t('özet metni bilinen kütle ve bilinmeyen adedini birlikte verir', () => {
  const m = HMass.projectMass(HDemo.build());
  const txt = HMass.summaryText(m);
  ok(/Bilinen kütle/.test(txt), txt);
  ok(/bilinmiyor/.test(txt), txt);
});

t('boş projede kütle sıfır, bilinmeyen yok, çökmez', () => {
  const m = HMass.projectMass(HSchema.createEmpty());
  eq(m.total, 0);
  eq(m.unknownCount, 0);
  eq(m.wireCount, 0);
});

t('bozuk / eksik durum nesnesinde çökmez', () => {
  [null, undefined, {}, { wires: null }, { wires: [null, {}] }, 'metin', 42].forEach((bad) => {
    const m = HMass.projectMass(bad);
    ok(m && typeof m.total === 'number', 'çıktı üretilmedi: ' + JSON.stringify(bad));
  });
  ok(Array.isArray(HMass.segmentSummary(null)));
  ok(HMass.report(null).mass.total === 0);
});

t('bozuk konektör / kablo kaydında kütle hesabı çökmez', () => {
  const { s, a } = oneWire();
  a.pins = 'bozuk';
  s.connectors.push(null);
  s.wires.push({ id: 'w9', endA: null, endB: null });
  s.terminals = null;
  const m = HMass.projectMass(s);
  ok(m.total >= 0, 'kütle üretilemedi');
  ok(Array.isArray(HMass.segmentSummary(s)), 'parça özeti üretilemedi');
});

/* ==================================================================== */
console.log('\n=== Demet çapı ===');

t('tek kabloda demet çapı kablonun çapıdır', () => {
  eq(HMass.bundleODFromDiameters([2.49]), 2.49);
});

t('eşit çaplı 2–7 kabloda kesin paketleme oranı kullanılır', () => {
  /* 4 eşit daire: dış çap = 2.414 × d (kesin geometri) */
  near(HMass.bundleODFromDiameters([1.14, 1.14, 1.14, 1.14]), 2.75, 0.01);
  const info = HMass.bundleODInfo([1.14, 1.14]);
  near(info.odMm, 2.28, 0.01, '2 eşit daire');
  ok(/kesin daire paketleme/.test(info.method), info.method);
});

t('karışık çaplarda alan / doluluk yöntemi kullanılır', () => {
  const info = HMass.bundleODInfo([1.14, 1.75, 2.64]);
  ok(/doluluk faktörü/.test(info.method), info.method);
  eq(info.packing, HMass.PACKING);
    /* Alan kestirimi 4.18 mm olsa da 2.64 + 1.75 = 4.39 mm olan iki
       daireyi daha küçük çembere sığdırmak geometrik olarak olanaksızdır. */
    near(info.odMm, 4.39, 0.01);
});

t('doluluk faktörü ayarlanabilir ve çapı değiştirir', () => {
  const tight = HMass.bundleODInfo([1.14, 1.75, 2.64], { packing: 0.75 });
  const loose = HMass.bundleODInfo([1.14, 1.75, 2.64], { packing: 0.55 });
  eq(tight.packing, 0.75);
  ok(tight.odMm < loose.odMm, 'daha yüksek doluluk daha ince demet vermeli');
  /* Geçersiz değer varsayılana döner */
  eq(HMass.bundleODInfo([1.14, 1.75], { packing: 0 }).packing, HMass.PACKING);
  eq(HMass.bundleODInfo([1.14, 1.75], { packing: 9 }).packing, HMass.PACKING);
});

t('kablo sayısı arttıkça çap artar', () => {
  let prev = 0;
  [1, 2, 3, 5, 9, 20].forEach((n) => {
    const od = HMass.bundleODFromDiameters(new Array(n).fill(1.14));
    ok(od > prev, n + ' kabloda çap artmadı');
    prev = od;
  });
});

t('boş demet sıfır çap, bozuk değerler yok sayılır', () => {
  eq(HMass.bundleODFromDiameters([]), 0);
  eq(HMass.bundleODFromDiameters(null), 0);
  eq(HMass.bundleODFromDiameters([0, -3, null, 'x']), 0);
  eq(HMass.bundleODFromDiameters([0, 2.49, null]), 2.49);
});

t('kaplama demet çapına eklenir', () => {
  const bare = HMass.bundleODInfo([1.14, 1.14, 1.14, 1.14]);
  const shrunk = HMass.bundleODInfo([1.14, 1.14, 1.14, 1.14], { cover: 'heatshrink' });
  near(shrunk.coverMm, HWireSpec.sleeveGrowthMm('heatshrink'), 0.001);
  near(shrunk.odMm - bare.odMm, shrunk.coverMm, 0.01, 'kaplama çapa eklenmedi');
  /* Bilinmeyen kaplama çapı büyütmez */
  eq(HMass.bundleODInfo([1.14], { cover: 'yok-böyle-kılıf' }).coverMm, 0);
  eq(HMass.coverGrowth('none'), 0);
});

t('kılıf ölçüsü hesaplanan çaptan küçük olamaz', () => {
  [1.2, 3.4, 7.8, 15.2, 24].forEach((od) => {
    const sz = HMass.sleeveSizeFor(od);
    if (sz != null) ok(sz >= od, od + ' mm çap için ' + sz + ' mm kılıf önerildi');
  });
  eq(HMass.sleeveSizeFor(500), null, 'ölçü dışı çapa öneri verildi');
});

/* ==================================================================== */
console.log('\n=== Demet parçası özeti ===');

t('her parça için çap, kütle ve belirsizlik sayıları döner', () => {
  const segs = HMass.segmentSummary(HDemo.build());
  ok(segs.length > 0, 'parça yok');
  segs.forEach((s) => {
    ok(s.odMm > 0, s.from + '→' + s.to + ' çapı sıfır');
    ok(s.coreOdMm > 0 && s.coreOdMm <= s.odMm, 'çekirdek çapı tutarsız');
    ok(typeof s.unknownMassCount === 'number', 'bilinmeyen kütle sayacı yok');
    ok(s.odMethod && s.odMethod.length > 3, 'çap yöntemi yazılmamış');
  });
});

t('parça kılıfı çapı ve kütleyi artırır', () => {
  const { s, w } = oneWire();
  const before = HMass.segmentSummary(s)[0];
  w.sleeveType = 'convoluted';
  const after = HMass.segmentSummary(s)[0];
  ok(after.odMm > before.odMm, 'kaplama çapı artırmadı');
  ok(after.massPerMeter > before.massPerMeter, 'kaplama kütlesi eklenmedi');
  eq(after.coverType, 'convoluted');
  eq(after.coverSource, 'kablo');
});

t('kablo kılıfı proje kütlesine giriyor (önceden hep sıfırdı)', () => {
  const { s, w } = oneWire();
  eq(HMass.projectMass(s).sleeving, 0);
  w.sleeveType = 'convoluted';
  ok(HMass.projectMass(s).sleeving > 0, 'kılıf kütlesi sıfır kaldı');
});

t('Ø8 mm dört damarlı gövde ölçüsü bir kez sayılır; veri yoksa kılıf önerilmez', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { pinCount: 4 });
  const b = HSchema.addConnector(s, { pinCount: 4 });
  const body = HSchema.addCable(s, { conductorCount: 4, type: 'multicore', odMm: 8 });
  body.conductors.forEach((cond, i) => HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[i].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[i].id },
    cableId: body.id, conductorId: cond.id, lengthMm: 1000
  }));
  const row = () => HMass.segmentSummary(s)[0];
  eq(row().count, 4);
  eq(row().coreOdMm, 8);
  eq(row().sleeveSize, 10);
  eq(HMass.bundleODReport(s, s.wires).count, 1);
  body.odMm = 0;
  eq(row().coreOdMm, null);
  eq(row().odMm, null);
  eq(row().sleeveSize, null);
  eq(row().unknownOdCount, 1);
  eq(HMass.report(s).unknownOdSegments, 1);
});

t('100 mm doğrudan ve ara güzergâh kılıfı kendi fiziksel boyuyla bir kez hesaplanır', () => {
  [false, true].forEach(indirect => {
    const { s, w } = oneWire();
    w.lengthMm = 500;
    if (indirect) w.route = [HSchema.addNode(s, { type: 'breakout' }).id];
    HSchema.syncSegments(s);
    const path = HSchema.wireSegmentPath(s, w);
    Object.assign(path[0].segment, { sleeveType: 'braid', sleevePartNumber: 'QA-BRAID', lengthMm: 100 });
    if (indirect) path[1].segment.lengthMm = 400;
    const row = HMass.segmentSummary(s).find(segment => segment.coverType === 'braid');
    eq(row.lengthMm, 100);
    const expected = HWireSpec.sleeveMassPerMeter('braid', HMass.wireOd(s, w).od) * 0.1;
    eq(HMass.projectMass(s).sleeving, Math.round(expected * 100) / 100);
    path[0].segment.lengthMm = 0;
    eq(HMass.projectMass(s).sleeving, 0);
    ok(HMass.projectMass(s).unknownItems.some(item => item.kind === 'sleeving'));
  });
});

t('birleşik rapor arayüzün ihtiyacı olan alanları veriyor', () => {
  const rep = HMass.report(HDemo.build());
  ok(rep.mass && rep.segments && rep.buckets, 'alanlar eksik');
  eq(rep.buckets.length, HMass.BUCKETS.length);
  ok(rep.buckets.every((b) => b.tr && b.tr.length > 2), 'kalem adları Türkçe değil');
  ok(rep.maxOdMm > 0, 'azami demet çapı yok');
  ok(rep.note.length > 20, 'yöntem notu yok');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' başarılı, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);
