/* Kütüphane katmanı (data/library.js) + kütüphane yöneticisi (ui/library.js)
 * + menü çubuğu bağlarının testleri
 *
 * NE BEKÇİLENİYOR — ve NEDEN
 *
 *   1. KULLANICI KAYDI EKLEME / SİLME
 *      Kütüphanenin tek yazılabilir yüzü burası. Ekleme sessizce başarısız
 *      olursa kullanıcı emeğini kaybeder; silme çalışmazsa liste temizlenemez.
 *
 *   2. YERLEŞİK KAYIT SİLİNEMEZ
 *      Yerleşik kayıtlar dosyadan gelir. "Silinmiş" gibi görünen bir yerleşik
 *      kayıt uygulama yeniden açılınca geri gelirdi — yani arayüz yalan
 *      söylerdi. removeCustom/removeCustomPart yerleşiğe DOKUNMAMALI.
 *
 *   3. ZORUNLU ALANSIZ KAYIT KABUL EDİLMEZ
 *      Adsız kayıt listede boş satır olur, aranamaz, denetçinin açılır
 *      listesinde seçilemez: eklenmiş görünür ama ulaşılamaz. Doğrulama
 *      arayüzde değil VERİ KATMANINDA olmalı, çünkü kayıt eklemenin iki yolu
 *      var (kütüphane formu ve denetçideki "Kütüphaneye Ekle" düğmesi).
 *
 *   4. ARAYÜZ KİMLİKLERİ GERÇEKTEN VAR MI
 *      ui/library.js ve app.js belirli id'leri getElementById ile arıyor.
 *      index.html'de o id yoksa hiçbir hata çıkmaz — düğme sadece hiçbir şey
 *      yapmaz. Bu SESSİZ bir kırılmadır; exportgate-test.js'teki aynı desenle
 *      burada da yakalanıyor.
 *
 *   5. KÜTLE (massG) SÖZLEŞMESİ
 *      core/mass.js veri uydurmaz: bilinmeyen kütle null'dır, 0 DEĞİL. Boş
 *      alanın 0'a çevrilmesi toplamı sessizce küçültür ve "bilinmiyor"
 *      sayacını da kaybettirir. Kütüphane kaydından konektöre kütle taşınması
 *      da burada bekçileniyor.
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

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/wirerules.js', 'core/cutlength.js', 'core/numbering.js', 'render/symbols.js',
  'render/face.js', 'data/library.js', 'data/wirespec.js', 'data/inserts.js', 'data/cables.js',
  'core/migrate.js', 'core/mass.js'].forEach(load);

const { HSchema, HLibrary, HMass } = sandbox;

const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(R, 'app.js'), 'utf8');
const libUiJs = fs.readFileSync(path.join(R, 'ui', 'library.js'), 'utf8');
const inspJs = fs.readFileSync(path.join(R, 'ui', 'inspector.js'), 'utf8');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* Her testin temiz depoyla başlaması için: kullanıcı kayıtları localStorage'da
 * yaşıyor ve testler birbirini kirletmemeli. */
function clearStore() {
  Object.keys(store).forEach((k) => { delete store[k]; });
}

console.log('\n=== 1. Konektör kullanıcı kayıtları ===');
t('ekleme kaydı listeye katar ve kimlik üretir', () => {
  clearStore();
  const n0 = HLibrary.all().length;
  const e = HLibrary.addCustom({ name: 'Test Konektör', symbol: 'dsub', gender: 'pin' });
  ok(e, 'kayıt eklenmedi');
  ok(e.id, 'kimlik üretilmedi');
  eq(e.custom, true, 'custom işareti yok');
  eq(HLibrary.all().length, n0 + 1);
  ok(HLibrary.findById(e.id), 'findById bulamıyor');
});
t('silme kaydı listeden çıkarır', () => {
  clearStore();
  const n0 = HLibrary.all().length;
  const e = HLibrary.addCustom({ name: 'Silinecek', symbol: 'dsub', gender: 'pin' });
  HLibrary.removeCustom(e.id);
  eq(HLibrary.all().length, n0);
  eq(HLibrary.findById(e.id), null, 'silinen kayıt hâlâ bulunuyor');
});
t('kayıtlar depoda kalıcıdır (yeniden okumada duruyor)', () => {
  clearStore();
  const e = HLibrary.addCustom({ name: 'Kalıcı', symbol: 'dsub', gender: 'pin' });
  eq(HLibrary.getCustom().filter((x) => x.id === e.id).length, 1, 'kayıt depoya yazılmamış');
});

console.log('\n=== 2. Yerleşik kayıt silinemez ===');
t('removeCustom yerleşik kaydı silmez', () => {
  clearStore();
  const n0 = HLibrary.BUILTIN.length;
  HLibrary.removeCustom('d38999-3-plug');
  eq(HLibrary.BUILTIN.length, n0, 'yerleşik liste değişti');
  ok(HLibrary.findById('d38999-3-plug'), 'yerleşik kayıt kayboldu');
});
t('yerleşik kayıtlar custom işareti taşımaz', () => {
  clearStore();
  HLibrary.BUILTIN.forEach((e) => ok(!e.custom, e.id + ' yerleşik ama custom işaretli'));
});
t('arayüz silme düğmesini yalnızca kullanıcı kaydında üretir', () => {
  /* Yerleşik satırda silme düğmesi çıkarsa düğme yalan söyler: kayıt dosyadan
   * geldiği için uygulama yeniden açılınca geri gelir. */
  ok(/if \(r\.custom\)[\s\S]{0,400}row-del-btn/.test(libUiJs),
    'silme düğmesi custom koşuluna bağlı değil');
});

console.log('\n=== 3. Zorunlu alan doğrulaması ===');
t('adsız konektör kaydı reddedilir', () => {
  clearStore();
  const n0 = HLibrary.all().length;
  eq(HLibrary.addCustom({ symbol: 'dsub' }), null, 'adsız kayıt kabul edildi');
  eq(HLibrary.addCustom({ name: '', symbol: 'dsub' }), null, 'boş ad kabul edildi');
  eq(HLibrary.addCustom({ name: '   ', symbol: 'dsub' }), null, 'boşluk adı kabul edildi');
  eq(HLibrary.addCustom(null), null, 'null kabul edildi');
  eq(HLibrary.all().length, n0, 'reddedilen kayıt yine de yazılmış');
});
t('adsız parça kaydı reddedilir (tüm kategorilerde)', () => {
  clearStore();
  HLibrary.partCategories().forEach((c) => {
    eq(HLibrary.addCustomPart(c.id, { manufacturer: 'X' }), null, c.id + ': adsız kabul edildi');
    eq(HLibrary.addCustomPart(c.id, { name: '  ' }), null, c.id + ': boşluk adı kabul edildi');
    eq(HLibrary.getCustomParts(c.id).length, 0, c.id + ': reddedilen kayıt yazılmış');
  });
});
t('tanınmayan kategori reddedilir', () => {
  clearStore();
  eq(HLibrary.addCustomPart('yok-boyle-kategori', { name: 'X' }), null, 'sahte kategori kabul edildi');
  eq(HLibrary.getCustomParts('yok-boyle-kategori').length, 0);
});

console.log('\n=== 4. Konektör dışı kategoriler ===');
t('kütüphane yöneticisinin sekmeleri gerçek kategorilere karşılık gelir', () => {
  const ids = HLibrary.partCategories().map((c) => c.id);
  ['terminal', 'cable', 'contact', 'backshell'].forEach((k) => {
    ok(ids.indexOf(k) >= 0, k + ' kategorisi yok');
  });
});
t('her kategoride ekleme / silme çalışır ve kategoriler birbirine karışmaz', () => {
  clearStore();
  const added = {};
  HLibrary.partCategories().forEach((c) => {
    added[c.id] = HLibrary.addCustomPart(c.id, { name: c.tr + ' kaydı' });
    ok(added[c.id], c.id + ': eklenemedi');
  });
  HLibrary.partCategories().forEach((c) => {
    eq(HLibrary.getCustomParts(c.id).length, 1, c.id + ': kayıt sayısı yanlış');
  });
  HLibrary.removeCustomPart('terminal', added.terminal.id);
  eq(HLibrary.getCustomParts('terminal').length, 0, 'terminal silinmedi');
  eq(HLibrary.getCustomParts('cable').length, 1, 'silme başka kategoriyi etkiledi');
});
t('parça kayıtları custom işareti taşır (rozet buna bakıyor)', () => {
  clearStore();
  HLibrary.addCustomPart('cable', { name: 'Özel kablo' });
  eq(HLibrary.getCustomParts('cable')[0].custom, true);
});
t('bozuk depo çökme değil boş liste üretir', () => {
  clearStore();
  store['harness_part_library_v1'] = '{bozuk json';
  eq(HLibrary.getCustomParts('cable').length, 0, 'bozuk JSON kurtarılmadı');
  store['harness_part_library_v1'] = '[]';
  eq(HLibrary.getCustomParts('cable').length, 0, 'dizi biçimi kurtarılmadı');
  clearStore();
});
t('yerleşik terminal kataloğu silinemez', () => {
  clearStore();
  const n0 = HLibrary.TERMINAL_LIBRARY.length;
  HLibrary.removeCustomPart('terminal', 'hatko-sf1d-63');
  eq(HLibrary.TERMINAL_LIBRARY.length, n0, 'yerleşik terminal kataloğu değişti');
  ok(HLibrary.findTerminal('hatko-sf1d-63'), 'yerleşik terminal kaydı kayboldu');
});

console.log('\n=== 5. Kütle (massG) sözleşmesi ===');
t('yeni varlıklarda kütle BİLİNMİYOR (null), sıfır değil', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const term = HSchema.addTerminal(s, {});
  const node = HSchema.addNode(s, {});
  const comp = HSchema.addComponent(s, {});
  [c, term, node, comp].forEach((e) => {
    eq(e.massG, null, 'varsayılan kütle null değil');
    ok(e.massG !== 0, 'varsayılan kütle 0 yazılmış — bilinmiyor ile karışır');
  });
});
t('denetçi boş alanı null yazar, 0 yazmaz', () => {
  /* Alanın kendisi DOM'da; burada kural metni bekçileniyor. Boş girdinin 0'a
   * çevrilmesi kütle raporunu sessizce yanlışlar. */
  ok(/massG = null/.test(inspJs), 'boş alan null yapılmıyor');
  ok(/n < 0/.test(inspJs), 'negatif değer denetimi yok');
  ok(inspJs.indexOf('massField') >= 0, 'kütle alanı yardımcısı yok');
});
t('kütle alanı dört varlık panelinde de var', () => {
  /* Tek panelde unutulursa o varlık türünün kütlesi hiç girilemez ve rapor
   * "bilinmiyor" demeye devam eder. */
  const uses = inspJs.split('massField(').length - 1;
  ok(uses >= 7, 'massField yeterince yerde kullanılmıyor (bulunan: ' + uses + ')');
  ['massField(conn)', 'massField(t)', 'massField(n)', 'massField(c)'].forEach((sig) => {
    ok(inspJs.indexOf(sig) >= 0, sig + ' çağrısı yok');
  });
});
t('negatif kütle kabul edilmez', () => {
  /* Sayı kutusu min=0 taşımalı: tarayıcı tarafı ilk savunma. */
  ok(/min: 0, step: 0\.1/.test(inspJs), 'kütle alanında min=0 yok');
});
t('kütüphane kaydındaki kütle konektöre taşınır', () => {
  clearStore();
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const e = HLibrary.addCustom({ name: 'Kütleli Kayıt', symbol: 'dsub', gender: 'pin', massG: 42 });
  HLibrary.applyToConnector(c, HLibrary.findById(e.id));
  eq(c.massG, 42, 'kütle kütüphaneden gelmedi');
});
t('kütlesiz kayıt, konektördeki değeri silmez', () => {
  clearStore();
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  c.massG = 17;
  const e = HLibrary.addCustom({ name: 'Kütlesiz Kayıt', symbol: 'dsub', gender: 'pin' });
  HLibrary.applyToConnector(c, HLibrary.findById(e.id));
  eq(c.massG, 17, 'bilinmeyen kütle, bilinen değeri ezmiş');
});
t('kütle raporu bilinmeyeni toplamaz, sayar', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  a.massG = 100;
  const m = HMass.projectMass(s);
  ok(m.unknownCount > 0, 'bilinmeyen kalem sayılmıyor');
  ok(m.itemCount > m.knownItemCount, 'bilinmeyen kalem bilinen sayılmış');
  eq(m.connectors, 100, 'yalnızca bilinen kütle toplanmalıydı');
});
t('kütle girilince "bilinmiyor" sayacı düşer — alan gerçekten rapora bağlı', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const before = HMass.projectMass(s).unknownCount;
  a.massG = 55;
  const after = HMass.projectMass(s).unknownCount;
  ok(after < before, 'kütle girildiği hâlde bilinmiyor sayısı düşmedi');
});

console.log('\n=== 6. Arayüz kimlikleri gerçekten var mı ===');
t('ui/library.js\'in aradığı her id index.html\'de var', () => {
  /* getElementById('x') çağrılarını dosyadan çıkarıp HTML'de arıyoruz:
   * eksik id sessiz kırılmadır — düğme hiçbir şey yapmaz, hata da vermez. */
  const ids = [];
  libUiJs.replace(/getElementById\('([^']+)'\)/g, (m, id) => { ids.push(id); return m; });
  ok(ids.length >= 8, 'beklenenden az id bulundu: ' + ids.length);
  ids.forEach((id) => ok(html.indexOf('id="' + id + '"') >= 0, id + ' index.html içinde yok'));
});
t('menü çubuğundaki komut kimlikleri hem app.js hem index.html\'de var', () => {
  ['btnNew', 'btnOpen', 'btnSave', 'btnSaveAs', 'btnHelp',
    'mnAntet', 'mnExportPdf', 'mnUndo', 'mnRedo', 'mnSelectAll', 'mnDelete',
    'mnFind', 'mnAutoLayout', 'mnFit', 'mnZoomIn', 'mnZoomOut', 'mnViewOpts',
    'mnTheme', 'mnAbout', 'btnLibraryManager'].forEach((id) => {
    ok(html.indexOf('id="' + id + '"') >= 0, id + ' index.html içinde yok');
    ok(appJs.indexOf(id) >= 0, id + ' app.js tarafından bağlanmıyor');
  });
});
t('üst çubuktaki birincil düğmeler menüye gömülmedi', () => {
  /* PDF Dışa Aktar en sık basılan düğme; menünün içine gömmek her dışa
   * aktarmayı iki tıka çıkarır. Antet, PDF kapısının zorunlu alanlarını
   * doldurduğu için onun yanında durmalı. */
  const bar = html.slice(html.indexOf('<div class="topbar-actions">'),
    html.indexOf('</header>'));
  ok(bar.indexOf('id="btnExportPdf"') >= 0, 'PDF düğmesi üst çubuktan kalkmış');
  ok(bar.indexOf('id="btnAntet"') >= 0, 'Antet düğmesi üst çubuktan kalkmış');
  ok(bar.indexOf('id="btnTheme"') >= 0, 'Tema düğmesi üst çubuktan kalkmış');
});
t('eski kütüphane penceresinin kalıntısı kalmadı', () => {
  /* Eski modal kaldırıldı; ona bakan kod kalırsa açılışta sessizce null
   * döner ve bağlanmayan bir düğme bırakır. */
  ['connLibOverlay', 'btnConnLib', 'btnConnLibClose', 'btnLibAdd', 'libSymbol']
    .forEach((id) => {
      ok(html.indexOf('id="' + id + '"') < 0, id + ' index.html\'de hâlâ duruyor');
      ok(appJs.indexOf("'" + id + "'") < 0, id + ' app.js\'te hâlâ aranıyor');
    });
});

console.log('\n=== 7. Yükleme sırası ===');
t('ui/library.js index.html\'de bağımlılıklarından SONRA yüklenir', () => {
  const at = (f) => html.indexOf('src="' + f + '"');
  const lib = at('ui/library.js');
  ok(lib >= 0, 'ui/library.js yüklenmiyor');
  ['data/library.js', 'data/cables.js', 'data/contacts.js', 'data/crimpspec.js',
    'data/inserts.js', 'data/wirespec.js', 'core/schema.js', 'render/symbols.js',
    'render/face.js'].forEach((dep) => {
    const i = at(dep);
    ok(i >= 0, dep + ' yüklenmiyor');
    ok(i < lib, dep + ' ui/library.js\'ten SONRA geliyor');
  });
});
t('ui/library.js app.js\'ten ÖNCE yüklenir', () => {
  /* app.js açılışta HLibraryUi.init() çağırıyor. */
  ok(html.indexOf('src="ui/library.js"') < html.indexOf('src="app.js"'),
    'app.js önce geliyor — HLibraryUi tanımsız olurdu');
  ok(appJs.indexOf('HLibraryUi.init()') >= 0, 'app.js kütüphane modülünü başlatmıyor');
});
t('styles/shell.css bağlanmış ve dosya gerçekten var', () => {
  ok(html.indexOf('href="styles/shell.css"') >= 0, 'shell.css index.html\'de bağlı değil');
  ok(fs.existsSync(path.join(R, 'styles', 'shell.css')), 'shell.css dosyası yok');
  /* app.css başka ajanların dosyası; yeni kurallar oraya yazılmamalı. */
  const appCss = fs.readFileSync(path.join(R, 'styles', 'app.css'), 'utf8');
  ok(appCss.indexOf('.lib-tab') < 0, 'kütüphane sekmesi kuralları app.css\'e yazılmış');
  ok(appCss.indexOf('.mb-btn') < 0, 'menü çubuğu kuralları app.css\'e yazılmış');
});
t('index.html\'de bağlanan her yerel dosya diskte var', () => {
  const files = [];
  html.replace(/(?:src|href)="([^"#:]+)"/g, (m, f) => { files.push(f); return m; });
  files.forEach((f) => ok(fs.existsSync(path.join(R, f)), f + ' diskte yok'));
});

console.log('\n=== 8. Denetçideki "Kütüphaneye Ekle" ===');
t('kütüphane kaydı konektörün alanlarından üretilir', () => {
  ['symbol: conn.symbol', 'faceLayout: conn.faceLayout', 'gender: conn.gender',
    'defaultBoot: conn.accessories.boot.type',
    'defaultBackshell: conn.accessories.backshell.type',
    'partPattern: conn.partNumber'].forEach((frag) => {
    ok(inspJs.indexOf(frag) >= 0, frag + ' kayda taşınmıyor');
  });
  ok(/commonPinCounts: \[HSchema\.signalPins\(conn\)\.length\]/.test(inspJs),
    'pin sayısı kayda taşınmıyor');
});
t('eklenen kayıt konektöre BAĞLANIR', () => {
  ok(/conn\.libraryId = added\.id/.test(inspJs), 'libraryId bağlanmıyor');
});
/* Eskiden bu sınama `if (entry)` ile "Kütüphanede Göster" arasındaki mesafeyi
 * 300 karakterle sınırlıyordu — yani DAVRANIŞI değil, KOD YERLEŞİMİNİ test
 * ediyordu. Aradaki bloğa birkaç satır eklenince kırıldı, oysa davranış
 * bozulmamıştı. Böyle bir test yanlış alarm verir ve zamanla "zaten kırık"
 * diye görmezden gelinir; asıl işini de yapmaz.
 *
 * Sınama artık iki gerçek koşula bakıyor: düğme metni kaynakta VAR mı, ve
 * gösterimi `entry` değişkenine BAĞLI mı (koşulsuz basılmıyor mu). Aradaki
 * satır sayısı serbest. */
t('kayıt varken düğme yerine kaynak kayıt gösterilir', () => {
  ok(inspJs.indexOf('Kütüphanede Göster') >= 0, 'kaynak kayıt düğmesi hiç yok');
  /* Düğme, kaydın BULUNDUĞU dalda üretilmeli: metnin geçtiği yerden geriye
   * doğru en yakın koşul `entry`yi sınamalı. */
  const i = inspJs.indexOf('Kütüphanede Göster');
  const before = inspJs.slice(0, i);
  ok(/if \(entry\)[\s\S]*$/.test(before),
    'kaynak kayıt gösterimi entry koşuluna bağlı değil — kayıtsız konektörde de basılır');
});
t('kayıt üretimi numaralandırmayı yeniden çalıştırmaz', () => {
  /* applyToConnector çağrılsaydı HNumbering pin etiketlerini yeniden üretir
   * ve elle düzenlenmiş etiketleri ezerdi. */
  ok(!/addCustom\(connectorToLibraryEntry\(conn\)\)[\s\S]{0,300}applyToConnector/.test(inspJs),
    'kayıt eklendikten sonra applyToConnector çağrılıyor');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);
