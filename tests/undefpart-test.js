/* TANIMSIZ PARÇA — kütüphaneye eklenmemiş / parça numarası girilmemiş kalem
 *
 * Bu paket üç ayrı yerde aynı gerçeğin söylendiğini bekçiler:
 *
 *   1. Kural Denetimi (core/drc.js)
 *        library-link-missing : konektör kütüphane kaydına bağlı değil
 *        part-number-missing  : sipariş kaleminin parça numarası boş
 *   2. Malzeme Listesi ekranı (ui/bom.js) — satır işaretli, sayaç görünür
 *   3. CSV çıktısı (ui/bom.js toCsv) — işaret Excel'e KULLANICIYLA GELİR
 *
 * PAKETİN ASIL İŞİ ÜÇ ŞEYİ KORUMAKTIR:
 *
 *   (a) İKİ EKSİK KARIŞMASIN. "Kütüphane kaydı yok" ile "parça numarası yok"
 *       birbirinden bağımsızdır: kullanıcı elle bir P/N yazıp parçayı
 *       kütüphaneye hiç eklememiş olabilir (meşru), ya da kaydı seçmiş ama
 *       numarayı boş bırakmış olabilir. İkisi tek bulguya yığılırsa kullanıcı
 *       hangi eksiği kapatacağını bilemez.
 *
 *   (b) PDF KAPISI KİLİTLENMESİN. core/exportgate.js 'error' seviyesini ENGEL
 *       sayar. Bu kurallar error olsaydı, parça seçimi henüz yapılmamış HER
 *       yarım tasarım hiç PDF üretemezdi. Aşağıda kapının gerçekten açık
 *       kaldığı HExportGate.check ile KANITLANIR — kural tanımına bakmakla
 *       değil.
 *
 *   (c) EKRANDAKİ İŞARET DOSYAYA GİRSİN. Ekrandaki rozet Excel'e taşınınca
 *       kaybolur; kütle uyarısı ve Cirris BETA afişi tam bu gerekçeyle CSV'nin
 *       İÇİNE yazılıyor. Aynı ölçüt burada da sınanır. Ondalık ayraç
 *       davranışının (esc: Türkçe Excel sözleşmesi) bozulmadığı ayrıca
 *       doğrulanır — yeni sütun eski davranışı kaydırmamalıdır.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const BOM_SRC = fs.readFileSync(path.join(R, 'ui', 'bom.js'), 'utf8');

/* ================= Sahte DOM =================
 * Deseni tests/massui-test.js'ten alınmıştır; tek farkı `document.head`in
 * gerçekten var olmasıdır — ui/bom.js tanımsız satır biçimini oraya enjekte
 * ediyor ve enjeksiyonun çalıştığı sınanmalıdır. */

function makeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    attrs: {},
    style: {},
    title: '',
    value: '',
    id: '',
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
    /* Desteklenen biçimler: 'tag', '.cls', 'tag.cls' */
    querySelectorAll(sel) {
      const m = /^([a-zA-Z0-9]*)(?:\.([\w-]+))?$/.exec(String(sel).trim());
      if (!m) return [];
      const [, tag2, cls] = m;
      return this.all().filter((n) => {
        if (tag2 && n.tagName !== tag2) return false;
        if (cls && String(n.attrs['class'] || '').split(/\s+/).indexOf(cls) < 0) return false;
        return true;
      });
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  };
  Object.defineProperty(node, 'className', {
    get() { return this.attrs['class'] || ''; },
    set(v) { this.attrs['class'] = String(v); }
  });
  Object.defineProperty(node, 'innerHTML', {
    get() { return ''; },
    set(v) { if (String(v) === '') this.children = []; }
  });
  return node;
}

function deepText(node) {
  let s = node.textContent || '';
  node.children.forEach((c) => { s += ' ' + deepText(c); });
  return s;
}

const head = makeNode('head');
const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  document: {
    createElement: (tag) => makeNode(tag),
    createElementNS: (ns, tag) => makeNode(tag),
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => { },
    head: head,
    body: makeNode('body')
  },
  addEventListener: () => { },
  setTimeout, clearTimeout,
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

/* render/symbols.js BİLEREK YÜKLENMİYOR: bu paketin konusu parça tanımı, çizim
   sembolü değil. Yüklenmediğinde de aşağıdaki modüllerin hepsi çalışıyor —
   bağımlılığı olmayan bir dosyayı yüklemek, o dosya başka bir çalışmada
   kırıldığında bu paketi de yalancı biçimde kırardı. */
['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/wirerules.js', 'core/cutlength.js', 'core/numbering.js', 'render/face.js',
  'data/library.js', 'data/wirespec.js', 'data/inserts.js', 'data/cables.js',
  'core/migrate.js', 'data/teststd.js', 'core/derive.js', 'core/drc.js', 'core/exportgate.js',
  'core/mass.js', 'core/demo.js', 'ui/bom.js'].forEach(load);

const { HSchema, HDrc, HDerive, HBom, HExportGate, HDemo, HLibrary } = sandbox;
// Yalnız bu izole test VM'inde, onaylanmış kurum kaydı senaryosu.
HLibrary.BUILTIN.find(r => r.id === 'd38999-3-plug').verified = true;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const LIB = 'library-link-missing';
const PN = 'part-number-missing';

function ids(state, ruleId) {
  return HDrc.check(state).findings.filter((f) => f.ruleId === ruleId);
}

/* Tek konektörlü, kablosuz en küçük proje. Kablo yok çünkü bu kuralların
   kablolarla hiçbir ilgisi yoktur; kablo eklemek gürültü katardı. */
function oneConn(opts) {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, Object.assign({ refDes: 'J1', pinCount: 2 }, opts || {}));
  return { s: s, c: c };
}

function renderBom(state) {
  const container = makeNode('div');
  HBom.init({ container: container, getState: () => state, onChange: () => { }, onEdit: () => { } });
  HBom.render();
  return container;
}

/* ==================================================================== */
console.log('\n=== 1. Kural tanımları ve mevcut kuralların korunması ===');

/* Bu liste kuralların EKLENMEDEN ÖNCEKİ halidir. Yeni kural eklerken eski bir
   kimliğin sessizce silinmesi / yeniden adlandırılması, o kuralı kullanan
   exportgate ve cirris kapılarını da sessizce boşa düşürür. */
const EXISTING_RULES = ['pin-multi-wire', 'pin-unused', 'wire-dangling-end', 'wire-duplicate',
  'wire-self-loop', 'net-power-ground-short', 'contact-awg-mismatch', 'contact-size-missing',
  'contact-pn-missing', 'cavity-contact-size-mismatch', 'cavity-size-capacity',
  'current-over-awg', 'current-over-contact', 'net-voltage-conflict', 'wire-voltage-over-cable',
  'net-awg-mismatch', 'splice-current-imbalance', 'shield-not-terminated', 'shell-pin-no-shell',
  'net-power-to-ground-point', 'net-multiple-ground-points',
  'sealing-plug-missing', 'pin-label-duplicate', 'refdes-duplicate', 'backshell-missing',
  'entity-unconnected', 'harness-split', 'splice-underused', 'length-missing',
  'length-inconsistent', 'net-no-access-point', 'net-single-access-point',
  'net-behind-component', 'shield-no-test-access', 'test-point-unnamed'];

t('mevcut kuralların tamamı yerinde (regresyon)', () => {
  const now = HDrc.RULES.map((r) => r.id);
  EXISTING_RULES.forEach((id) => ok(now.indexOf(id) >= 0, id + ' kuralı kaybolmuş'));
  ok(now.includes('catalog-reference-review'), 'eski katalog referanslarını inceleme kuralı eksik');
  ok(now.includes('wire-voltage-unrated'), 'değerlendirilemeyen yalıtım kuralı eksik');
  eq(HDrc.RULES.length, EXISTING_RULES.length + 4,
    'kural sayısı beklenenden farklı (eski ' + EXISTING_RULES.length + ' + 4 yeni)');
  eq(new Set(now).size, now.length, 'yinelenen kural kimliği');
  ok(HDrc.ruleById('cavity-overflow').retired && !now.includes('cavity-overflow'), 'eski kimlik korunmalı, kural çalıştırılmamalı');
});

t('iki yeni kural tanımlı, Türkçe adı ve bilinen kategorisi var', () => {
  [LIB, PN].forEach((id) => {
    const r = HDrc.ruleById(id);
    ok(r, id + ' tanımlı değil');
    ok(r.tr && r.tr.length > 10, id + ' Türkçe açıklaması yok');
    ok(HDrc.CATEGORIES.some((c) => c.id === r.category), id + ' bilinmeyen kategori: ' + r.category);
    ok(HDrc.categoryLabel(r.category), id + ' kategori etiketi yok');
  });
});

t('kütüphane / parça tanımı kategorisi listede', () => {
  ok(HDrc.CATEGORIES.some((c) => c.id === 'library'), 'kategori eklenmemiş');
});

t('SEVERITY error DEĞİL (PDF kapısı kilitlenmesin)', () => {
  [LIB, PN].forEach((id) => {
    const sev = HDrc.ruleById(id).severity;
    ok(sev !== 'error', id + ' error seviyesinde — her yarım tasarım PDF üretemez olur');
    ok(['warning', 'info'].indexOf(sev) >= 0, id + ' geçersiz severity: ' + sev);
  });
});

/* ==================================================================== */
console.log('\n=== 2. Kütüphane bağı: var / yok ===');

t('çözülemeyen kayıt bağlantısı tek başına işaretlenir', () => {
  const { s, c } = oneConn({ partNumber:'ÖZEL-PN-1' });
  c.libraryId = 'bulunamayan-eski-kayit';
  const f = ids(s, LIB);
  eq(f.length, 1);
  eq(f[0].refDes, 'J1');
  eq(f[0].entity.kind, 'connector');
  eq(f[0].evidence.value, c.libraryId);
});

t('libraryId varken bulgu ÜRETİLMİYOR', () => {
  const { s, c } = oneConn();
  HLibrary.applyToConnector(c, HLibrary.findById('d38999-3-plug'));
  ok(String(c.libraryId || '').trim(), 'kütüphane kaydı uygulanamadı — test anlamsız');
  eq(ids(s, LIB).length, 0, 'bağlı konektörde yanlış alarm');
});

t('örnek projede (tüm konektörler kütüphaneden) yanlış alarm yok', () => {
  const f = ids(HDemo.build(), LIB);
  eq(f.length, 0, 'yanlış alarm: ' + f.map((x) => x.message).join(' | '));
});

t('kütüphane bağı YALNIZCA konektörde aranır', () => {
  /* Terminal, düğüm ve elemanın şemada libraryId alanı yoktur; onlar için
     "kütüphaneye ekle" demek olmayan bir alanı istemek olurdu. */
  const s = HSchema.createEmpty();
  HSchema.addTerminal(s, { refDes: 'E1', partNumber: 'X' });
  HSchema.addNode(s, { type: 'splice', refDes: 'SP1', partNumber: 'X' });
  HSchema.addComponent(s, { type: 'diode', refDes: 'D1', partNumber: 'X' });
  eq(ids(s, LIB).length, 0, 'konektör olmayan varlıkta kütüphane bulgusu çıktı');
});

/* ==================================================================== */
console.log('\n=== 3. Parça numarası: AYRI bir eksiklik ===');

t('P/N boşken AYRI bir bulgu üretiliyor', () => {
  const { s, c } = oneConn();
  HLibrary.applyToConnector(c, Object.assign({}, HLibrary.findById('d38999-3-plug'), {verified:true}));
  c.partNumber = '';
  eq(ids(s, LIB).length, 0, 'kütüphane bağlıyken kütüphane bulgusu çıktı');
  const f = ids(s, PN);
  ok(f.length >= 1, 'parça numarası bulgusu üretilmedi');
  eq(f[0].refDes, 'J1');
});

t('elle girilmiş P/N tek başına kütüphane uyarısı üretmez', () => {
  const { s } = oneConn({ partNumber: 'ÖZEL-PN-1' });
  eq(ids(s, LIB).length, 0);
  eq(ids(s, PN).length, 0);
});

t('bağ ve P/N birlikte eksikse tek parça tanımı bulgusu çıkar', () => {
  const { s } = oneConn();
  eq(ids(s, LIB).length, 0);
  eq(ids(s, PN).length, 1);
  eq(HDrc.check(s).checks.find(check => check.ruleId === LIB).status, 'unevaluated');
});

t('terminal / ek noktası / hat üstü eleman kapsamda', () => {
  const s = HSchema.createEmpty();
  HSchema.addTerminal(s, { refDes: 'E1' });
  HSchema.addNode(s, { type: 'splice', refDes: 'SP1' });
  HSchema.addComponent(s, { type: 'diode', refDes: 'D1' });
  const refs = ids(s, PN).map((f) => f.refDes).sort();
  eq(refs.join(','), 'D1,E1,SP1', 'kapsam eksik: ' + refs.join(','));
});

t('dallanma ve topraklama noktası kapsam DIŞI (sipariş kalemi değil)', () => {
  const s = HSchema.createEmpty();
  HSchema.addNode(s, { type: 'breakout', refDes: 'BP1' });
  HSchema.addNode(s, { type: 'ground', refDes: 'GND1' });
  eq(ids(s, PN).length, 0, 'BOM satırı üretmeyen düğüm için bulgu çıktı');
});

t('aksesuarlar kapsamda ve konektör başına TEK bulguda toplanıyor', () => {
  const { s, c } = oneConn({ partNumber: 'PN-1' });
  HLibrary.applyToConnector(c, Object.assign({}, HLibrary.findById('d38999-3-plug'), {verified:true}));
  c.partNumber = 'PN-1';
  c.accessories.backshell.type = 'straight';
  c.accessories.backshell.partNumber = '';
  c.accessories.dustCover.present = true;
  c.accessories.dustCover.partNumber = '';
  const f = ids(s, PN);
  eq(f.length, 1, 'aksesuar başına ayrı bulgu üretilmiş: ' + f.map((x) => x.message).join(' | '));
  ok(/Backshell/.test(f[0].message) && /Toz kapağı/.test(f[0].message),
    'eksik aksesuarlar sayılmamış: ' + f[0].message);
});

t('etkin OLMAYAN aksesuar için bulgu çıkmaz', () => {
  /* Kütüphane kaydı UYGULANMAZ: kayıt buşon/backshell tipini kendi getiriyor
     ve numarasını boş bırakıyor — o durum bir üstteki testin konusudur.
     Burada aranan, hiç takılmamış aksesuarın (type 'none' / present false /
     qty 0) numarasının İSTENMEMESİ. */
  const { s } = oneConn({ partNumber: 'PN-1' });
  eq(ids(s, PN).length, 0, 'takılmayan aksesuar için numara istenmiş: ' +
    ids(s, PN).map((f) => f.message).join(' | '));
});

t('kontak parça numarası BU kuralın işi DEĞİL (contact-pn-missing ile çakışmaz)', () => {
  const { s, c } = oneConn({ partNumber: 'PN-1' });
  const p = HSchema.signalPins(c);
  p[0].contactSize = '20';
  p[0].contactPN = '';
  const t2 = HSchema.addTerminal(s, { refDes: 'E1', partNumber: 'T-1' });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.id, pinId: p[0].id },
    endB: { kind: 'terminal', refId: t2.id }, lengthMm: 100
  });
  ok(ids(s, 'contact-pn-missing').length >= 1, 'mevcut kontak kuralı çalışmıyor');
  eq(ids(s, PN).length, 0, 'kontak eksiği yeni kuralda da raporlanmış (çift sayım)');
});

/* ==================================================================== */
console.log('\n=== 4. PDF kapısı kilitlenmiyor (kanıt: HExportGate.check) ===');

/* Antedi tamamen dolu ama parçaları henüz seçilmemiş bir tasarım. Kapıyı
   durduran tek şey bu iki kural olabilir; başka engel bırakılmamıştır. */
function halfDesignedButDocumented() {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id },
    lengthMm: 250
  });
  s.meta.description = 'Yarım tasarım';
  s.meta.partNumber = 'HW-9000-01';
  s.meta.drawingNumber = 'HW-9000-01WW';
  s.meta.revision = '-';
  s.meta.date = '2026-08-21';
  s.meta.sheetSize = 'A3';
  s.meta.scale = 'YOK';
  s.meta.classification = 'HİZMETE ÖZEL';
  s.meta.drawnBy = 'M. Hasiloğlu';
  return s;
}

t('parçaları seçilmemiş tasarım hâlâ PDF üretebiliyor', () => {
  const s = halfDesignedButDocumented();
  eq(ids(s, LIB).length, 0, 'parça numarası bulgusu aynı eksiği kapsar');
  ok(ids(s, PN).length > 0, 'test anlamsız: parça numarası bulgusu hiç çıkmamış');
  const r = HExportGate.check(s);
  ok(r.ok, 'kapı kapandı: ' + r.blockers.map((b) => b.code).join(', '));
});

t('yeni kurallar engel listesine HİÇ girmiyor', () => {
  const r = HExportGate.check(halfDesignedButDocumented());
  [LIB, PN].forEach((id) => {
    ok(!r.blockers.some((b) => String(b.code).indexOf(id) >= 0), id + ' engel olmuş');
  });
});

t('bulgular denetim özetinde uyarı olarak sayılıyor (kaybolmuyor)', () => {
  const s = halfDesignedButDocumented();
  const sum = HDrc.check(s).summary;
  eq(sum.error, 0, 'yarım tasarımda HATA çıktı');
  ok(sum.warning > 0, 'uyarı sayılmamış');
  const r = HExportGate.check(s);
  ok(r.warnings.some((w) => w.code === 'drc-warning'), 'PDF kapısı uyarıları hiç göstermiyor');
});

/* ==================================================================== */
console.log('\n=== 5. Malzeme listesi ekranı ===');

/* Bir konektörü kütüphaneden, ötekini elle kurar: aynı listede hem tanımlı
   hem tanımsız satır bulunsun ki "hepsi işaretleniyor" yanılgısı elenebilsin. */
function mixedState() {
  const s = HSchema.createEmpty();
  const good = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  // Bu testin iyi satırı, doğrulanmış kurum kaydını temsil eder; gerçek yerleşik katalog onaylanmış sayılmaz.
  HLibrary.applyToConnector(good, Object.assign({}, HLibrary.findById('d38999-3-plug'), {verified:true}));
  good.partNumber = 'D38999/26WB35PN';
  const bad = HSchema.addConnector(s, { refDes: 'J9', pinCount: 3 });
  bad.partNumber = '';
  HDerive.syncBom(s);
  return s;
}

function rowOf(state, refDes) {
  const r = state.bom.find((x) => String(x.refDes || '').split(', ').indexOf(refDes) >= 0);
  ok(r, refDes + ' için BOM satırı yok');
  return r;
}

t('tanımsız satır işaretleniyor, tanımlı satır işaretlenmiyor', () => {
  const s = mixedState();
  const bad = HBom.undefOf(rowOf(s, 'J9'));
  const good = HBom.undefOf(rowOf(s, 'J1'));
  ok(bad.undef, 'tanımsız satır işaretlenmemiş');
  ok(bad.noPn, 'parça numarası eksiği görülmemiş');
  ok(bad.noLibrary, 'kütüphane bağı eksiği görülmemiş');
  ok(!good.undef, 'tanımlı satır yanlışlıkla işaretlenmiş: ' + good.text);
});

t('iki eksik satırda da AYRI AYRI okunuyor', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  c.partNumber = 'ELLE-YAZILMIŞ';         // kütüphaneye eklenmemiş ama numarası var
  HDerive.syncBom(s);
  const u = HBom.undefOf(rowOf(s, 'J1'));
  ok(u.undef, 'kütüphanesiz satır hiç işaretlenmemiş');
  eq(u.noPn, false, 'numarası olduğu hâlde "P/N yok" denmiş');
  ok(u.noLibrary, 'kütüphane eksiği yazılmamış');
  ok(/kütüphane/i.test(u.text) && !/parça numarası yok/.test(u.text),
    'iki eksik karışmış: ' + u.text);
});

t('kütüphaneye sonradan bağlanınca işaret KALKIYOR (asılı kalmıyor)', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  c.partNumber = 'PN-1';
  HDerive.syncBom(s);
  ok(HBom.undefOf(rowOf(s, 'J1')).noLibrary, 'ilk durumda işaret yok');
  HLibrary.applyToConnector(c, Object.assign({}, HLibrary.findById('d38999-3-plug'), {verified:true}));
  c.partNumber = 'PN-1';
  HDerive.syncBom(s);
  eq(HBom.undefOf(rowOf(s, 'J1')).noLibrary, '', 'işaret satırda asılı kalmış');
});

t('satır tabloda görsel olarak işaretleniyor ve rozet basılıyor', () => {
  const box = renderBom(mixedState());
  const marked = box.querySelectorAll('tr.bom-undef');
  ok(marked.length >= 1, 'işaretli satır yok');
  ok(deepText(box).indexOf('TANIMSIZ') >= 0, '"TANIMSIZ" yazısı ekranda yok');
  const tags = box.querySelectorAll('span.drc-sev-tag');
  ok(tags.length >= 1, 'uyarı rozeti basılmamış');
  /* Tanımlı satır sayısı kadar işaretsiz satır kalmalı. */
  const rows = box.querySelectorAll('tr');
  ok(rows.length > marked.length, 'bütün satırlar işaretlenmiş');
});

t('sayaç ve açıklamalı eksik parça süzgeci listenin üstünde', () => {
  const box = renderBom(mixedState());
  const txt = deepText(box);
  ok(/kalem TANIMSIZ/.test(txt), 'özet sayacı yok: ' + txt.slice(0, 200));
  const chooser = box.querySelectorAll('button').find(b=>b.id==='bom-filter-missing');
  ok(chooser && /Eksik parça veya katalog/.test(chooser.textContent), 'süzgeç görünmüyor');
  ok(/SİPARİŞ EDİLEMEZ/.test(chooser.title), 'süzgeç sipariş etkisini söylemiyor');
});

t('tanımsız kalem yokken sayaç ve afiş HİÇ çıkmıyor', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  HLibrary.applyToConnector(c, Object.assign({}, HLibrary.findById('d38999-3-plug'), {verified:true}));
  c.partNumber = 'D38999/26WB35PN';
  HDerive.syncBom(s);
  /* Kontak ve aksesuar satırı üretmeyen en sade proje. */
  s.bom = s.bom.filter((r) => r.item === 'Konektör');
  const box = renderBom(s);
  eq(HBom.undefRows(s).length, 0, 'test anlamsız: hâlâ tanımsız satır var');
  ok(!/TANIMSIZ/.test(deepText(box)), 'temiz listede uyarı yazısı çıkmış');
  eq(box.querySelectorAll('tr.bom-undef').length, 0, 'temiz listede satır işaretlenmiş');
});

t('biçim tanımı ui/bom.js içinden enjekte ediliyor, app.css\'e yazılmamış', () => {
  ok(head.children.some((n) => n.tagName === 'style' && /bom-undef/.test(n.textContent || '')),
    'stil bloğu head\'e enjekte edilmemiş');
  const css = fs.readFileSync(path.join(R, 'styles', 'app.css'), 'utf8');
  ok(css.indexOf('bom-undef') < 0, 'stil styles/app.css\'e yazılmış (başka ajanın dosyası)');
});

/* ==================================================================== */
console.log('\n=== 6. CSV: işaret dosyayla birlikte gidiyor ===');

function csvLines(state) { return HBom.toCsv(state).split('\r\n'); }

/* Tırnak farkında hücre ayrıştırıcı. Düz split(';') YETMEZ: alanların içinde
   noktalı virgül geçebiliyor (ör. data/library.js'in karşılık konektör notu)
   ve o alan tırnak içinde kaçırılmış durumda. Baştaki UTF-8 BOM da atılır. */
function cells(line) {
  const out = [];
  let cur = '', inQ = false;
  const s = String(line).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQ) {
      if (ch === '"') {
        if (s[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ';') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

t('başlıkta "Tanım Durumu" sütunu var ve EN SONDA', () => {
  const headRow = cells(csvLines(mixedState())[0]);
  const i = headRow.indexOf('Tanım Durumu');
  ok(i >= 0, 'sütun yok: ' + headRow.join('|'));
  eq(i, headRow.length - 1, 'sütun sona eklenmemiş — eski sütunlar kaymış olabilir');
  /* Eski sütun sırası korunmuş mu? */
  eq(headRow.slice(0, 10).join(','),
    '#,Kalem,Ref Des,Parça No,EHSİM Stok No,Açıklama,Miktar,Birim,Üretici,Not',
    'mevcut sütun sırası bozulmuş');
});

t('tanımsız satırın CSV hücresinde işaret var, tanımlının boş', () => {
  const s = mixedState();
  const lines = csvLines(s);
  const headRow = cells(lines[0]);
  const col = headRow.indexOf('Tanım Durumu');
  const rows = s.bom.map((r, i) => cells(lines[i + 1]));
  rows.forEach((c) => eq(c.length, headRow.length, 'satır sütun sayısı başlıkla uyuşmuyor:'));
  const bad = rows.find((c) => c[2].split(', ').indexOf('J9') >= 0);
  const good = rows.find((c) => c[2].split(', ').indexOf('J1') >= 0);
  ok(/^TANIMSIZ/.test(bad[col]), 'tanımsız satırda işaret yok: ' + bad[col]);
  ok(/kütüphane/i.test(bad[col]), 'kütüphane eksiği dosyaya yazılmamış: ' + bad[col]);
  eq(good[col], '', 'tanımlı satır tanımsız yazılmış: ' + good[col]);
});

t('CSV\'de "TANIMSIZ KALEMLER" özet bloğu var', () => {
  const csv = HBom.toCsv(mixedState());
  ok(csv.indexOf('# TANIMSIZ KALEMLER') >= 0, 'özet bloğu yok');
  ok(/SİPARİŞ EDİLEMEZ/.test(csv), 'blok sonucu söylemiyor');
  const block = HBom.undefCsvLines(mixedState());
  ok(block.length > 3, 'blok satırları eksik');
});

t('temiz listede blok "tanımsız kalem yok" diyor (sessiz kalmıyor)', () => {
  const s = HSchema.createEmpty();
  s.bom = [{ id: 'x', item: 'Konektör', refDes: 'J1', partNumber: 'PN', ehsimStockNo: '',
    description: '', qty: 1, unit: 'adet', manufacturer: '', notes: '' }];
  const block = HBom.undefCsvLines(s).join('\n');
  ok(/Tanımsız kalem yok/.test(block), 'blok: ' + block);
});

t('esc() ondalık davranışı BOZULMADI (Türkçe Excel sözleşmesi)', () => {
  const s = mixedState();
  /* Sayı: ondalık VİRGÜL olur. Metin: nokta korunur (parça numaraları). */
  s.bom.push({ id: 'm1', item: 'Elle', refDes: 'X1', partNumber: 'HW-1042.01',
    ehsimStockNo: '', description: 'ölçüm', qty: 30.82, unit: 'mm', manufacturer: '', notes: '' });
  const csv = HBom.toCsv(s);
  ok(csv.indexOf('"30,82"') >= 0, 'sayı ondalığı virgüle çevrilmemiş');
  ok(csv.indexOf('"HW-1042.01"') >= 0, 'metin içindeki nokta bozulmuş');
  ok(csv.indexOf('"30.82"') < 0, 'nokta hâlâ duruyor');
  eq(csv.charAt(0), '﻿', 'UTF-8 BOM kaybolmuş');
});

t('kesim ve kütle blokları CSV\'de yerinde kaldı', () => {
  const csv = HBom.toCsv(HDemo.build());
  ok(csv.indexOf('# KESİM LİSTESİ') >= 0, 'kesim listesi bloğu kaybolmuş');
  ok(csv.indexOf('# KÜTLE / AĞIRLIK') >= 0, 'kütle bloğu kaybolmuş');
  ok(csv.indexOf('# TANIMSIZ KALEMLER') < csv.indexOf('# KESİM LİSTESİ'),
    'tanımsız kalemler bloğu malzeme listesinin hemen altında değil');
});

/* ==================================================================== */
console.log('\n=== 7. Boş proje ve bozuk veri ===');

t('boş projede kural bulgu üretmiyor ve çökmüyor', () => {
  const s = HSchema.createEmpty();
  eq(ids(s, LIB).length, 0);
  eq(ids(s, PN).length, 0);
  eq(HDrc.check(s).findings.length, 0, 'boş projede bulgu çıktı');
});

t('boş projede BOM ekranı ve CSV çökmüyor', () => {
  const s = HSchema.createEmpty();
  eq(HBom.undefRows(s).length, 0);
  const box = renderBom(s);
  ok(deepText(box).indexOf('BOM boş') >= 0, 'boş liste notu yok');
  ok(HBom.toCsv(s).length > 0, 'CSV üretilemedi');
});

t('bozuk / eksik alanlı varlıklarda çökmüyor', () => {
  const s = HSchema.createEmpty();
  /* Kasten bozuk: aksesuar nesnesi yok, pins yok, partNumber null. */
  s.connectors.push({ id: 'c-bozuk', refDes: 'J?', partNumber: null, libraryId: null });
  s.terminals.push({ id: 't-bozuk', refDes: null });
  s.nodes.push({ id: 'n-bozuk', type: 'splice' });
  s.components.push({ id: 'k-bozuk' });
  const res = HDrc.check(s);
  ok(Array.isArray(res.findings), 'denetim çöktü');
  ok(!res.findings.some((f) => /çalıştırılamadı/.test(f.message)),
    'kural istisna fırlattı: ' + res.findings.filter((f) => /çalıştırılamadı/.test(f.message))
      .map((f) => f.message).join(' | '));
  eq(ids(s, LIB).length, 0, 'bozuk kayıtta aynı eksik yinelenmiş');
  ok(ids(s, PN).length >= 1, 'bozuk kayıtta parça numarası bulgusu yok');
});

t('bozuk BOM satırlarında işaretleme çökmüyor', () => {
  const s = HSchema.createEmpty();
  s.bom = [null, {}, { partNumber: null, undefLibrary: null },
    { partNumber: 'PN', undefLibrary: 'J7' }];
  /* null satır undefOf'a girmemeli diye değil, GİRSE DE çökmemeli diye sınanır. */
  ok(HBom.undefOf(null).undef, 'null satır için karar verilemedi');
  const rows = HBom.undefRows(s);
  ok(rows.length >= 3, 'bozuk satırlar taranamadı');
  ok(HBom.undefCsvLines(s).length > 2, 'CSV bloğu üretilemedi');
});

t('undefLibrary alanı test planı satırlarına SIZMIYOR', () => {
  const s = HDemo.build();
  HDerive.syncAll(s);
  ok(s.testPlan.length > 0, 'test planı boş');
  ok(!s.testPlan.some((r) => 'undefLibrary' in r), 'BOM alanı test planına yazılmış');
});

/* ==================================================================== */
console.log('\n=== 8. Kaynak bekçileri ===');

t('ui/bom.js işaretlemeyi render() yolunda uyguluyor', () => {
  const code = BOM_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  /* Çağrının ARGÜMAN LİSTESİNE bağlanma: eskiden `undefRows\(state\)` diye
     birebir aranıyordu ve dil desteği `undefRows(state, lang)` yapınca test
     kırıldı — oysa davranış bozulmamıştı. Sınamanın konusu sayacın render
     yolunda HESAPLANMASI; kaç parametre aldığı değil. */
  ok(/undefRows\(\s*state\b/.test(code), 'sayaç render dışında hesaplanıyor');
  ok(/bom-undef/.test(code), 'satır sınıfı hiç kullanılmıyor');
  const iRender = code.indexOf('function render()');
  ok(iRender >= 0, 'render() bulunamadı');
  /* Aynı gerekçe: argüman listesine değil, ÇAĞRININ YERİNE bakılır. */
  ok(/undefOf\(\s*row\b/.test(code.slice(iRender)), 'satır işaretlemesi render() içinde değil');
});

t('toCsv işareti dosyaya yazıyor (ekranda kalmıyor)', () => {
  const code = BOM_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const i = code.indexOf('function toCsv');
  ok(i >= 0, 'toCsv yok');
  const body = code.slice(i, i + 900);
  ok(/Tanım Durumu/.test(body), 'CSV sütunu yok');
  ok(/undefCsvLines\(state\)/.test(body), 'özet bloğu CSV\'ye eklenmiyor');
});

/* ==================================================================== */
console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);
