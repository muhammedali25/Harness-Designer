/* Kavite ↔ kontak boyutu ve kütle / demet çapı testleri
 *
 * Kapsam
 *   data/inserts.js  — kavite boyutu sorguları (bilinen / bilinmeyen ayrımı)
 *   core/drc.js      — cavity-contact-size-mismatch, cavity-size-capacity
 *   ui/faces.js      — yüz diyagramına işlenen kavite boyutu katmanı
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
  const m = /^([a-zA-Z]*)(?:\.([\w-]+))?(?:\[([\w-]+)\])?$/.exec(sel.trim());
  if (!m) return false;
  const [, tag, cls, attr] = m;
  if (tag && node.tagName !== tag) return false;
  if (cls && String(node.attrs['class'] || '').split(/\s+/).indexOf(cls) < 0) return false;
  if (attr && node.attrs[attr] == null) return false;
  return true;
}

function makeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    attrs: {},
    style: {},
    textContent: '',
    parentNode: null,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    addEventListener() { },
    removeEventListener() { },
    all() {
      const out = [];
      this.children.forEach((c) => { out.push(c); c.all().forEach((x) => out.push(x)); });
      return out;
    },
    querySelectorAll(sel) { return this.all().filter((n) => matches(n, sel)); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  };
  Object.defineProperty(node, 'className', {
    get() { return this.attrs['class'] || ''; },
    set(v) { this.attrs['class'] = String(v); }
  });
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
console.log('\n=== Kavite boyutu: bilinen durumlar ===');

t('tek boyutlu düzende her kavite o boyutu kabul eder', () => {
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

t('kavite haritası olan düzende kavite bazında boyut döner', () => {
  const sig = HInserts.cavitySize('dsub', 'DB-13W3', '4');
  ok(sig.known, sig.reason);
  eq(sig.size, '20');
  eq(sig.source, 'kavite haritası');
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
console.log('\n=== Kavite boyutu: BİLİNMEYEN durumlar (karar verilmez) ===');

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

t('karışık düzende haritada olmayan kavite bilinmiyor kalır', () => {
  const r = HInserts.cavitySize('dsub', 'DB-13W3', '12');  // haritada yok
  eq(r.known, false);
  ok(r.size === null);
});

t('özel (koaksiyel / güç) kavitede boyut kararı verilmez', () => {
  const r = HInserts.cavitySize('dsub', 'DB-13W3', 'A2');
  eq(r.known, false);
  ok(/özel kavite/.test(r.reason), r.reason);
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
  /* 'özel' kavitesi olan düzende bilinmeyen boyut için karar verilmez */
  eq(HInserts.acceptsSize('dsub', 'DB-13W3', '8'), null);
});

/* ==================================================================== */
console.log('\n=== Düzen eşleştirme (yanlış eşleşme koruması) ===');

t('kabuk boyutu tutmayan düzen tek aday olsa bile seçilmez', () => {
  /* Kabuk 13, 6 kavite: 6 kaviteli tek kayıt 9-35 (kabuk 9) — eşleşmemeli.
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
console.log('\n=== DRC: kavite ↔ kontak boyutu ===');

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

t('kavite boyutu bilinmeyen konektörde HİÇ bulgu üretilmez', () => {
  /* Nano-D: kavite sayısı bilinir, kontak boyutu bilinmez */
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
  /* Kombine-D: 10 adet #20 kavite var, 12 pine #20 yazılırsa aşım. */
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
console.log('\n=== Yüz diyagramı kavite boyutu katmanı ===');

function renderFaces(state) {
  const container = makeNode('div');
  HFaces.init({ container: container, getState: () => state, onChange: () => { } });
  HFaces.render();
  return container;
}

t('tek boyutlu düzende kaviteler yazıyla kalabalıklaştırılmaz', () => {
  /* Boyut kartın altında bir kez verilir; her kaviteye aynı yazı basılmaz. */
  const { s } = mixedD38999();
  const box = renderFaces(s);
  eq(box.querySelectorAll('.fc-cav-size').length, 0, 'gereksiz boyut yazısı basıldı');
  eq(box.querySelectorAll('.fc-cav-bad').length, 0);
});

t('karışık boyutlu düzende her bilinen kaviteye boyut yazılır', () => {
  /* Kombine-D: 1–10 kavitesi #20, A1–A3 özel (bilinmiyor) */
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 13 });
  c.insertFamily = 'dsub';
  c.insertCode = 'DB-13W3';
  const box = renderFaces(s);
  const labels = box.querySelectorAll('.fc-cav-size');
  eq(labels.length, 10, 'boyut yazısı adedi (yalnız haritada olan kaviteler)');
  ok(labels.every((n) => n.textContent === '20'), 'boyut yazısı yanlış');
});

t('boyut yazısı kavitenin İÇİNE konur (komşu kaviteye binmez)', () => {
  const { s, c } = mixedD38999();
  HSchema.signalPins(c)[0].contactSize = '16';
  const box = renderFaces(s);
  const g = box.querySelectorAll('.fc-cav-bad')[0];
  const circle = g.querySelector('.fc-contact');
  const txt = g.querySelector('.fc-cav-size');
  const cy = parseFloat(circle.getAttribute('cy'));
  const r = parseFloat(circle.getAttribute('r'));
  const y = parseFloat(txt.getAttribute('y'));
  ok(y > cy && y < cy + r, 'boyut yazısı kavitenin dışına düştü: y=' + y + ' cy=' + cy + ' r=' + r);
});

t('uyumsuz kavite göze çarpacak biçimde işaretlenir', () => {
  const { s, c } = mixedD38999();
  HSchema.signalPins(c)[0].contactSize = '16';
  const box = renderFaces(s);
  eq(box.querySelectorAll('.fc-cav-bad').length, 1, 'kırmızı işaretlenen kavite sayısı');
  /* Uyumsuz kavitede PİNDE YAZILI boyut gösterilir */
  const labels = box.querySelectorAll('.fc-cav-size');
  eq(labels.length, 1, 'yalnız uyumsuz kavitede yazı olmalı');
  eq(labels[0].textContent, '16');
});

t('boyut bilinmiyorsa diyagrama hiçbir şey yazılmaz', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 25 });
  c.insertFamily = 'nanod';
  HSchema.signalPins(c).forEach((p) => { p.contactSize = '16'; });
  const box = renderFaces(s);
  eq(box.querySelectorAll('.fc-cav-size').length, 0, 'bilinmeyen boyut yazılmış');
  eq(box.querySelectorAll('.fc-cav-bad').length, 0, 'bilinmeyen boyutta kavite kırmızı');
});

t('örnek proje yüz sayfası uyumsuz kavite göstermiyor', () => {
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
});

t('parça numarası çözülemeyen kablo VARSAYIM olarak işaretlenir', () => {
  const { s, w } = oneWire({ partNumber: 'BİLİNMEYEN-KABLO-99' });
  const m = HMass.wireMassPerM(s, w);
  ok(m.known, 'değer üretilmedi');
  eq(m.assumed, true, 'varsayım işaretlenmedi');
  ok(/varsayılan/.test(m.source), m.source);
});

t('tablo dışı AWG kütlesi bilinmiyor kalır, sıfır değil', () => {
  const { s, w } = oneWire({ awg: '999', partNumber: '' });
  const m = HMass.wireMassPerM(s, w);
  eq(m.known, false);
  eq(m.gPerM, null, 'bilinmeyen kütle sayıya çevrilmiş');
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
  /* Σ alan / k -> çap;  elle: alanlar 1.0207+2.4053+5.4739=8.8999 mm²
   * 8.8999 / 0.65 = 13.6922 mm² -> d = 2√(A/π) = 4.18 mm */
  near(info.odMm, 4.18, 0.02);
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
