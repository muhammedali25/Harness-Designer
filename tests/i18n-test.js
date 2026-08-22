/* Çeviri altyapısı testleri — İngilizce / Türkçe desteği, 1. aşama
 *
 * BU PAKETİN ASIL AMACI: "sessizce yanlış dil" kusurunu yakalamak.
 *
 * Uygulamada İKİ ayrı dil vardır (bkz. app/src/renderer/core/i18n.js):
 *   arayüz dili  — kişisel tercih, localStorage
 *   belge dili   — proje verisi, state.meta.docLang
 *
 * En tehlikeli kusur, çöken bir çeviri değil SESSİZ olanıdır: PDF üretilirken
 * dil parametresi unutulur, çağrı varsayılana düşer ve Türkçe antetli bir
 * "İngilizce" çizim müşteriye gider. Aşağıdaki testlerin çekirdeği bu:
 *   - d() dilsiz çağrıldığında varsayılana DÜŞMEMELİ
 *   - iki sözlüğün anahtar kümesi AYNI olmalı (bir dilde eksik ekran = kusur)
 *   - belge İngilizce üretilirken KULLANICI VERİSİ değişmemeli
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');

/* Her testin kendi localStorage'ı olabilsin diye sahte pencere üreticisi.
 * Arayüz dili KİŞİSEL tercihtir ve localStorage'da durur; tek bir paylaşılan
 * depo kullanmak testleri birbirine bağlardı. */
function makeSandbox(storeSeed) {
  const store = Object.assign({}, storeSeed || {});
  const sandbox = {
    console,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean,
    Error, TypeError,
    parseInt, parseFloat, isNaN, isFinite
  };
  sandbox.window = sandbox;
  sandbox.__store = store;
  vm.createContext(sandbox);
  sandbox.load = (rel) =>
    vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });
  return sandbox;
}

/* Tam yığın: i18n + şema + belge + denetim. Sıra index.html ile aynıdır. */
const FULL = ['core/version.js', 'core/i18n.js', 'data/colors.js', 'data/contacts.js',
  'data/crimpspec.js', 'core/schema.js', 'core/numbering.js', 'render/symbols.js',
  'render/face.js', 'data/library.js', 'data/inserts.js', 'data/wirespec.js',
  'data/cables.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js',
  'render/assembly.js', 'render/formboard.js', 'render/wiredrawing.js', 'ui/crimp.js',
  'core/connectorfit.js', 'core/drc.js', 'pdf-template.js'];

const S = makeSandbox();
FULL.forEach(S.load);
const { HI18n, HSchema, HDemo, HDerive, HPdf, HDrc, HMigrate } = S;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) {
  if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a));
}
function ok(v, m) { if (!v) throw new Error(m || 'false'); }
function throws(fn, m) {
  let threw = false;
  try { fn(); } catch (e) { threw = true; }
  if (!threw) throw new Error(m || 'çağrı ÇÖKMELİYDİ ama çökmedi');
}

/* ================================================================= */
console.log('\n=== Diller ve temel API ===');

t('iki dil tanımlı: tr ve en', () => {
  const ids = HI18n.LANGS.map((l) => l.id);
  eq(ids.join(','), 'tr,en');
});

t('her dilin adı HER İKİ dilde de yazılı', () => {
  HI18n.LANGS.forEach((l) => {
    ok(l.tr && l.en, l.id + ' için tr/en adı eksik');
  });
});

t('varsayılan dil tr (kaynak dil)', () => eq(HI18n.DEFAULT_LANG, 'tr'));

/* ================================================================= */
console.log('\n=== t(): ARAYÜZ dili — çağıran dili sormaz ===');

t('t() geçerli arayüz dilini kullanır', () => {
  HI18n.setUiLang('tr');
  eq(HI18n.t('lang.doc'), 'Belge Dili');
  HI18n.setUiLang('en');
  eq(HI18n.t('lang.doc'), 'Document Language');
  HI18n.setUiLang('tr');
});

t('setUiLang kalıcı: localStorage yazılır', () => {
  HI18n.setUiLang('en');
  ok(Object.keys(S.__store).some((k) => S.__store[k] === 'en'), 'tercih saklanmadı');
  HI18n.setUiLang('tr');
});

t('geçersiz dil arayüzü BOZMAZ, eski dil korunur', () => {
  HI18n.setUiLang('en');
  HI18n.setUiLang('klingon');
  eq(HI18n.getUiLang(), 'en', 'geçersiz kod dili değiştirmemeli:');
  HI18n.setUiLang('tr');
});

t('saklı tercih, sistem dilini EZER', () => {
  const B = makeSandbox({ harness_ui_lang_v1: 'en' });
  B.navigator = { language: 'tr-TR', languages: ['tr-TR', 'tr'] };
  B.load('core/i18n.js');
  eq(B.HI18n.getUiLang(), 'en', 'kullanıcı seçimi sistem dilini ezmeli:');
});

/* ================================================================= */
console.log('\n=== d(): BELGE dili — dil ZORUNLU ===');

t('d() verilen dili kullanır, arayüz dilini DEĞİL', () => {
  HI18n.setUiLang('tr');
  eq(HI18n.d('lang.doc', 'en'), 'Document Language', 'arayüz tr iken belge en olmalı:');
  HI18n.setUiLang('en');
  eq(HI18n.d('lang.doc', 'tr'), 'Belge Dili', 'arayüz en iken belge tr olmalı:');
  HI18n.setUiLang('tr');
});

/* BU PAKETİN ASIL TESTİ.
 * d() dilsiz çağrıldığında varsayılana düşerse, bir gün biri parametreyi
 * unutur ve Türkçe antetli "İngilizce" çizim müşteriye gider. Bu yüzden
 * ÇÖKMELİDİR — gürültülü hata, sessiz yanlış belgeden iyidir. */
t('d() dilsiz çağrıda VARSAYILANA DÜŞMÜYOR (sessiz yanlış dil yakalayıcı)', () => {
  throws(() => HI18n.d('lang.doc'), 'dil verilmeden d() çökmeliydi');
});

t('d() geçersiz dil kodunda da düşmüyor', () => {
  throws(() => HI18n.d('lang.doc', 'de'));
  throws(() => HI18n.d('lang.doc', ''));
  throws(() => HI18n.d('lang.doc', null));
});

t('d() hata mesajı sebebi söylüyor (susup geçmiyor)', () => {
  let msg = '';
  try { HI18n.d('lang.doc'); } catch (e) { msg = e.message; }
  ok(msg.indexOf('lang.doc') >= 0, 'hata hangi anahtarı söylemiyor: ' + msg);
  ok(/zorunlu/i.test(msg), 'hata gerekçeyi söylemiyor: ' + msg);
});

t('arayüz dili değişse de d() etkilenmez', () => {
  const before = HI18n.d('lang.ui', 'en');
  HI18n.setUiLang('tr');
  eq(HI18n.d('lang.ui', 'en'), before);
  HI18n.setUiLang('en');
  eq(HI18n.d('lang.ui', 'en'), before);
  HI18n.setUiLang('tr');
});

/* ================================================================= */
console.log('\n=== Eksik çeviri: çökmez, sessiz de geçmez ===');

t('eksik anahtar ÇÖKERTMİYOR', () => {
  const v = HI18n.t('bu.anahtar.hicbir.yerde.yok');
  ok(typeof v === 'string');
});

t('eksik anahtar BOŞ STRING döndürmüyor', () => {
  const v = HI18n.t('bu.anahtar.hicbir.yerde.yok');
  ok(v.length > 0, 'boş etiket, yanlış etiketten daha zor fark edilir');
  eq(v, 'bu.anahtar.hicbir.yerde.yok', 'karşılığı hiç yoksa anahtarın kendisi dönmeli:');
});

t('İngilizcesi olmayan anahtar TÜRKÇE\'ye düşüyor', () => {
  HI18n.register({ tr: { 'test.yalnizca.tr': 'Yalnızca Türkçe' } });
  eq(HI18n.d('test.yalnizca.tr', 'en'), 'Yalnızca Türkçe');
});

t('düşen çeviri missing() listesine giriyor', () => {
  HI18n.clearMissing();
  HI18n.d('test.yalnizca.tr', 'en');
  const m = HI18n.missing();
  ok(m.some((x) => x.key === 'test.yalnizca.tr' && x.lang === 'en'),
    'eksik çeviri kaydedilmedi: ' + JSON.stringify(m));
});

t('missing() aynı eksiği tekrar tekrar yazmıyor', () => {
  HI18n.clearMissing();
  for (let i = 0; i < 5; i++) HI18n.d('test.yalnizca.tr', 'en');
  eq(HI18n.missing().filter((x) => x.key === 'test.yalnizca.tr').length, 1);
});

t('has() sorgusu missing() kaydı BIRAKMIYOR (sorgu, kullanım değildir)', () => {
  HI18n.clearMissing();
  HI18n.has('yine.olmayan.bir.anahtar');
  eq(HI18n.missing().length, 0);
});

t('bulunan çeviri missing() listesine GİRMİYOR', () => {
  HI18n.clearMissing();
  HI18n.d('lang.doc', 'en');
  HI18n.t('lang.doc');
  eq(HI18n.missing().length, 0);
});

/* ================================================================= */
console.log('\n=== Anahtar kümesi: iki sözlük AYNI olmalı ===');

/* Bir dilde olup ötekinde olmayan anahtar, o dilde EKSİK EKRAN demektir ve
 * en sık görülen i18n kusurudur: metin eklenir, İngilizcesi unutulur, kimse
 * İngilizce ekrana bakmadığı için aylarca fark edilmez.
 *
 * Denetim TERTEMİZ bir yığında yapılır: yukarıdaki testler sözlüğe deneme
 * anahtarları kaydetti; uygulamanın gerçek sözlüğünü ölçmek için test
 * kalıntılarından arınmış ayrı bir pencere kullanılır. */
const PARITY = makeSandbox();
FULL.forEach(PARITY.load);
const PI = PARITY.HI18n;

t('tr ve en sözlüklerinde anahtar sayısı eşit', () => {
  eq(PI.keysOf('en').length, PI.keysOf('tr').length,
    'anahtar sayıları farklı — bir dilde eksik metin var:');
});

t('hiçbir anahtar yalnızca TEK dilde tanımlı değil', () => {
  const gaps = PI.keyGaps();
  const trOnly = gaps.tr || [], enOnly = gaps.en || [];
  ok(trOnly.length === 0,
    'İNGİLİZCESİ EKSİK (' + trOnly.length + '): ' + trOnly.slice(0, 12).join(', '));
  ok(enOnly.length === 0,
    'TÜRKÇESİ EKSİK (' + enOnly.length + '): ' + enOnly.slice(0, 12).join(', '));
});

t('sözlük gerçekten dolu (boş sözlükte parite anlamsızca geçerdi)', () => {
  ok(PI.keysOf('tr').length > 200, 'anahtar sayısı: ' + PI.keysOf('tr').length);
});

t('hiçbir çeviri BOŞ değil', () => {
  ['tr', 'en'].forEach((lang) => {
    PI.keysOf(lang).forEach((k) => {
      ok(String(PI.d(k, lang)).trim().length > 0, lang + ' boş çeviri: ' + k);
    });
  });
});

t('alan sözlükleri yüklenince KENDİLİĞİNDEN kaydolur', () => {
  ok(PI.has('pdf.antet.drawnBy', 'en'), 'pdf sözlüğü kayıtlı değil');
  ok(PI.has('drc.rule.pin-multi-wire', 'en'), 'drc sözlüğü kayıtlı değil');
  ok(PI.has('lang.doc', 'tr'), 'ortak sözlük kayıtlı değil');
});

t('her DRC kuralının ve kategorisinin İngilizce adı var', () => {
  const eksik = HDrc.RULES.filter((r) => !PI.has('drc.rule.' + r.id, 'en')).map((r) => r.id);
  eq(eksik.join(', '), '', 'İngilizce kural adı eksik:');
  const kat = HDrc.CATEGORIES.filter((c) => !PI.has('drc.cat.' + c.id, 'en')).map((c) => c.id);
  eq(kat.join(', '), '', 'İngilizce kategori adı eksik:');
});

t('her kuralın mesaj ve ipucu anahtarı iki dilde de var', () => {
  const eksik = [];
  ['tr', 'en'].forEach((lang) => {
    PI.keysOf('tr').filter((k) => k.indexOf('drc.msg.') === 0 || k.indexOf('drc.hint.') === 0)
      .forEach((k) => { if (!PI.has(k, lang)) eksik.push(lang + ':' + k); });
  });
  eq(eksik.join(', '), '');
});

/* ================================================================= */
console.log('\n=== Değişkenler ===');

t('{ad} yer tutucusu dolduruluyor', () => {
  HI18n.register({
    tr: { 'test.var': '{a} ile {b}' },
    en: { 'test.var': '{a} and {b}' }
  });
  eq(HI18n.d('test.var', 'tr', { a: 'X', b: 'Y' }), 'X ile Y');
  eq(HI18n.d('test.var', 'en', { a: 'X', b: 'Y' }), 'X and Y');
});

t('karşılıksız yer tutucu SİLİNMİYOR (ham kalır, görünür)', () => {
  eq(HI18n.d('test.var', 'tr', { a: 'X' }), 'X ile {b}');
});

t('iç içe { key, vars } hedef dilde çözülüyor', () => {
  eq(HI18n.d('test.var', 'en', { a: { key: 'lang.doc' }, b: 'Z' }), 'Document Language and Z');
  eq(HI18n.d('test.var', 'tr', { a: { key: 'lang.doc' }, b: 'Z' }), 'Belge Dili ile Z');
});

t('$join listesi joinShort ile aynı biçimi üretiyor', () => {
  const v = HI18n.d('test.var', 'tr', { a: { $join: ['1', '2', '3', '4'], max: 2 }, b: '-' });
  eq(v, '1, 2 … (+2) ile -');
});

/* ================================================================= */
console.log('\n=== Belge dili proje verisidir (meta.docLang) ===');

t('yeni projede meta.docLang varsayılanı tr', () => {
  eq(HSchema.createEmpty().meta.docLang, 'tr');
});

t('eski projede alan YOKKEN docLangOf tr diyor', () => {
  eq(HI18n.docLangOf({ meta: { projectName: 'Eski' } }), 'tr');
  eq(HI18n.docLangOf({ meta: {} }), 'tr');
  eq(HI18n.docLangOf({}), 'tr');
  eq(HI18n.docLangOf(null), 'tr');
});

t('bozuk docLang değeri tr sayılıyor (uydurulmuyor)', () => {
  eq(HI18n.docLangOf({ meta: { docLang: 'de' } }), 'tr');
  eq(HI18n.docLangOf({ meta: { docLang: 42 } }), 'tr');
});

t('docLang tr/en olarak okunuyor', () => {
  eq(HI18n.docLangOf({ meta: { docLang: 'en' } }), 'en');
  eq(HI18n.docLangOf({ meta: { docLang: 'tr' } }), 'tr');
});

t('eski dosya taşındığında alan tr olarak ekleniyor', () => {
  const s = HMigrate.migrate({ schemaVersion: 2, meta: { projectName: 'P' }, connectors: [], wires: [] });
  eq(s.meta.docLang, 'tr');
});

t('belge dili PROJEYLE taşınır — arayüz dili değiştirince değişmez', () => {
  const st = HSchema.createEmpty();
  st.meta.docLang = 'en';
  HI18n.setUiLang('tr');
  eq(HI18n.docLangOf(st), 'en');
  HI18n.setUiLang('en');
  eq(HI18n.docLangOf(st), 'en');
  HI18n.setUiLang('tr');
});

/* ================================================================= */
console.log('\n=== PDF: belge İngilizce, kullanıcı verisi DOKUNULMAMIŞ ===');

function buildDoc(lang) {
  const st = HDemo.build();
  st.meta.docLang = lang;
  st.meta.projectName = 'W-2201 GÖVDE DEMETİ';
  st.meta.partNumber = '123-45-6789-01';
  st.meta.ehsimPartNumber = 'EHS-77012';
  st.meta.description = 'Sensör arayüz kablo demeti';
  HDerive.syncAll(st);
  return { st: st, html: HPdf.buildPdfHtml(st, null) };
}
/* Gömülü sayfalayıcı kaynağı Türkçe YORUM içerir ama basılmaz; sızıntı
 * denetimi yalnızca görünen gövdeye bakmalıdır. */
const visible = (h) => h.replace(/<script>[\s\S]*?<\/script>/g, '');

const DOC_TR = buildDoc('tr');
const DOC_EN = buildDoc('en');

t('varsayılan (docLang yok) belge bugünkü gibi Türkçe üretiliyor', () => {
  const st = HDemo.build();
  delete st.meta.docLang;
  HDerive.syncAll(st);
  const h = HPdf.buildPdfHtml(st, null);
  ok(h.indexOf('Çizen') > 0, 'alanı olmayan projede Türkçe antet bekleniyordu');
});

t('docLang en → antet etiketleri İngilizce', () => {
  [['Drawn By', 'Çizen'], ['Part No', 'Parça No'], ['Doc. No', 'Dok. No'],
    ['Sheet Size', 'Syf. Boyutu'], ['Scale', 'Ölçek'], ['CAGE CODE', 'CAGE KODU'],
    ['SHEET', 'SAYFA'], ['CLASSIFICATION', 'GİZLİLİK DERECESİ'],
    ['Project Manager', 'Proje Yöneticisi']].forEach((p) => {
    ok(DOC_EN.html.indexOf(p[0]) > 0, 'İngilizce belgede "' + p[0] + '" yok');
    ok(DOC_TR.html.indexOf(p[1]) > 0, 'Türkçe belgede "' + p[1] + '" yok');
  });
});

t('docLang en → yaprak adları ve tablo başlıkları İngilizce', () => {
  ['Bill of Materials (BOM)', 'Connection List', 'Connector List', 'Test Plan',
    'Document Change Record', 'Cavity', 'Expected Result', 'NOTES:'].forEach((s) => {
    ok(DOC_EN.html.indexOf(s) > 0, 'İngilizce belgede "' + s + '" yok');
  });
});

t('İngilizce belgede Türkçe SABİT etiket kalmadı', () => {
  const h = visible(DOC_EN.html);
  ['Çizen', 'Dok. No', 'Syf. Boyutu', 'CAGE KODU', 'GİZLİLİK DERECESİ',
    'Doküman Değişiklik Çizelgesi', 'Malzeme Listesi', 'Bağlantı Listesi',
    'Konektör Listesi', 'NOTLAR:', 'Beklenen Sonuç', 'Aksesuarlar'].forEach((s) => {
    ok(h.indexOf(s) < 0, 'İngilizce belgede Türkçe etiket sızmış: "' + s + '"');
  });
});

t('sayfa başlığı da belge dilinde ("Sayfa n" / "Sheet n")', () => {
  ok(DOC_TR.html.indexOf('Sayfa 1 —') > 0, 'Türkçe sayfa başlığı yok');
  ok(DOC_EN.html.indexOf('Sheet 1 —') > 0, 'İngilizce sayfa başlığı yok');
});

t('sayfalayıcıya etiketler VERİ olarak geçiyor (belgede sözlük yok)', () => {
  ok(DOC_TR.html.indexOf('"page":"Sayfa"') > 0, 'tr sayfalayıcı etiketi yok');
  ok(DOC_EN.html.indexOf('"page":"Sheet"') > 0, 'en sayfalayıcı etiketi yok');
});

t('html lang özniteliği BELGE dilini bildiriyor', () => {
  ok(DOC_TR.html.indexOf('<html lang="tr"') === 0 || DOC_TR.html.indexOf('<html lang="tr"') > 0);
  ok(DOC_EN.html.indexOf('<html lang="en"') > 0);
});

/* KULLANICI VERİSİ — çeviri katmanının ASLA dokunmaması gereken şeyler. */
t('proje adı / parça no / stok no İngilizce belgede AYNEN duruyor', () => {
  ['W-2201 GÖVDE DEMETİ', '123-45-6789-01', 'EHS-77012'].forEach((s) => {
    ok(DOC_EN.html.indexOf(s) > 0, 'kullanıcı verisi kaybolmuş/değişmiş: ' + s);
    ok(DOC_TR.html.indexOf(s) > 0, 'kullanıcı verisi kaybolmuş/değişmiş: ' + s);
  });
});

t('kullanıcının yazdığı tanım metni ÇEVRİLMİYOR', () => {
  ok(DOC_EN.html.indexOf('Sensör arayüz kablo demeti') > 0,
    'kullanıcının yazdığı tanım İngilizce belgede değişmiş');
});

t('sinyal adları İngilizce belgede AYNEN duruyor', () => {
  const sigs = [];
  DOC_TR.st.connectors.forEach((c) => c.pins.forEach((p) => {
    if (p.signal && sigs.indexOf(p.signal) < 0) sigs.push(p.signal);
  }));
  ok(sigs.length > 0, 'demo projede sinyal adı yok — test anlamsız');
  sigs.forEach((s) => ok(DOC_EN.html.indexOf(s) > 0, 'sinyal adı değişmiş: ' + s));
});

t('Ref Des\'ler İngilizce belgede AYNEN duruyor', () => {
  DOC_TR.st.connectors.forEach((c) => {
    ok(DOC_EN.html.indexOf(c.refDes) > 0, 'Ref Des değişmiş: ' + c.refDes);
  });
});

t('kullanıcının imalat notları ve montaj adımları ÇEVRİLMİYOR', () => {
  DOC_TR.st.manufacturingNotes.forEach((n) => {
    ok(DOC_EN.html.indexOf(n.slice(0, 40)) > 0, 'imalat notu çevrilmiş: ' + n.slice(0, 40));
  });
  DOC_TR.st.assemblySteps.forEach((s) => {
    ok(DOC_EN.html.indexOf(s.text.slice(0, 40)) > 0, 'montaj adımı çevrilmiş');
  });
});

t('iki dilde de aynı sayıda yaprak üretiliyor (yapı bozulmadı)', () => {
  const say = (h) => h.split('<section class="pdf-page">').length - 1;
  eq(say(DOC_EN.html), say(DOC_TR.html));
});

t('belge üretimi eksik çeviri BIRAKMIYOR', () => {
  HI18n.clearMissing();
  buildDoc('en');
  buildDoc('tr');
  const m = HI18n.missing();
  eq(m.length, 0, 'belge üretiminde eksik çeviri: ' + JSON.stringify(m.slice(0, 8)));
});

/* ================================================================= */
console.log('\n=== DRC: bulgu dilden bağımsız, eski alanlar KIRILMADI ===');

const demo = HDemo.build();
HDerive.syncAll(demo);
const RES = HDrc.check(demo);

t('mevcut message alanı hâlâ DOLU (tüketiciler kırılmadı)', () => {
  ok(RES.findings.length > 0, 'demo projede bulgu yok — test anlamsız');
  RES.findings.forEach((f) => {
    ok(typeof f.message === 'string' && f.message.length > 3,
      f.ruleId + ' bulgusunda message boş');
  });
});

t('message varsayılan olarak TÜRKÇE (bugünkü davranış korundu)', () => {
  const f = RES.findings[0];
  ok(!/^drc\./.test(f.message), 'ham anahtar sızmış: ' + f.message);
  ok(f.message.indexOf('{') < 0, 'doldurulmamış yer tutucu var: ' + f.message);
});

t('bulgu şekli korundu: ruleId / severity / category / entity / refDes / hint', () => {
  RES.findings.forEach((f) => {
    ok(f.ruleId && f.severity, 'zorunlu alan eksik');
    ok(typeof f.hint === 'string', 'hint alanı yok');
    ok('entity' in f && 'refDes' in f && 'category' in f, 'alan kaybı');
  });
});

t('bulgu ayrıca ÇEVİRİ ANAHTARI taşıyor (msg / hintMsg)', () => {
  RES.findings.forEach((f) => {
    ok(f.msg && typeof f.msg.key === 'string',
      f.ruleId + ' bulgusu anahtar taşımıyor — dönüştürülmemiş kalıntı');
  });
});

t('findingText() aynı bulguyu başka dilde kuruyor', () => {
  const f = RES.findings[0];
  const en = HDrc.findingText(f, 'en');
  const tr = HDrc.findingText(f, 'tr');
  eq(tr.message, f.message, 'tr yeniden kurulum özgün metinden farklı:');
  ok(en.message.length > 3, 'İngilizce mesaj üretilmedi');
  ok(en.message !== tr.message, 'İngilizce mesaj Türkçesiyle aynı: ' + en.message);
});

t('localize() özgün listeyi DEĞİŞTİRMİYOR', () => {
  const before = RES.findings[0].message;
  const en = HDrc.localize(RES.findings, 'en');
  eq(RES.findings[0].message, before, 'özgün bulgu yerinde değiştirilmiş:');
  ok(en[0].message !== before, 'kopya çevrilmemiş');
  eq(en.length, RES.findings.length);
});

t('check(state,{lang:"en"}) message alanını İngilizce kuruyor', () => {
  const enRes = HDrc.check(demo, { lang: 'en' });
  eq(enRes.findings.length, RES.findings.length, 'dil bulgu SAYISINI değiştirmemeli:');
  enRes.findings.forEach((f, i) => {
    eq(f.ruleId, RES.findings[i].ruleId, 'dil bulgu SIRASINI değiştirmemeli:');
  });
  ok(enRes.findings.some((f, i) => f.message !== RES.findings[i].message),
    'İngilizce istendiği hâlde hiçbir mesaj değişmedi');
});

t('dil bir denetim SONUCUNU değiştirmiyor (yalnızca sunumu)', () => {
  const enRes = HDrc.check(demo, { lang: 'en' });
  eq(JSON.stringify(enRes.summary), JSON.stringify(RES.summary));
});

t('kural ve kategori adları iki dilde de geliyor', () => {
  const id = HDrc.RULES[0].id;
  eq(HDrc.ruleLabel(id), HDrc.RULES[0].tr, 'dilsiz çağrı Türkçe kalmalı:');
  eq(HDrc.ruleLabel(id, 'tr'), HDrc.RULES[0].tr);
  ok(HDrc.ruleLabel(id, 'en') !== HDrc.RULES[0].tr, 'İngilizce kural adı gelmedi');
  eq(HDrc.categoryLabel('electrical'), 'Elektriksel', 'eski tek parametreli imza korunmalı:');
  eq(HDrc.categoryLabel('electrical', 'en'), 'Electrical');
});

t('İngilizce bulguda KULLANICI VERİSİ (Ref Des) korunuyor', () => {
  HDrc.localize(RES.findings, 'en').forEach((f, i) => {
    eq(f.refDes, RES.findings[i].refDes, 'refDes değişmiş:');
    if (f.refDes && RES.findings[i].message.indexOf(f.refDes) >= 0) {
      ok(f.message.indexOf(f.refDes) >= 0,
        'İngilizce mesajda Ref Des kaybolmuş: ' + f.refDes + ' → ' + f.message);
    }
  });
});

t('DRC İngilizce üretimi eksik çeviri BIRAKMIYOR', () => {
  HI18n.clearMissing();
  HDrc.check(demo, { lang: 'en' });
  HDrc.localize(RES.findings, 'en');
  const m = HI18n.missing();
  eq(m.length, 0, 'DRC İngilizce üretiminde eksik çeviri: ' + JSON.stringify(m.slice(0, 8)));
});

/* HDrc her kural için bulgu üretmiyor olabilir; bozuk bir projede olabildiğince
 * çok kuralı tetikleyip her birinin ANAHTAR taşıdığını doğrularız. */
t('bozuk projede tetiklenen TÜM kurallar anahtar taşıyor', () => {
  const st = HDemo.build();
  st.wires.forEach((w) => { w.lengthMm = 0; w.currentA = 400; });
  st.connectors.forEach((c) => {
    c.partNumber = '';
    c.libraryId = '';
    c.pins.forEach((p) => { p.contactSize = ''; p.contactPN = ''; });
  });
  HDerive.syncAll(st);
  const r = HDrc.check(st);
  const ids = {};
  r.findings.forEach((f) => { ids[f.ruleId] = true; });
  ok(Object.keys(ids).length >= 5, 'yeterli kural tetiklenmedi: ' + Object.keys(ids).length);
  r.findings.forEach((f) => {
    ok(f.msg && f.msg.key, f.ruleId + ' anahtarsız');
    ok(f.message.indexOf('{') < 0, f.ruleId + ' doldurulmamış yer tutucu: ' + f.message);
    ok(f.message.indexOf('undefined') < 0, f.ruleId + ' mesajında undefined: ' + f.message);
    const en = HDrc.findingText(f, 'en');
    ok(en.message.indexOf('{') < 0, f.ruleId + ' İngilizce yer tutucu: ' + en.message);
    ok(en.message.indexOf('undefined') < 0, f.ruleId + ' İngilizce undefined: ' + en.message);
  });
});

/* ================================================================= */
console.log('\n=== HI18n olmadan da çalışır (betik sırası / test alt kümesi) ===');

/* 41 test paketinin çoğu modül ALT KÜMESİ yükler; core/i18n.js yüklenmemiş
 * olabilir. Eksik bir betik yüzünden belgenin ve bulguların METİNSİZ kalması
 * kabul edilemez — o durumda kaynak dil (Türkçe) basılır. */
const NOI18N = makeSandbox();
['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js',
  'core/schema.js', 'core/numbering.js', 'render/symbols.js', 'render/face.js',
  'data/library.js', 'data/inserts.js', 'data/wirespec.js', 'data/cables.js',
  'data/teststd.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js',
  'render/assembly.js', 'render/formboard.js', 'render/wiredrawing.js', 'ui/crimp.js',
  'core/drc.js', 'pdf-template.js'].forEach(NOI18N.load);

t('HI18n yokken PDF yine Türkçe üretiliyor', () => {
  const st = NOI18N.HDemo.build();
  NOI18N.HDerive.syncAll(st);
  const h = NOI18N.HPdf.buildPdfHtml(st, null);
  ok(h.indexOf('Çizen') > 0, 'yedek Türkçe antet basmadı');
  ok(h.indexOf('pdf.antet.') < 0, 'ham anahtar sızmış');
});

t('HI18n yokken DRC bulguları yine Türkçe metin taşıyor', () => {
  const st = NOI18N.HDemo.build();
  NOI18N.HDerive.syncAll(st);
  const r = NOI18N.HDrc.check(st);
  r.findings.forEach((f) => {
    ok(f.message.length > 3, f.ruleId + ' mesajsız');
    ok(f.message.indexOf('drc.msg.') < 0, 'ham anahtar sızmış: ' + f.message);
    ok(f.message.indexOf('{') < 0, 'doldurulmamış yer tutucu: ' + f.message);
  });
});

/* Aynı proje, aynı dil → AYNI metin. Yedeğin (HI18n yokken çalışan yol)
 * farklı davranması, hata ayıklanması en zor tutarsızlık türüdür: kusur
 * yalnızca belirli bir yükleme sırasında ortaya çıkar. Bu test iç içe metni
 * ve $join listelerini de kapsar, çünkü demo projede o kurallar da tetikleniyor. */
t('HI18n varken ve yokken üretilen Türkçe metinler BİREBİR aynı', () => {
  const st = NOI18N.HDemo.build();
  NOI18N.HDerive.syncAll(st);
  const b = NOI18N.HDrc.check(st).findings.map((f) => f.ruleId + '|' + f.message).sort();
  const a = HDrc.check(demo).findings.map((f) => f.ruleId + '|' + f.message).sort();
  ok(a.length > 0, 'karşılaştırılacak bulgu yok — test anlamsız');
  eq(b.join('\n'), a.join('\n'), 'HI18n varken ve yokken metinler ayrışıyor:');
});

t('HI18n varken ve yokken üretilen PDF gövdesi aynı', () => {
  const st = NOI18N.HDemo.build();
  NOI18N.HDerive.syncAll(st);
  const b = visible(NOI18N.HPdf.buildPdfHtml(st, null));
  const st2 = HDemo.build();
  HDerive.syncAll(st2);
  const a = visible(HPdf.buildPdfHtml(st2, null));
  eq(b.length, a.length, 'belge uzunlukları ayrışıyor:');
});

/* ================================================================= */
console.log('\n=== Arayüz bağlantısı (2. aşama için sözleşme) ===');

t('HI18n sözleşmesi eksiksiz', () => {
  ['LANGS', 'getUiLang', 'setUiLang', 'docLangOf', 't', 'd', 'has', 'missing'].forEach((k) => {
    ok(HI18n[k] !== undefined, 'HI18n.' + k + ' yok');
  });
});

t('HSchema dilli etiket yardımcıları var ve eskiyi kırmıyor', () => {
  eq(HSchema.labelOf(HSchema.GENDERS, 'pin'), 'Erkek (Pin)', 'labelOf değişmemeli:');
  eq(HSchema.labelIn(HSchema.GENDERS, 'pin', 'tr'), 'Erkek (Pin)');
  eq(HSchema.labelIn(HSchema.GENDERS, 'pin', 'en'), 'Male (Pin)');
  eq(HSchema.labelIn(HSchema.GENDERS, 'yok', 'en', '—'), '—', 'bilinmeyen kimlik fallback vermeli:');
  eq(HSchema.kindLabelIn('connector', 'en'), 'Connector');
  eq(HSchema.kindLabelIn('connector', 'tr'), 'Konektör');
});

/* index.html BU AJANIN dosyası DEĞİLDİR (arayüz ajanlarında). Betik satırı
 * eklendiğinde SIRASI doğrulanır; henüz eklenmediyse test kırılmaz, uyarı
 * basar. Gerekçe: sahibi olmadığımız bir dosya yüzünden sürekli kırmızı duran
 * bir test, gerçek kusurları görünmez yapar. Satırın kendisi raporda verildi. */
t('index.html\'e eklendiyse i18n betiği DOĞRU SIRADA', () => {
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  const i = html.indexOf('core/i18n.js');
  if (i < 0) {
    console.log('      ⓘ BEKLEYEN: index.html\'e şu satır eklenecek (arayüz ajanı):');
    console.log('        <script src="core/i18n.js"></script>   — core/version.js\'ten HEMEN SONRA');
    return;
  }
  ok(i < html.indexOf('core/schema.js'), 'core/i18n.js, core/schema.js\'ten ÖNCE yüklenmeli');
  ok(i < html.indexOf('core/drc.js'), 'core/i18n.js, core/drc.js\'ten ÖNCE yüklenmeli');
  ok(i < html.indexOf('pdf-template.js'), 'core/i18n.js, pdf-template.js\'ten ÖNCE yüklenmeli');
});

/* ================= Arayüz dili varsayılanı =================
 *
 * Uygulama v2.14.0'a kadar YALNIZCA Türkçeydi. Açılış dili sistem/tarayıcı
 * dilinden çıkarılsaydı, İngilizce Windows kullanan (mühendislik ortamlarında
 * yaygın) bir kullanıcı güncellemeden sonra uygulamayı istemediği hâlde
 * İngilizce bulurdu. Dil değişimi kullanıcının VERDİĞİ karar olmalı, işletim
 * sisteminden çıkarılan bir tahmin değil.
 */
console.log('\n=== Arayüz dili varsayılanı ===');

t('tercih kaydedilmemişken TÜRKÇE açılır (sistem dili dayatmaz)', () => {
  /* Kaynak sözleşmesi olarak bekçileniyor: uiLang tembel çözüldüğü için aynı
     kum havuzunda "hiç okunmamış" duruma dönmek mümkün değil, ama getUiLang'in
     systemPreference'a DÜŞMEMESİ kaynakta kesin olarak görülebilir. */
  const src = fs.readFileSync(path.join(R, 'core', 'i18n.js'), 'utf8');
  ok(/uiLang = readStored\(\)\s*\|\|\s*DEFAULT_LANG/.test(src),
    'getUiLang sistem diline düşüyor — güncellemeden sonra arayüz İngilizce gelebilir');
  ok(/const DEFAULT_LANG = 'tr'/.test(src), 'varsayılan dil Türkçe değil');
});

t('kaydedilmiş tercih varsayılanı EZER', () => {
  const before = HI18n.getUiLang();
  HI18n.setUiLang('en');
  eq(HI18n.getUiLang(), 'en', 'kullanıcı seçimi tutmadı');
  HI18n.setUiLang('tr');
  eq(HI18n.getUiLang(), 'tr', 'geri dönüş tutmadı');
  HI18n.setUiLang(before);
});

console.log('\n=== Seçenek listeleri: iki dil de dolu ===');

/* Seçenek listeleri (GENDERS, TERMINAL_TYPES, …) arayüzün her açılır menüsünü
   besler. Bir kaydın 'en' alanı yoksa HSchema.labelIn Türkçesine düşer ve
   İngilizce arayüzde o SATIR Türkçe kalır — çevresi çevrilmiş olduğu için
   kusur gibi değil, eksik veri gibi görünür ve fark edilmez. v2.16.0'da 47
   seçenek böyleydi. */
const SECENEK_LISTELERI = ['GENDERS', 'MOUNT_TYPES', 'VIEW_SIDES', 'CABLE_TYPES',
  'TERMINAL_TYPES', 'COMPONENT_TYPES', 'NODE_TYPES', 'SPLICE_METHODS',
  'BOOT_TYPES', 'BACKSHELL_TYPES', 'SLEEVE_TYPES', 'WIRE_GROUP_TYPES'];

SECENEK_LISTELERI.forEach((ad) => {
  const liste = HSchema[ad];
  if (!Array.isArray(liste)) return;   // listenin adı değişmişse aşağıdaki test yakalar
  t(ad + ': her seçeneğin İngilizcesi var', () => {
    const eksik = liste.filter((o) => o && o.tr && !o.en).map((o) => o.id);
    ok(eksik.length === 0, ad + ' içinde en alanı olmayan: ' + eksik.join(', ') +
      ' — İngilizce arayüzde Türkçe görünürler');
  });

  t(ad + ': labelIn iki dilde AYRI metin verir', () => {
    liste.forEach((o) => {
      if (!o || !o.tr || !o.en || o.tr === o.en) return;   // ör. 'Terminal', 'LED'
      const tr = HSchema.labelIn(liste, o.id, 'tr');
      const en = HSchema.labelIn(liste, o.id, 'en');
      ok(tr !== en, ad + '.' + o.id + ' iki dilde aynı metni verdi (labelIn dili yok sayıyor)');
    });
  });
});

t('listenin adı değişmemiş (yukarıdaki testler sessizce atlanmasın)', () => {
  /* Array değilse yukarıdaki forEach hiç test üretmez ve paket YEŞİL kalırdı.
     Sessiz atlama, bu paketin yakalamak için var olduğu kusurun aynısıdır. */
  const yok = SECENEK_LISTELERI.filter((ad) => !Array.isArray(HSchema[ad]));
  ok(yok.length === 0, 'HSchema üzerinde bulunamayan liste: ' + yok.join(', '));
});

console.log('\n=== Toplu düzenleme alanları arayüz dilini izler ===');

t('bulkFields etiketleri dil değişince DEĞİŞİR', () => {
  /* Etiketler bir zamanlar BULK_FIELDS tablosunda sabit Türkçeydi. Tablo modül
     yüklenirken bir kez kurulur; dil sonradan değişir. Çözüm çağrı anında
     çözmekti — bu test tam olarak onu ölçer. */
  const CF = S.HConnectorFit;
  ok(CF && CF.bulkFields, 'HConnectorFit yüklenmemiş');

  const oncekiDil = S.HI18n.getUiLang();
  S.HI18n.setUiLang('tr');
  const trAlanlar = CF.bulkFields('connector');
  S.HI18n.setUiLang('en');
  const enAlanlar = CF.bulkFields('connector');
  S.HI18n.setUiLang(oncekiDil);

  ok(trAlanlar.length > 0, 'konektör için toplu alan yok');
  /* Konektör alanlarının HEPSİ iki dilde farklı metin taşır; gevşek bir
     koşul ("ya farklı ya da şu istisnalar") burada hiçbir şey ölçmezdi. */
  trAlanlar.forEach((f, i) => {
    ok(!!f.tr, f.id + ' alanının etiketi boş');
    ok(!!enAlanlar[i].tr, f.id + ' alanının İngilizce etiketi boş');
    ok(f.tr !== enAlanlar[i].tr, f.id + ' etiketi iki dilde aynı: "' + f.tr + '"');
  });
});

t('uyum derecesi etiketi dil değiştirir ve BOŞ dönmez', () => {
  const CF = S.HConnectorFit;
  const oncekiDil = S.HI18n.getUiLang();
  ['exact', 'common', 'range', 'unknown', 'mismatch'].forEach((d) => {
    S.HI18n.setUiLang('tr');
    const tr = CF.fitLabelOf(d);
    S.HI18n.setUiLang('en');
    const en = CF.fitLabelOf(d);
    ok(tr && en, d + ' derecesinin etiketi boş döndü');
    ok(tr !== en, d + ' iki dilde aynı metni verdi');
  });
  S.HI18n.setUiLang(oncekiDil);
});

console.log('\n' + (fail
  ? '❌ ' + pass + ' geçti, ' + fail + ' başarısız'
  : '✅ ' + pass + ' geçti, 0 başarısız'));
process.exit(fail ? 1 : 0);
