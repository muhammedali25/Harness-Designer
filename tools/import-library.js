/* Kütüphane içe aktarma doğrulayıcısı
 *
 *   node tools/import-library.js <dosya.json>            → yalnız denetler, rapor verir
 *   node tools/import-library.js <dosya.json> --write     → geçenleri parçaya yazar
 *
 * NE İŞE YARAR
 *   Dışarıda üretilmiş bir konektör kütüphanesi dosyasını (bkz. depo kökündeki
 *   KUTUPHANE-URETIM-PROMPTU.md) uygulamaya almadan ÖNCE denetler.
 *
 * NEDEN VAR — bu betiğin asıl işi REDDETMEKTİR
 *   Bu bir askeri kablaj aracıdır: kütüphaneden gelen parça numarası malzeme
 *   listesine, oradan sipariş evrakına geçer. Dışarıda üretilmiş bir dosyanın
 *   en olası kusuru eksiklik değil, MAKUL GÖRÜNEN UYDURMADIR — var olmayan bir
 *   parça numarası, yanlış bir sembol adı, kaynaksız bir kayıt. Hiçbiri
 *   çalışma anında hata vermez; sessizce yanlış belge üretir.
 *
 *   Bu yüzden denetim "elinden geldiğince kurtar" değil, "şüpheliyi geri çevir"
 *   ilkesine göre çalışır. Reddedilenler tek tek gerekçesiyle listelenir —
 *   sessizce atılmazlar, çünkü hangi kaydın neden girmediği, giren kayıtlar
 *   kadar önemli bilgidir.
 *
 * İZİNLİ DEĞERLER UYGULAMANIN KENDİSİNDEN OKUNUR
 *   Sembol, yüz düzeni, cinsiyet, buşon/backshell ve kategori listeleri burada
 *   TEKRAR YAZILMAZ; render/symbols.js, render/face.js, core/schema.js ve
 *   data/library.js çalıştırılıp gerçek listeler alınır. Kopyalansaydı, uygulama
 *   tarafında bir sembol eklendiğinde bu betik onu "geçersiz" sayardı ve
 *   doğrulayıcının kendisi bayatlardı.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');

/* ---- Uygulamayı başsız (DOM'suz) yükle ---- */
function loadApp() {
  const noop = () => ({ setAttribute() {}, appendChild() {}, style: {}, classList: { add() {}, toggle() {} } });
  const sb = {
    console: { log() {}, warn() {}, error() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { createElement: noop, createElementNS: noop, getElementById: () => null,
      querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, body: noop() },
    addEventListener() {}, setTimeout, clearTimeout,
    Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite
  };
  sb.window = sb;
  vm.createContext(sb);
  ['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js',
    'core/schema.js', 'core/numbering.js', 'render/symbols.js', 'render/face.js',
    'data/inserts.js', 'data/library.js'].forEach((f) => {
    vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), sb, { filename: f });
  });
  return sb;
}

const app = loadApp();
const SYMBOLS = Object.keys(app.HSymbols.SYMBOLS);
const LAYOUTS = app.HFace.LAYOUTS.map((l) => l.id);
const GENDERS = app.HSchema.GENDERS.map((g) => g.id);
const BOOTS = app.HSchema.BOOT_TYPES.map((b) => b.id);
const BACKSHELLS = app.HSchema.BACKSHELL_TYPES.map((b) => b.id);
const CATEGORIES = (app.HLibrary.CATEGORIES || []).map((c) => c.id);
const INSERT_FAMILIES = app.HInserts ? app.HInserts.families().map((f) => f.id) : [];
const EXISTING_IDS = new Set(app.HLibrary.BUILTIN.map((e) => e.id));

const MOUNT_TYPES = ['plug', 'receptacle', 'inline', 'panel'];
const NUM_SCHEMES = ['numeric', 'alphaMil', 'alphaNum'];
const NUM_ORDERS = ['row', 'ring-cw', 'ring-ccw'];

/* Yer tutucusuz, tam görünümlü parça numarası = uydurma şüphesi.
 *
 * Ölçüt tek başına kesin değil; bazı genel tip adları (USB-A, DE-9, 8P8C)
 * gerçekten yer tutucusuzdur ve kimse onlarla sipariş veremez. Bu yüzden
 * beyaz liste elle tutuluyor — regex'le genelleştirilseydi yeni bir uydurma
 * deseni sessizce içeri sızardı. Listeye ekleme yapan kişi düşünmek zorunda kalır. */
const PATTERN_WHITELIST = new Set([
  'USB-A', 'USB-B', 'USB-C', 'USB Mini-B', 'USB Micro-B', 'DE-9', 'DA-15', 'DB-25',
  'DC-37', 'DD-50', '8P8C', '6P6C', 'RJ45', 'RJ11', 'XLR3', 'BNC', 'TNC', 'SMA'
]);

function isSuspiciousPattern(p) {
  if (p == null || p === '') return false;          // boş = bilinmiyor, meşru
  if (PATTERN_WHITELIST.has(p)) return false;
  return p.indexOf('__') < 0;                        // yer tutucu yok → tam P/N gibi
}

function checkEntry(e, i, seen) {
  const errs = [];
  const warns = [];
  const at = 'kayıt #' + (i + 1) + ' (' + (e && e.id ? e.id : 'kimliksiz') + ')';

  if (!e || typeof e !== 'object') return { errs: [at + ': nesne değil'], warns: [] };

  /* --- Kimlik --- */
  if (!e.id || !/^[a-z0-9][a-z0-9-]*$/.test(e.id)) {
    errs.push('kimlik geçersiz (küçük harf, rakam ve tire olmalı): ' + e.id);
  } else if (seen.has(e.id)) {
    errs.push('kimlik dosya içinde YİNELENİYOR: ' + e.id);
  } else if (EXISTING_IDS.has(e.id)) {
    errs.push('kimlik mevcut kütüphaneyle ÇAKIŞIYOR: ' + e.id);
  } else {
    seen.add(e.id);
  }

  if (!e.name || !String(e.name).trim()) errs.push('ad boş');
  if (!e.family || !String(e.family).trim()) warns.push('aile (family) boş');

  /* --- KAYNAK: bu betiğin varlık sebebi --- */
  if (!e.source || !/^https?:\/\//i.test(String(e.source))) {
    errs.push('KAYNAK YOK — doğrulanamayan kayıt içeri alınmaz');
  }

  /* --- İzinli değerler --- */
  const enumChk = (val, list, alan, zorunlu) => {
    if (val == null || val === '') {
      if (zorunlu) errs.push(alan + ' boş');
      return;
    }
    if (list.indexOf(val) < 0) errs.push(alan + ' tanınmıyor: "' + val + '"');
  };
  enumChk(e.symbol, SYMBOLS, 'symbol', true);
  enumChk(e.faceLayout, LAYOUTS, 'faceLayout', true);
  enumChk(e.gender, GENDERS, 'gender', true);
  enumChk(e.category, CATEGORIES, 'category', true);
  enumChk(e.mountType, MOUNT_TYPES, 'mountType', false);
  enumChk(e.defaultBoot, BOOTS, 'defaultBoot', false);
  enumChk(e.defaultBackshell, BACKSHELLS, 'defaultBackshell', false);
  if (e.insertFamily != null && e.insertFamily !== '') {
    enumChk(e.insertFamily, INSERT_FAMILIES, 'insertFamily', false);
  }
  if (e.numbering) {
    enumChk(e.numbering.scheme, NUM_SCHEMES, 'numbering.scheme', false);
    enumChk(e.numbering.order, NUM_ORDERS, 'numbering.order', false);
  }

  /* --- Uydurma parça numarası --- */
  if (isSuspiciousPattern(e.partPattern)) {
    errs.push('partPattern yer tutucu (__) içermiyor, tam parça numarası gibi görünüyor: "' +
      e.partPattern + '" — desen yazılmalı, örnek: "D38999/26W__ __"');
  }

  /* --- Sayısal alanlar: 0 ile null karıştırılmasın --- */
  if (Array.isArray(e.commonPinCounts)) {
    if (e.commonPinCounts.length === 0) {
      warns.push('commonPinCounts boş dizi — "hiç üretilmiyor" demektir; bilinmiyorsa null olmalı');
    }
    e.commonPinCounts.forEach((n) => {
      if (!Number.isInteger(n) || n < 1) errs.push('commonPinCounts geçersiz değer: ' + n);
    });
  }
  if (e.ehsimStockNo != null && e.ehsimStockNo !== '') {
    warns.push('ehsimStockNo dolu gelmiş — kuruma özgüdür, null olmalıydı (yok sayılacak)');
  }
  if (!e.note || !String(e.note).trim()) {
    warns.push('not boş — doğrulanması gereken alanlar yazılmamış');
  }

  return { errs: errs.map((m) => at + ': ' + m), warns: warns.map((m) => at + ': ' + m) };
}

/* ---- Ana akış ---- */
const file = process.argv[2];
const doWrite = process.argv.indexOf('--write') > 0;

if (!file) {
  console.log('Kullanım: node tools/import-library.js <dosya.json> [--write]');
  process.exit(2);
}

let doc;
try {
  doc = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (e) {
  console.log('✗ Dosya okunamadı / JSON bozuk: ' + e.message);
  process.exit(1);
}

if (!doc || !Array.isArray(doc.entries)) {
  console.log('✗ Beklenen biçim: { "schema": "harness-library-import/1", "entries": [ ... ] }');
  process.exit(1);
}

const seen = new Set();
const accepted = [];
const rejected = [];
let warnCount = 0;

doc.entries.forEach((e, i) => {
  const r = checkEntry(e, i, seen);
  r.warns.forEach((w) => { warnCount++; console.log('  ⚠ ' + w); });
  if (r.errs.length) {
    rejected.push({ entry: e, errs: r.errs });
    r.errs.forEach((m) => console.log('  ✗ ' + m));
  } else {
    /* ehsimStockNo dışarıdan gelse bile null'a çekilir: kuruma özgü alan,
       dışarıda üretilmiş bir dosyanın bilebileceği bir şey değil. */
    e.ehsimStockNo = null;
    accepted.push(e);
  }
});

console.log('\n================ ÖZET ================');
console.log('  Okunan kayıt      : ' + doc.entries.length);
console.log('  KABUL             : ' + accepted.length);
console.log('  RED               : ' + rejected.length);
console.log('  Uyarı             : ' + warnCount);

if (accepted.length) {
  const byCat = {};
  accepted.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + 1; });
  console.log('\n  Kabul edilenlerin kategori dağılımı:');
  Object.keys(byCat).sort().forEach((k) => console.log('    ' + k + ': ' + byCat[k]));
}

if (rejected.length) {
  console.log('\n  Reddedilen kimlikler: ' +
    rejected.map((r) => (r.entry && r.entry.id) || '?').join(', '));
}

if (!doWrite) {
  console.log('\n  (yalnız denetim yapıldı — yazmak için --write ekleyin)');
  process.exit(rejected.length ? 1 : 0);
}

/* --write: kabul edilenleri ayrı bir parçaya yaz.
 *
 * data/library.js'e DOĞRUDAN yazılmaz. Sebebi: o dosya elle yazılmış gerekçe
 * yorumlarıyla dolu ve biçimi bir üreticinin ezmesine uygun değil. Ayrıca
 * dışarıdan gelen toplu bir eklemenin insan gözünden geçmesi gerekir. Çıktı
 * parçası gözden geçirilip elle birleştirilir. */
const out = path.resolve(__dirname, '..', 'kutuphane-eklenecek.js');
const body = accepted.map((e) => '    ' + JSON.stringify(e)).join(',\n');
fs.writeFileSync(out,
  '/* İçe aktarma çıktısı — ' + new Date().toISOString().slice(0, 10) + '\n' +
  ' * Kaynak dosya: ' + path.basename(file) + '\n' +
  ' * ' + accepted.length + ' kayıt doğrulamayı geçti, ' + rejected.length + ' kayıt reddedildi.\n' +
  ' * data/library.js BUILTIN dizisine ELLE birleştirilecek; doğrudan yazılmaz\n' +
  ' * çünkü o dosya gerekçe yorumlarıyla örülüdür ve toplu ekleme insan gözünden\n' +
  ' * geçmelidir. */\n' +
  'const IMPORTED = [\n' + body + '\n];\n', 'utf8');

console.log('\n  ✓ Yazıldı: ' + out);
process.exit(0);
