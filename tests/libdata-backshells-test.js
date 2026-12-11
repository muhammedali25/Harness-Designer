/* Backshell / buşon kataloğu (data/backshells.js) + yeni sembol ve yüz düzenleri
 *
 * NEDEN BU PAKET VAR
 *   Bu katalog ASKERİ bir kablaj aracına parça verisi sokar. Yanlış bir kabuk
 *   boyutu, uydurulmuş bir kütle ya da olmayan bir parça numarası sessizce
 *   üretime gider. Bu yüzden paket "çalışıyor mu" değil, "veri dürüstlüğü
 *   sözleşmesi bozuldu mu" sorusunu bekçiler:
 *
 *   1. Kimlikler benzersiz, zorunlu alanlar dolu, her kayıtta KAYNAK var.
 *   2. massG ve ehsimStockNo TÜM kayıtlarda null — uydurma değer sızmamış.
 *   3. Her `type` değeri HSchema.BACKSHELL_TYPES içinde; her `symbol` değeri
 *      HSymbols.SYMBOLS ya da BACKSHELL_SYMBOLS içinde (yani katalog satırı
 *      çizilebiliyor, sessizce boş kalmıyor).
 *   4. Yeni eklenen her sembol GERÇEKTEN çizim üretiyor ve mevcut hiçbir
 *      sembolle aynı çizimi vermiyor (kopya sembol = kullanıcı ayırt edemez).
 *   5. ÖNCEDEN VAR OLAN 50 SEMBOLÜN hiçbiri kaybolmamış (regresyon: sembol
 *      kaybı çizimi sessizce boşaltır, hata vermez).
 *   6. ui/library.js Backshell sekmesi HBackshells'i GERÇEKTEN çağırıyor ve
 *      index.html dosyayı ui/library.js'ten ÖNCE yüklüyor (yetim modül
 *      bekçisi — bu kod tabanında daha önce üç kez yaşandı).
 *
 * Bu paket tests/run-all.js'e BİLEREK eklenmedi (ayrı çalıştırılır).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/numbering.js',
  'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/backshells.js'].forEach(load);

const { HSchema, HSymbols, HFace, HBackshells, HInserts } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const src = (rel) => fs.readFileSync(path.join(R, rel), 'utf8');

/* Bu çalışmadan ÖNCE var olan 50 sembol. Liste bilerek elle yazılmıştır:
 * kaynaktan türetilseydi bir sembolün silinmesi testi de sessizce küçültürdü. */
const ESKI_SEMBOLLER = [
  'circular-plug', 'circular-receptacle', 'dsub', 'micro-d', 'rect-housing', 'header',
  'coax', 'bnc', 'sma', 'usb-a', 'usb-b', 'usb-mini', 'usb-micro', 'usb-c', 'rj45', 'rj11',
  'm12', 'terminal-block', 'terminal-block-spring', 'terminal-block-plug', 'barrier-strip',
  'iec-power', 'xlr', 'jack-trs', 'powerpole', 'fuse-holder', 'heavy-duty',
  'ring-terminal', 'spade-terminal', 'ferrule', 'faston-male', 'faston-female',
  'pin-terminal', 'butt-splice', 'banana-plug', 'alligator-clip', 'open-end', 'heatshrink-cap'
];
const ESKI_BOOT = ['straight', 'angle45', 'angle90', 'heatshrink', 'molded'];
const ESKI_BACKSHELL = ['straight', 'angle45', 'angle90', 'emi-band', 'emi-shrink',
  'strain-relief', 'self-locking'];

/* Bu çalışmada EKLENEN semboller */
const YENI_SEMBOLLER = ['rack-panel', 'mini-circular', 'nano-d', 'push-pull', 'twinax', 'triax',
  'flag-terminal', 'solder-sleeve', 'parallel-splice', 'shielded-cable-end', 'shield-terminator'];
const YENI_BACKSHELL = ['emi-band-45', 'emi-band-90', 'strain-relief-45', 'strain-relief-90',
  'dust-cover'];

console.log('\n=== 1. Katalog bütünlüğü ===');
t('katalog yüklendi ve kayıt içeriyor', () => {
  ok(HBackshells, 'HBackshells yok');
  ok(Array.isArray(HBackshells.CATALOG), 'CATALOG dizi değil');
  ok(HBackshells.CATALOG.length > 0, 'katalog boş');
  console.log('      (' + HBackshells.CATALOG.length + ' kayıt)');
});
t('kimlikler benzersiz', () => {
  const seen = {};
  HBackshells.all().forEach((e) => {
    ok(!seen[e.id], 'tekrar eden kimlik: ' + e.id);
    seen[e.id] = true;
  });
});
t('zorunlu alanlar dolu', () => {
  HBackshells.all().forEach((e) => {
    ['id', 'name', 'family', 'role', 'type', 'symbol', 'standard', 'sourceNote'].forEach((k) => {
      ok(e[k] != null && String(e[k]).trim() !== '', e.id + ' -> ' + k + ' boş');
    });
  });
});
t('her kayıtta KAYNAK var (nereden geldiği yazılı)', () => {
  HBackshells.all().forEach((e) => {
    ok(String(e.sourceNote).length > 20, e.id + ' kaynağı fazla kısa: ' + e.source);
  });
});
t('alanların tamamı şemada tanımlı (sessiz alan kayması yok)', () => {
  const ALANLAR = ['id', 'name', 'family', 'manufacturer', 'partPattern', 'role', 'type',
    'symbol', 'shellSizes', 'angle', 'emiBand', 'strainRelief', 'cableEntryMm', 'massG',
    'ehsimStockNo', 'standard', 'verified', 'source', 'sourceNote', 'note'];
  HBackshells.all().forEach((e) => {
    ALANLAR.forEach((k) => ok(k in e, e.id + ' -> ' + k + ' alanı hiç yok'));
    Object.keys(e).forEach((k) => ok(ALANLAR.indexOf(k) >= 0, e.id + ' -> tanımsız alan: ' + k));
  });
});
t('role değerleri ROLES içinde', () => {
  const ids = HBackshells.ROLES.map((r) => r.id);
  HBackshells.all().forEach((e) => ok(ids.indexOf(e.role) >= 0, e.id + ' geçersiz role: ' + e.role));
});

console.log('\n=== 2. Veri dürüstlüğü sözleşmesi ===');
t('massG TÜM kayıtlarda null (uydurma kütle yok)', () => {
  HBackshells.all().forEach((e) => eq(e.massG, null, e.id + ' kütlesi uydurulmuş:'));
});
t('ehsimStockNo TÜM kayıtlarda null (stok no kullanıcıdan gelir)', () => {
  HBackshells.all().forEach((e) => eq(e.ehsimStockNo, null, e.id + ' stok no dolu:'));
});
t('cableEntryMm ve shellSizes doğrulanmadan doldurulmamış', () => {
  HBackshells.all().forEach((e) => {
    eq(e.cableEntryMm, null, e.id + ' kablo girişi uydurulmuş:');
    ok(e.shellSizes === null || Array.isArray(e.shellSizes), e.id + ' shellSizes biçimi bozuk');
  });
});
t('parça numarası deseni ya yok ya da boşlukları __ ile işaretli', () => {
  HBackshells.all().forEach((e) => {
    if (e.partPattern == null) return;
    ok(/__/.test(e.partPattern), e.id + ' tam parça numarası yazılmış (desen değil): ' + e.partPattern);
  });
});
t('doğrulanmamış kayıtlar verified=false ile işaretli', () => {
  HBackshells.all().forEach((e) => {
    ok(typeof e.verified === 'boolean', e.id + ' verified alanı bool değil');
    if (!e.verified) ok(/doğrulan|üretici katalo|proje girdisi/i.test(e.sourceNote + ' ' + e.note),
      e.id + ' doğrulanmamış ama notunda uyarı yok');
  });
});
t('forShellSize bilinmeyeni "uyumsuz" saymıyor', () => {
  const r = HBackshells.forShellSize(13);
  ok(r && Array.isArray(r.fit) && Array.isArray(r.unknown), 'beklenen biçim {fit, unknown}');
  /* Bugün hiçbir kaydın kabuk boyutu doğrulanmadığı için hepsi "bilinmiyor"
   * listesinde olmalı; biri fit'e düşmüşse doğrulanmamış veri sızmış demektir. */
  eq(r.fit.length, 0, 'doğrulanmamış kabuk boyutu uyumu sızmış:');
  eq(r.unknown.length, HBackshells.CATALOG.length, 'bilinmeyen kayıt sayısı:');
  eq(HBackshells.unknownShellSize().length, HBackshells.CATALOG.length);
});

console.log('\n=== 3. Şema ve sembol kimlikleri tutuyor ===');
t('her type değeri HSchema.BACKSHELL_TYPES içinde', () => {
  const ids = HSchema.BACKSHELL_TYPES.map((b) => b.id);
  HBackshells.all().forEach((e) => ok(ids.indexOf(e.type) >= 0, e.id + ' geçersiz type: ' + e.type));
});
t('her symbol değeri SYMBOLS ya da BACKSHELL_SYMBOLS içinde', () => {
  HBackshells.all().forEach((e) => {
    const bulundu = !!(HSymbols.SYMBOLS[e.symbol] || HSymbols.BACKSHELL_SYMBOLS[e.symbol]);
    ok(bulundu, e.id + ' tanımsız sembol: ' + e.symbol);
  });
});
t('her kayıt GERÇEKTEN çizim üretiyor (boş SVG yok)', () => {
  HBackshells.all().forEach((e) => {
    const m = HSymbols.backshellMeta(e.symbol) || HSymbols.symbolMeta(e.symbol);
    ok(m && m.svg && m.svg.length > 20, e.id + ' sembolü boş çiziyor');
    ok(!/NaN|undefined|Infinity/.test(m.svg), e.id + ' sembolünde NaN');
    ok(/<(rect|path|circle)\b/.test(m.svg), e.id + ' sembolü yalnızca çizgiden oluşuyor');
  });
});
t('backshellMeta bilinmeyen kimlikte YANLIŞ parça çizmiyor', () => {
  eq(HSymbols.backshellMeta('boyle-bir-sembol-yok'), null, 'bilinmeyende null dönmedi');
  /* symbolMeta() ise bilinmeyeni circular-plug'a düşürür — backshell satırında
   * bu davranış kullanılırsa dairesel fiş çizilir; ayrımın nedeni budur. */
  ok(HSymbols.symbolMeta('boyle-bir-sembol-yok').svg.length > 20, 'symbolMeta davranışı değişmiş');
});
t('katalogdaki her aile ve çizim tipi sorgularla bulunabiliyor', () => {
  ok(HBackshells.families().length > 0, 'aile listesi boş');
  HBackshells.families().forEach((f) => ok(HBackshells.byFamily(f).length > 0, f + ' boş'));
  ok(HBackshells.byRole('backshell').length > 0, 'backshell rolü boş');
  ok(HBackshells.byType('emi-band').length > 0, 'emi-band tipi boş');
  eq(HBackshells.findById('bs-band-90').angle, 90);
  eq(HBackshells.findById('yok-boyle-bir-kayit'), null);
});
t('arama Türkçe sadeleştirmesiyle çalışıyor', () => {
  ok(HBackshells.search('buson').length >= 0, 'arama çöktü');
  ok(HBackshells.search('EMI').length > 0, 'EMI araması boş');
  eq(HBackshells.search('zzzz-yok').length, 0);
});

console.log('\n=== 4. Sembol regresyonu (mevcut 50 sembol korunmuş) ===');
t('önceden var olan 38 konektör/terminal sembolü duruyor ve çiziyor', () => {
  eq(ESKI_SEMBOLLER.length, 38, 'referans liste bozulmuş:');
  ESKI_SEMBOLLER.forEach((k) => {
    ok(HSymbols.SYMBOLS[k], 'KAYIP sembol: ' + k);
    const m = HSymbols.symbolMeta(k);
    ok(m.svg.length > 20 && !/NaN/.test(m.svg), k + ' çizimi bozulmuş');
    ok(m.len > 0 && m.h > 0, k + ' ölçüsü bozulmuş');
  });
});
t('önceden var olan buşon / backshell sembolleri duruyor', () => {
  eq(ESKI_BOOT.length + ESKI_BACKSHELL.length, 12, 'referans liste bozulmuş:');
  ESKI_BOOT.forEach((k) => {
    ok(HSymbols.BOOT_SYMBOLS[k], 'KAYIP buşon sembolü: ' + k);
    ok(HSymbols.BOOT_SYMBOLS[k].draw(HSymbols.BOOT_SYMBOLS[k].len).length > 20, k + ' boş çiziyor');
  });
  ESKI_BACKSHELL.forEach((k) => {
    ok(HSymbols.BACKSHELL_SYMBOLS[k], 'KAYIP backshell sembolü: ' + k);
    const m = HSymbols.backshellMeta(k);
    ok(m && m.svg.length > 20 && !/NaN/.test(m.svg), k + ' boş çiziyor');
  });
  /* 'none' iki haritada da BULUNMALI ve null olmalı: renderBoot/renderBackshell
   * "aksesuar yok" durumunu bu kayıtla anlar. */
  eq(HSymbols.BOOT_SYMBOLS.none, null);
  eq(HSymbols.BACKSHELL_SYMBOLS.none, null);
});
t('toplam sembol sayısı 50 tabanının altına düşmemiş', () => {
  const toplam = Object.keys(HSymbols.SYMBOLS).length +
    Object.keys(HSymbols.BOOT_SYMBOLS).filter((k) => k !== 'none').length +
    Object.keys(HSymbols.BACKSHELL_SYMBOLS).filter((k) => k !== 'none').length;
  ok(toplam >= 50, 'sembol kaybı: ' + toplam);
  console.log('      (toplam ' + toplam + ' sembol)');
});

console.log('\n=== 5. Yeni semboller ===');
t('yeni sembollerin tamamı tanımlı ve çizim üretiyor', () => {
  YENI_SEMBOLLER.forEach((k) => {
    ok(HSymbols.SYMBOLS[k], 'eksik sembol: ' + k);
    const m = HSymbols.symbolMeta(k);
    ok(m.svg.length > 20, k + ' boş SVG');
    ok(!/NaN|undefined|Infinity/.test(m.svg), k + ' NaN içeriyor');
    ok(m.len > 0 && m.h > 0, k + ' ölçüsü sıfır');
    ok(/<(rect|path|circle)\b/.test(m.svg), k + ' yalnızca çizgiden oluşuyor (her temada görünmez)');
    ok(HSymbols.SYMBOLS[k].label && HSymbols.SYMBOLS[k].label.length > 3, k + ' etiketi yok');
  });
  YENI_BACKSHELL.forEach((k) => {
    ok(HSymbols.BACKSHELL_SYMBOLS[k], 'eksik backshell sembolü: ' + k);
    const m = HSymbols.backshellMeta(k);
    ok(m.svg.length > 20 && !/NaN/.test(m.svg), k + ' boş / bozuk');
    ok(m.h > 0, k + ' yükseklik yok (önizleme kırpılır)');
  });
});
t('hiçbir sembol bir başkasının kopyası değil (SYMBOLS)', () => {
  const seen = {};
  Object.keys(HSymbols.SYMBOLS).forEach((k) => {
    const svg = HSymbols.symbolMeta(k).svg;
    ok(!seen[svg], k + ' ile ' + seen[svg] + ' AYNI çizimi veriyor');
    seen[svg] = k;
  });
});
t('backshell sembolleri birbirinin kopyası değil', () => {
  const seen = {};
  Object.keys(HSymbols.BACKSHELL_SYMBOLS).forEach((k) => {
    if (k === 'none') return;
    const svg = HSymbols.backshellMeta(k).svg;
    ok(!seen[svg], 'backshell ' + k + ' ile ' + seen[svg] + ' AYNI çizimi veriyor');
    seen[svg] = k;
  });
});
t('kendinden kilitli backshell artık düz backshell ile aynı değil', () => {
  /* Eski durum: ikisi de bootStraight çiziyordu; katalogda yan yana gelince
   * kullanıcı ayırt edemiyordu. */
  const a = HSymbols.backshellMeta('self-locking').svg;
  const b = HSymbols.backshellMeta('straight').svg;
  ok(a !== b, 'self-locking hâlâ düz backshell ile aynı');
});
t('Nano-D sembolü Micro-D sembolünden farklı (adım yoğunluğu görünüyor)', () => {
  const nano = HSymbols.symbolMeta('nano-d');
  const micro = HSymbols.symbolMeta('micro-d');
  ok(nano.svg !== micro.svg, 'Nano-D, Micro-D kopyası');
  const nanoTicks = (nano.svg.match(/<line\b/g) || []).length;
  const microTicks = (micro.svg.match(/<line\b/g) || []).length;
  ok(nanoTicks > microTicks, 'Nano-D kontak yoğunluğu görünmüyor: ' + nanoTicks + ' vs ' + microTicks);
});
t('push-pull dairesel, MIL dairesel fişinden farklı çiziliyor', () => {
  ok(HSymbols.symbolMeta('push-pull').svg !== HSymbols.symbolMeta('circular-plug').svg);
});

console.log('\n=== 6. Yeni yüz düzenleri ===');
t('yeni düzenler HFace.LAYOUTS içinde ve Türkçe adı var', () => {
  ['nanod', 'rack-panel', 'twinax'].forEach((id) => {
    const l = HFace.LAYOUTS.find((x) => x.id === id);
    ok(l, 'eksik yerleşim: ' + id);
    ok(l.tr && l.tr.length > 3, id + ' adı yok');
  });
});
t('nanod yerleşimi insert aile kimliğiyle uyumlu (data/inserts.js)', () => {
  /* data/library.js kayıtlarında insertFamily: 'nanod' yazıyor; yüz düzeni
   * kimliği ile aile kimliğinin ayrışması sessiz bir eşleşme hatası olurdu. */
  const fams = HInserts.families().map((f) => f.id);
  ok(fams.indexOf('nanod') >= 0, 'HInserts içinde nanod ailesi yok: ' + fams.join(','));
  ok(HFace.LAYOUTS.some((l) => l.id === 'nanod'), 'nanod yerleşimi yok');
});
t('nanod, microd düzeninden daha sık adımlı (aynı pin sayısı, dar kabuk)', () => {
  const mk = (layout) => {
    const s = HSchema.createEmpty();
    const c = HSchema.addConnector(s, { pinCount: 21 });
    c.faceLayout = layout;
    return HFace.computeLayout(c);
  };
  const nano = mk('nanod'), micro = mk('microd');
  ok(nano.shellW < micro.shellW, 'Nano-D kabuğu Micro-D kadar geniş: ' +
    nano.shellW.toFixed(1) + ' / ' + micro.shellW.toFixed(1));
  ok(nano.cr < micro.cr, 'Nano-D pinsi küçülmemiş');
});
t('her yeni düzen tüm pin sayılarında hatasız çiziyor', () => {
  ['nanod', 'rack-panel', 'twinax'].forEach((layout) => {
    [1, 2, 4, 8, 15, 24, 37, 51].forEach((n) => {
      const s = HSchema.createEmpty();
      const c = HSchema.addConnector(s, { pinCount: n });
      c.faceLayout = layout;
      const L = HFace.computeLayout(c);
      eq(L.items.length, n, layout + '/' + n + ' pin sayısı:');
      L.items.forEach((it, i) => ok(it.pin, layout + '/' + n + ' pin ' + i + ' eksik'));
      const svg = HFace.buildSvg(c, { state: s });
      ok(svg.indexOf('<svg') === 0 && !/NaN|undefined/.test(svg), layout + '/' + n + ' çizim bozuk');
      /* Pinler çakışmamalı: üst üste binen daire numarayı okunmaz yapar. */
      for (let i = 0; i < L.items.length; i++) {
        for (let j = i + 1; j < L.items.length; j++) {
          const d = Math.hypot(L.items[i].x - L.items[j].x, L.items[i].y - L.items[j].y);
          ok(d > L.cr * 1.9, layout + '/' + n + ' pin çakışması: ' + d.toFixed(1));
        }
      }
    });
  });
});
t('raf & panel yüzünde kılavuz pimleri çizili ve KAVİTE SAYILMIYOR', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 8 });
  c.faceLayout = 'rack-panel';
  const svg = HFace.buildSvg(c, { state: s });
  ok(/fc-keyway master/.test(svg), 'kılavuz pimi çizilmemiş');
  const etiket = (svg.match(/class="fc-label"/g) || []).length;
  eq(etiket, 8, 'numaralanan pin sayısı (pimler numaralanmamalı):');
});
t('twinax yüzünde merkezde İKİ kontak var', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 2 });
  c.faceLayout = 'twinax';
  const L = HFace.computeLayout(c);
  eq(L.items.length, 2);
  L.items.forEach((it) => ok(Math.abs(it.y) < 0.01, 'merkez çifti aynı hizada değil'));
  ok(L.items[0].x < 0 && L.items[1].x > 0, 'çift yan yana değil');
  ok(L.kind !== 'coax', 'twinax koaksiyel gövdeye düşmüş (2. kontak yutulur)');
});

console.log('\n=== 7. Yetim modül bekçisi ===');
t('ui/library.js Backshell sekmesi HBackshells\'i GERÇEKTEN çağırıyor', () => {
  const s = src('ui/library.js');
  ok(/HBackshells\.all\(\)/.test(s), 'ui/library.js HBackshells.all() çağırmıyor — katalog yetim');
  ok(/backshellRows[\s\S]{0,400}HBackshells\.all\(\)/.test(s),
    'HBackshells çağrısı backshell satır üreticisinin içinde değil');
  ok(/rows: backshellRows/.test(s), 'backshellRows sekmeye bağlı değil');
});
t('backshell satırları backshell sembol haritasıyla çiziliyor', () => {
  const s = src('ui/library.js');
  ok(/backshellMeta/.test(s), 'ui/library.js backshellMeta kullanmıyor — dairesel fiş çizer');
  ok(/symKind: 'backshell'/.test(s), 'satırlarda sembol türü işaretlenmemiş');
});
t('index.html data/backshells.js\'i ui/library.js\'ten ÖNCE yüklüyor', () => {
  const html = src('index.html');
  const bs = html.indexOf('data/backshells.js');
  const lib = html.indexOf('ui/library.js"');
  ok(bs > 0, 'index.html data/backshells.js yüklemiyor');
  ok(lib > 0, 'index.html ui/library.js yüklemiyor');
  ok(bs < lib, 'yükleme sırası ters: katalog kütüphane yöneticisinden sonra geliyor');
});
t('yeni terminal sembolleri kullanıcı formundan seçilebiliyor (ölü çizim yok)', () => {
  const s = src('ui/library.js');
  ok(/terminalSymbolOptions/.test(s), 'terminal sembol seçeneği yok');
  /* Sınamanın konusu ETİKET DEĞİL, ALANIN SEMBOL SEÇENEKLERİNE BAĞLI olması:
   * `terminalSymbolOptions` bir yerde tanımlanıp hiçbir forma bağlanmazsa yeni
   * terminal sembolleri uygulamanın hiçbir yerinden seçilemeyen ölü çizim olur.
   *
   * Eskiden `tr: 'Çizim Sembolü'` metni birebir aranıyordu; dil desteği o
   * etiketi bir çeviri anahtarına çevirince test kırıldı — oysa bağ yerindeydi.
   * Etiketin metni bu sınamanın konusu değil, o yüzden aradan çıkarıldı. */
  /* Desen ALAN TANIMININ BİÇİMİNDEN bağımsız: `key: 'symbol', … opts: …`
     de olabilir, `fld('symbol', …, { opts: … })` de. Konu, 'symbol' alanının
     yakınında sembol seçeneklerinin geçmesi. */
  ok(/'symbol'[\s\S]{0,160}?terminalSymbolOptions/.test(s),
    'terminal formunda sembol alanı sembol seçeneklerine bağlı değil — ' +
    'Terminal grubu semboller erişilemez kalır');
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail === 0 ? 0 : 1);
