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
  'render/face.js', 'data/backshells.js', 'data/library-imported.js', 'data/library.js', 'data/wirespec.js', 'data/inserts.js', 'data/cables.js',
  'core/migrate.js', 'core/mass.js'].forEach(load);

const { HSchema, HLibrary, HMass } = sandbox;

const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(R, 'app.js'), 'utf8');
const libUiJs = fs.readFileSync(path.join(R, 'ui', 'library.js'), 'utf8');
const inspJs = fs.readFileSync(path.join(R, 'ui', 'inspector.js'), 'utf8');
const shellCss = fs.readFileSync(path.join(R, 'styles', 'shell.css'), 'utf8');

/* ui/library.js YALNIZCA METİN OLARAK OKUNMUYOR, ÇALIŞTIRILIYOR DA.
 *
 * NEDEN: dosya yüklenirken DOM'a hiç dokunmaz (sekme tanımları, gruplama ve
 * süzgeç saf veri/saf fonksiyondur; document çağrıları ancak render sırasında
 * çalışır). Bu yüzden HLibraryUi'yi burada gerçekten kurup nesnelerine
 * bakabiliyoruz.
 *
 * NEDEN ÖNEMLİ: "formda EHSİM alanı var mı" sorusunu kaynak metninde regex
 * arayarak yanıtlamak, DAVRANIŞI değil KOD YERLEŞİMİNİ ölçer — alan yanlış
 * sekmenin form dizisine yazılsa bile regex geçerdi. Asıl kusur tam da buydu:
 * alan dosyada VARDI ama yalnızca bir sekmede. */
load('ui/library.js');
const { HLibraryUi } = sandbox;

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
  ['data/library-imported.js', 'data/library.js', 'data/cables.js', 'data/contacts.js', 'data/crimpspec.js',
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
  files.forEach((f) => ok(fs.existsSync(path.join(R, f.split(/[?#]/, 1)[0])), f + ' diskte yok'));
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
  /* İFADENİN ŞEKLİNE KARIŞILMAZ, atamanın yapıldığına bakılır. Eskiden
     `added.id` metni şart koşuluyordu; kütüphane sunucuya taşınıp yazma
     eşzamansız olunca ifade değişti ve davranış bozulmadığı halde test
     kırıldı — aşağıdaki yorumun şikâyet ettiği kusurun aynısı. */
  ok(/conn\.libraryId\s*=\s*[^;]*\b(added|kayit)\b/.test(inspJs),
    'eklenen kaydın kimliği konektöre bağlanmıyor');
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

/* ============================================================================
 * 9. EHSİM STOK NO — ASIL KUSUR
 *
 * Alan eskiden YALNIZCA backshell formundaydı. Detay görünümü onu gösteriyor,
 * core/derive.js malzeme listesine yazıyor, applyToConnector konektöre
 * taşıyordu — ama kullanıcı hiçbir yerden GİREMİYORDU. Yani veri yolu baştan
 * sona hazırdı, tek eksik giriş kutusuydu.
 *
 * Bu yüzden sınama SEKME SEKME yapılır: tek bir sekmede alanın bulunması
 * kusurun tekrarını engellemez.
 * ========================================================================== */

const EDITABLE_TABS = ['connectors', 'terminals', 'cables', 'contacts', 'backshells'];
const READONLY_TABS = ['inserts', 'wirespec', 'crimp'];
const tabDef = (id) => HLibraryUi.TABS.find((t) => t.id === id);

console.log('\n=== 9. EHSİM Stok No alanı ===');
t('modül yüklenip sekme tanımlarını dışa veriyor', () => {
  ok(HLibraryUi, 'HLibraryUi kurulmadı');
  ok(Array.isArray(HLibraryUi.TABS), 'TABS dizi değil');
  eq(HLibraryUi.TABS.length, 8, 'sekme sayısı değişmiş');
});
t('DÜZENLENEBİLİR HER sekmenin formunda ehsimStockNo alanı var', () => {
  EDITABLE_TABS.forEach((id) => {
    const def = tabDef(id);
    ok(def, id + ' sekmesi yok');
    ok(Array.isArray(def.form), id + ' sekmesinde form yok');
    const f = def.form.filter((x) => x.key === 'ehsimStockNo');
    eq(f.length, 1, id + ' sekmesinde ehsimStockNo alanı yok/çift');
    ok(f[0].tr && f[0].tr.indexOf('EHSİM') >= 0, id + ': alan etiketi EHSİM demiyor');
    ok(!f[0].num, id + ': stok no sayı kutusu olmamalı (harf içerebilir)');
  });
});
t('salt okunur üç sekmede form YOK (gerekçe korundu)', () => {
  READONLY_TABS.forEach((id) => {
    const def = tabDef(id);
    ok(def, id + ' sekmesi yok');
    ok(!def.form, id + ': salt okunur sekmeye form eklenmiş');
    ok(def.readOnlyNote && def.readOnlyNote.length > 40, id + ': gerekçe metni kaybolmuş');
  });
});
t('konektör formu stok numarasını kayda AYNI ADLA taşır', () => {
  /* build() form değerlerini kütüphane kaydına çevirir. Ad değişirse
   * applyToConnector ve core/derive.js zinciri sessizce kopar. */
  const entry = tabDef('connectors').build({
    name: 'Stoklu Konektör', ehsimStockNo: 'EHS-12345', massG: null
  });
  eq(entry.ehsimStockNo, 'EHS-12345', 'stok no kayda taşınmadı');
});
t('konektörde girilen stok no saklanıp geri okunuyor', () => {
  clearStore();
  const entry = tabDef('connectors').build({
    name: 'Stoklu Konektör', ehsimStockNo: 'EHS-12345', massG: null
  });
  const added = HLibrary.addCustom(entry);
  ok(added, 'kayıt eklenmedi');
  eq(HLibrary.findById(added.id).ehsimStockNo, 'EHS-12345', 'depodan geri okunamadı');
});
t('konektöre uygulanınca stok no konektöre geçer (BOM zinciri)', () => {
  clearStore();
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const added = HLibrary.addCustom(tabDef('connectors').build({
    name: 'Stok Zinciri', ehsimStockNo: 'EHS-777', massG: null
  }));
  HLibrary.applyToConnector(c, HLibrary.findById(added.id));
  eq(c.ehsimStockNo, 'EHS-777', 'stok no konektöre taşınmadı');
});
t('terminal / kablo / kontak / backshell kayıtlarında da saklanıyor', () => {
  clearStore();
  const CAT = { terminals: 'terminal', cables: 'cable', contacts: 'contact', backshells: 'backshell' };
  Object.keys(CAT).forEach((tab) => {
    const cat = CAT[tab];
    const added = HLibrary.addCustomPart(cat, { name: tab + ' kaydı', ehsimStockNo: 'EHS-' + cat });
    ok(added, cat + ': kayıt eklenmedi');
    const back = HLibrary.getCustomParts(cat).find((e) => e.id === added.id);
    eq(back.ehsimStockNo, 'EHS-' + cat, cat + ': stok no geri okunamadı');
  });
});
t('boş stok no null olur — "girilmiş ama boş" diye ikinci bir durum doğmaz', () => {
  clearStore();
  const a = HLibrary.addCustom(tabDef('connectors').build({ name: 'Boş Stok', ehsimStockNo: '   ', massG: null }));
  eq(HLibrary.findById(a.id).ehsimStockNo, null, 'boşluk metni null yapılmamış');
  const b = HLibrary.addCustomPart('cable', { name: 'Boş Stok Kablo', ehsimStockNo: '' });
  eq(HLibrary.getCustomParts('cable')[0].ehsimStockNo, null, 'boş metin null yapılmamış');
});
t('stok no DETAY dökümünde de görünür (girilebilir + görülebilir)', () => {
  clearStore();
  const added = HLibrary.addCustom(tabDef('connectors').build({
    name: 'Detayda Görünsün', ehsimStockNo: 'EHS-VIS', massG: null
  }));
  [['connectors', added.id]].forEach(([tab, id]) => {
    const def = tabDef(tab);
    const row = def.rows().find((r) => r.id === id);
    ok(row, tab + ': satır bulunamadı');
    const pair = def.detail(row).find((p) => p[0] === 'EHSİM Stok No');
    ok(pair, tab + ': detayda EHSİM Stok No satırı yok');
    eq(pair[1], 'EHS-VIS', tab + ': detayda yanlış değer');
  });
  /* Parça kategorilerinde de aynı satır olmalı. */
  [['terminals', 'terminal'], ['cables', 'cable'], ['contacts', 'contact'], ['backshells', 'backshell']]
    .forEach(([tab, cat]) => {
      const rec = HLibrary.addCustomPart(cat, { name: tab + ' detay', ehsimStockNo: 'EHS-D' });
      const def = tabDef(tab);
      const row = def.rows().find((r) => r.id === rec.id);
      ok(row, tab + ': kullanıcı satırı listede yok');
      const pair = def.detail(row).find((p) => p[0] === 'EHSİM Stok No');
      ok(pair, tab + ': detayda EHSİM Stok No satırı yok');
      eq(pair[1], 'EHS-D', tab + ': detayda yanlış değer');
    });
});

/* ============================================================================
 * 10. KATEGORİ GRUPLAMA
 *
 * Kategori verisi (HLibrary.CATEGORIES + kayıtlardaki `category`) BAŞKA bir
 * dosyadan gelir. Arayüz onun VARLIĞINA bağımlı olamaz: yoksa eski düz liste
 * görünmeli, çökmemeli. Varsa da hiçbir kayıt yutulmamalı.
 * ========================================================================== */

/* Anlaşılan kimlikler. Buradaki liste bir SÖZLEŞMEDİR: data/library.js aynı
 * kimlikleri kullanmazsa gruplar boşalır ve her şey "Kategorisiz"e düşer. */
const AGREED_CATEGORY_IDS = ['circular-mil', 'circular-ind', 'dsub', 'rect-crimp',
  'heavy-duty', 'rf-coax', 'power', 'data', 'terminal-block', 'junction', 'audio', 'header', 'fiber'];

const FIXTURE_CATEGORIES = AGREED_CATEGORY_IDS.map((id) => ({ id, tr: id.toUpperCase(), note: '' }));

/* CATEGORIES'i geçici olarak yerine koyar; test bitince ESKİ HÂLİNE döner —
 * aksi hâlde koruma testi (kategorisiz durum) kendinden sonraki testleri
 * kirletirdi. */
function withCategories(list, fn) {
  const had = Object.prototype.hasOwnProperty.call(HLibrary, 'CATEGORIES');
  const prev = HLibrary.CATEGORIES;
  if (list === null) delete HLibrary.CATEGORIES; else HLibrary.CATEGORIES = list;
  try { fn(); } finally {
    if (had) HLibrary.CATEGORIES = prev; else delete HLibrary.CATEGORIES;
  }
}

const row = (id, category) => ({ id, name: id, sub: '', pn: 'PN-' + id, category, pinCounts: [], custom: false });

console.log('\n=== 10. Kategori gruplama ===');
t('CATEGORIES YOKKEN arayüz çökmez — gruplama sessizce kapanır', () => {
  withCategories(null, () => {
    eq(HLibraryUi.groupRows([row('a', ''), row('b', 'dsub')]), null,
      'kategori verisi yokken gruplama null dönmedi');
    /* Düz liste yolu hâlâ çalışıyor mu: satır süzgeci kategoriden bağımsız. */
    eq(HLibraryUi.filterRows([row('a', ''), row('b', 'dsub')], '', null).length, 2);
  });
});
t('CATEGORIES boş dizi / bozuk değer de korumayı tetikler', () => {
  [[], null, undefined, 'dsub', {}].forEach((bad) => {
    withCategories(bad, () => {
      eq(HLibraryUi.groupRows([row('a', 'dsub')]), null, 'bozuk CATEGORIES gruplamayı kapatmadı: ' + JSON.stringify(bad));
    });
  });
});
t('gruplama HİÇBİR kaydı yutmaz (grup toplamları = kayıt sayısı)', () => {
  withCategories(FIXTURE_CATEGORIES, () => {
    const rows = [row('a', 'dsub'), row('b', 'dsub'), row('c', 'rf-coax'),
      row('d', ''), row('e', 'uydurma-kategori'), row('f', 'power')];
    const groups = HLibraryUi.groupRows(rows);
    ok(groups, 'gruplama yapılmadı');
    const total = groups.reduce((n, g) => n + g.rows.length, 0);
    eq(total, rows.length, 'gruplarda kayıp/çift kayıt var');
    /* Aynı kayıt iki gruba düşmemeli. */
    const seen = {};
    groups.forEach((g) => g.rows.forEach((r) => {
      ok(!seen[r.id], r.id + ' birden fazla grupta');
      seen[r.id] = true;
    }));
  });
});
t('kategorisiz ve TANINMAYAN kategoriler "Kategorisiz" grubunda toplanır', () => {
  withCategories(FIXTURE_CATEGORIES, () => {
    const rows = [row('a', ''), row('b', 'uydurma-kategori'), row('c', 'dsub')];
    const groups = HLibraryUi.groupRows(rows);
    const other = groups.find((g) => g.tr === 'Kategorisiz');
    ok(other, '"Kategorisiz" grubu yok — kayıtlar gizlenmiş olurdu');
    eq(other.rows.length, 2, 'kategorisiz kayıt sayısı yanlış');
    ok(groups.indexOf(other) === groups.length - 1, '"Kategorisiz" en sonda değil');
  });
});
t('boş kategori başlığı basılmaz, dolu olan hiçbiri düşmez', () => {
  withCategories(FIXTURE_CATEGORIES, () => {
    const groups = HLibraryUi.groupRows([row('a', 'dsub'), row('b', 'power')]);
    eq(groups.length, 2, 'boş gruplar da basılmış');
    eq(groups.map((g) => g.id).sort().join(','), 'dsub,power');
  });
});
t('grup başlığı kayıt sayısını taşır', () => {
  withCategories(FIXTURE_CATEGORIES, () => {
    const groups = HLibraryUi.groupRows([row('a', 'dsub'), row('b', 'dsub'), row('c', 'power')]);
    const d = groups.find((g) => g.id === 'dsub');
    eq(d.rows.length, 2, 'grup sayacı yanlış');
    ok(d.tr, 'grup başlığında Türkçe ad yok');
  });
});
t('arama TÜM gruplarda çalışır — sonuç birden çok kategoriye yayılabilir', () => {
  withCategories(FIXTURE_CATEGORIES, () => {
    const rows = [
      { id: 'x1', name: 'Şık Fiş', sub: '', pn: 'D38999/26', category: 'circular-mil', pinCounts: [], custom: false },
      { id: 'x2', name: 'Başka Şey', sub: '', pn: 'DE-9', category: 'dsub', pinCounts: [], custom: false },
      { id: 'x3', name: 'Sik Priz', sub: '', pn: 'PN-3', category: 'power', pinCounts: [], custom: false }
    ];
    /* "sik" -> Türkçe sadeleştirmesiyle "Şık" ve "Sik" ikisini de bulmalı. */
    const hit = HLibraryUi.filterRows(rows, 'sik', null);
    eq(hit.length, 2, 'arama sadeleştirmesi bozulmuş');
    const groups = HLibraryUi.groupRows(hit);
    eq(groups.length, 2, 'eşleşmeler tek gruba sıkışmış');
    eq(groups.reduce((n, g) => n + g.rows.length, 0), hit.length, 'gruplama arama sonucundan kayıt düşürdü');
  });
});
t('gerçek konektör kayıtları gruplanınca da hiçbiri kaybolmuyor', () => {
  clearStore();
  HLibrary.addCustom({ name: 'Kategorisiz Kullanıcı Kaydı', symbol: 'dsub', gender: 'pin' });
  withCategories(FIXTURE_CATEGORIES, () => {
    const rows = tabDef('connectors').rows();
    const groups = HLibraryUi.groupRows(rows);
    eq(groups.reduce((n, g) => n + g.rows.length, 0), rows.length,
      'yerleşik katalog gruplanırken kayıt kayboldu');
  });
  clearStore();
});
t('kategori kimlikleri anlaşılan listeyle uyumlu (veri geldiğinde)', () => {
  /* data/library.js bu iş sırasında BAŞKA bir ajanda; CATEGORIES henüz
   * gelmemiş olabilir. Geldiğinde kimlikler sözleşmeye uymalı, yoksa her
   * kayıt "Kategorisiz"e düşer ve gruplama işe yaramaz. */
  if (!Array.isArray(HLibrary.CATEGORIES) || !HLibrary.CATEGORIES.length) {
    console.log('      (CATEGORIES henüz yok — koruma devrede, sözleşme sınanamadı)');
    return;
  }
  HLibrary.CATEGORIES.forEach((c) => {
    ok(c && c.id, 'kimliksiz kategori kaydı');
    ok(c.tr, c.id + ': Türkçe ad yok');
    ok(AGREED_CATEGORY_IDS.indexOf(c.id) >= 0, c.id + ' anlaşılan kimlik listesinde yok');
  });
  /* Kategorisi olmayan yerleşik konektör kalmamalı; kalırsa "Kategorisiz"
   * grubu yerleşik katalogla dolar. */
  const orphan = HLibrary.BUILTIN.filter((e) => !e.category);
  ok(orphan.length === 0, orphan.length + ' yerleşik konektörde kategori yok: ' +
    orphan.slice(0, 5).map((e) => e.id).join(', '));
});

/* ============================================================================
 * 11. HIZLI SÜZGEÇLER (cinsiyet · pin sayısı · kaynak)
 *
 * Süzgeç saf bir fonksiyondur (filterRows); modül durumuna dokunmaz. Bu
 * yüzden DOM olmadan sınanabiliyor.
 * ========================================================================== */

const frow = (id, gender, pinCounts, custom) => ({
  id, name: id, sub: '', pn: 'PN-' + id, gender, pinCounts, custom, category: ''
});

console.log('\n=== 11. Hızlı süzgeçler ===');
t('cinsiyet süzgeci yalnızca eşleşenleri bırakır', () => {
  const rows = [frow('a', 'pin', [], false), frow('b', 'socket', [], false), frow('c', 'pin', [], false)];
  eq(HLibraryUi.filterRows(rows, '', { gender: 'pin' }).length, 2);
  eq(HLibraryUi.filterRows(rows, '', { gender: 'socket' }).length, 1);
  eq(HLibraryUi.filterRows(rows, '', { gender: '' }).length, 3, 'boş süzgeç eleme yapmamalı');
});
t('pin sayısı süzgeci BİLİNMEYENİ elemez', () => {
  /* Boş pinCounts "bu sayıyı desteklemiyor" değil "bilinmiyor" demektir;
   * elenirse kullanıcının kendi kayıtları süzgeç açılır açılmaz topluca
   * kaybolurdu (form commonPinCounts'u boş bırakıyor). */
  const rows = [frow('a', 'pin', [9, 15], false), frow('b', 'pin', [37], false), frow('c', 'pin', [], true)];
  const out = HLibraryUi.filterRows(rows, '', { pins: '9' });
  eq(out.length, 2, 'bilinmeyen pin sayılı kayıt elenmiş ya da eşleşme kaçmış');
  eq(out.map((r) => r.id).sort().join(','), 'a,c');
});
t('kaynak süzgeci yerleşik ile kullanıcı kaydını ayırır', () => {
  const rows = [frow('a', 'pin', [], false), frow('b', 'pin', [], true)];
  eq(HLibraryUi.filterRows(rows, '', { source: 'user' }).map((r) => r.id).join(','), 'b');
  eq(HLibraryUi.filterRows(rows, '', { source: 'builtin' }).map((r) => r.id).join(','), 'a');
});
t('Montaj ve aile filtrelenir, aile adı ve ayraçsız P/N aranır', () => {
  const generic = { id:'group', name:'Grup', pn:'PHR-20', family:'JST PH', mount:'header' };
  const target = { id:'part', name:'Parça', pn:'PHR-2', family:'JST PH', mount:'inline' };
  const sibling = { id:'other', name:'Diğer', pn:'XHP-2', family:'JST XH', mount:'inline' };
  const rows = [generic,target,sibling];
  eq(HLibraryUi.filterRows(rows,'phr2',{}).map(value => value.id).join(','),'part,group');
  eq(HLibraryUi.filterRows(rows,'JST PH',{mount:'inline',family:'JST PH'}).map(value => value.id).join(','),'part');
});
t('süzgeçler ve arama birlikte çalışır (VE mantığı)', () => {
  const rows = [
    { id: 'a', name: 'Dairesel Fiş', sub: 'Glenair', pn: 'D38999', gender: 'pin', pinCounts: [19], custom: false, category: '' },
    { id: 'b', name: 'Dairesel Priz', sub: 'Glenair', pn: 'D38999', gender: 'socket', pinCounts: [19], custom: false, category: '' },
    { id: 'c', name: 'Dairesel Fiş', sub: 'Amphenol', pn: 'MS3106', gender: 'pin', pinCounts: [37], custom: false, category: '' }
  ];
  eq(HLibraryUi.filterRows(rows, 'dairesel', { gender: 'pin', pins: '19' }).map((r) => r.id).join(','), 'a');
  eq(HLibraryUi.filterRows(rows, 'glenair', {}).length, 2, 'arama üretici alanında çalışmıyor');
});
t('arama EHSİM stok numarasını da bulur (her sekmede)', () => {
  /* Depo/satın alma tarafı parçayı adıyla değil NUMARASIYLA arar. Numarayı
   * girip aratamamak, alanı yarım bırakmak olurdu. */
  clearStore();
  const konn = HLibrary.addCustom(tabDef('connectors').build({
    name: 'Aranacak Konektör', ehsimStockNo: 'EHS-ARA-1', massG: null
  }));
  ok(konn, 'kayıt eklenmedi');
  const crows = tabDef('connectors').rows();
  const hit = HLibraryUi.filterRows(crows, 'ehs-ara-1', null);
  eq(hit.length, 1, 'konektör stok numarasıyla bulunamadı');
  eq(hit[0].id, konn.id);

  [['terminals', 'terminal'], ['cables', 'cable'], ['contacts', 'contact'], ['backshells', 'backshell']]
    .forEach(([tab, cat]) => {
      const rec = HLibrary.addCustomPart(cat, { name: tab + ' ara', ehsimStockNo: 'EHS-ARA-' + cat });
      const found = HLibraryUi.filterRows(tabDef(tab).rows(), 'ehs-ara-' + cat, null);
      eq(found.length, 1, tab + ': stok numarasıyla bulunamadı');
      eq(found[0].id, rec.id, tab + ': yanlış kayıt bulundu');
    });
  clearStore();
});
t('katalog sekmeleri ilgili alanlarla süzülür, teknik tablolarda gereksiz kontroller yoktur', () => {
  const cases = {
    connectors: 'category', terminals: 'terminalType', cables: 'cableCategory',
    contacts: 'contactSize', backshells: 'accessoryRole', inserts: 'insertFamily'
  };
  Object.entries(cases).forEach(([id, key]) => {
    const def = tabDef(id);
    ok(def.filters.includes(key), id + ': ilgili süzgeç yok');
    const rows = def.rows();
    const value = rows.find((row) => row[key])?.[key];
    ok(value, id + ': süzülebilecek alan bulunamadı');
    const matches = HLibraryUi.filterRows(rows, '', { [key]: value });
    eq(matches.length, rows.filter((row) => row[key] === value).length, id + ': yanlış eşleşme sayısı');
    ok(matches.length < rows.length, id + ': süzgeç kayıtları ayırmadı');
  });
  ok(tabDef('connectors').group, 'konektör sekmesinde gruplama yok');
  ['wirespec', 'crimp'].forEach((id) => {
    ok(!tabDef(id).filters, id + ': süzgeç oraya sızmış');
  });
});

t('kategori ve pin sayısı birlikte süzülür; kategorisiz kayıtlar erişilebilir', () => {
  const rows = [
    { id: 'exact', category: 'dsub', pinCounts: [9] },
    { id: 'unknown', category: 'dsub', pinCounts: [] },
    { id: 'wrong', category: 'dsub', pinCounts: [15] },
    { id: 'other', category: 'power', pinCounts: [9] },
    { id: 'old', category: '', pinCounts: [] },
    { id: 'imported', category: 'old-category', pinCounts: [9] }
  ];
  eq(HLibraryUi.filterRows(rows, '', { category: 'dsub', pins: '9' }).map((row) => row.id).join(','), 'exact,unknown');
  eq(HLibraryUi.filterRows(rows, '', { category: '__uncategorized__' }).map((row) => row.id).join(','), 'old,imported');
});

t('kontak aramasında dişi kontak parça numarası da bulunur', () => {
  const rows = [
    { id: 'match', name: 'Kontak', pn: 'M39029/58-364', contactSize: '22D', extraNumbers: ['M39029/57-354'] },
    { id: 'wrong-size', name: 'Kontak', pn: 'M39029/58-365', contactSize: '20', extraNumbers: ['M39029/57-354'] }
  ];
  eq(HLibraryUi.filterRows(rows, 'm3902957354', { contactSize: '22D' }).map((row) => row.id).join(','), 'match');
});

t('kaynak ve alan teyidi, katalog kaydını kendiliğinden doğrulanmış yapmaz', () => {
  const rows = [
    { id: 'linked', raw: { source: 'https://example.invalid/datasheet', checkedFields: ['identity'], verified: false } },
    { id: 'approved', raw: { verified: false, sunucuDurum: 'dogrulanmis' } },
    { id: 'pending', raw: { verified: true, sunucuDurum: 'dogrulanmamis' } }
  ];
  eq(HLibraryUi.filterRows(rows, '', { evidence: 'sourceLink' }).map((row) => row.id).join(','), 'linked');
  eq(HLibraryUi.filterRows(rows, '', { evidence: 'approved' }).map((row) => row.id).join(','), 'approved');
  eq(HLibraryUi.filterRows(rows, '', { evidence: 'pending' }).map((row) => row.id).join(','), 'linked,pending');
});

/* ============================================================================
 * 12. "BU KONEKTÖRÜ KANVASA EKLE" ve GÖRSEL KURALLAR
 * ========================================================================== */

console.log('\n=== 12. Kanvasa doğrudan ekleme ve stil kuralları ===');
t('ekleme ui/diagram.js\'in GENEL API\'siyle yapılır', () => {
  /* Kütüphane, kanvas modülünün içine el atmaz; yalnızca dışa verilmiş
   * addConnector + setSelection kullanır ve kaydı HLibrary üzerinden uygular. */
  ok(/HDiagram\.addConnector\(\)/.test(libUiJs), 'HDiagram.addConnector çağrılmıyor');
  ok(/HLibrary\.applyToConnector\(conn, entry\)/.test(libUiJs), 'kayıt konektöre uygulanmıyor');
});
t('ekleme TEK geri alma adımı üretir', () => {
  /* addConnector kendi içinde onChange çağırır; batch kullanılmazsa iki ayrı
   * anlık görüntü oluşur ve tek Ctrl+Z kanvasta boş bir konektör bırakır. */
  ok(/HHistory\.batch\('kutuphaneden-konektor'/.test(libUiJs),
    'HHistory.batch ile tek adıma indirilmemiş');
});
t('kanvas modülü yoksa çökmez', () => {
  ok(/if \(!window\.HDiagram \|\| !HDiagram\.addConnector\)/.test(libUiJs),
    'HDiagram yokluğu denetlenmiyor');
});
t('yeni kütüphane sınıfları shell.css\'te, app.css\'te değil', () => {
  const appCss = fs.readFileSync(path.join(R, 'styles', 'app.css'), 'utf8');
  ['.lib-filters', '.lib-group', '.lib-detail-head', '.lib-add-btn', '.lib-cat-chip']
    .forEach((cls) => {
      ok(shellCss.indexOf(cls) >= 0, cls + ' shell.css\'te tanımlı değil');
      ok(appCss.indexOf(cls) < 0, cls + ' app.css\'e yazılmış (başka ajanın dosyası)');
    });
});
t('shell.css sabit renk kodu kullanmıyor', () => {
  /* Renkler styles/theme.css değişkenlerinden gelmeli; sabit kod açık/koyu
   * tema geçişinde geride kalır. rgba(255,255,255,…) menü çubuğunun bilinçli
   * saydam vurgusudur ve tema renginin ÜSTÜNE bindirilir. */
  const hex = shellCss.replace(/rgba\([^)]*\)/g, '').match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  eq(hex.length, 0, 'sabit renk kodu var: ' + hex.join(', '));
});
t('kullanılan her element id\'si hâlâ index.html\'de (süzgeç çubuğu id üretmiyor)', () => {
  const ids = [];
  libUiJs.replace(/getElementById\('([^']+)'\)/g, (m, id) => { ids.push(id); return m; });
  ok(ids.length >= 8, 'beklenenden az id: ' + ids.length);
  ids.forEach((id) => ok(html.indexOf('id="' + id + '"') >= 0, id + ' index.html içinde yok'));
});

/* ================= EHSİM stok numarası üstyazımı =================
 *
 * NEDEN AYRI BİR KATMAN: yerleşik kayıtlar dosyadan gelir ve düzenlenemez —
 * doğru karar, katalog verisi kullanıcı verisi değildir. Ama EHSİM stok
 * numarası TERSİDİR: kuruma özgüdür, dosyada bilinemez, `null` bırakılmıştır.
 * Düzenlenemez olması, 86 yerleşik kaydın hiçbirine numara yazılamaması
 * demekti. Üstyazım haritası bu tek istisnayı açar, dosyaya dokunmaz.
 */
console.log('\n=== EHSİM stok numarası (yerleşik kayıtta da yazılabilir) ===');

t('yerleşik kayda stok numarası yazılabiliyor', () => {
  clearStore();
  const e = HLibrary.findById('d38999-3-plug');
  ok(e && !e.custom, 'ön koşul: yerleşik kayıt olmalı');
  eq(e.ehsimStockNo, null, 'ön koşul: dosyada null olmalı — numara uydurulmamış');
  HLibrary.setStockNo('d38999-3-plug', 'EH-12345');
  eq(HLibrary.findById('d38999-3-plug').ehsimStockNo, 'EH-12345');
});

t('numara depoya yazılıyor ve KULLANICI kütüphanesinden AYRI duruyor', () => {
  clearStore();
  HLibrary.setStockNo('d38999-3-plug', 'EH-1');
  ok(store['harness_stockno_v1'], 'stok üstyazımı kendi anahtarına yazılmamış');
  /* Ayrı anahtar şart: aynı yere konsaydı kullanıcı kütüphanesini temizlemek
     yerleşiklere girilmiş numaraları da silerdi. */
  const inLib = String(store['harness_connector_library_v2'] || '');
  ok(inLib.indexOf('EH-1') < 0, 'stok numarası kullanıcı kütüphanesine sızmış');
});

t('boş değer numarayı TEMİZLER — bellekte de, diskte de', () => {
  /* İlk sürümde yalnız disk temizleniyordu: bellekteki kayıt eski numarayı
     tutmaya devam ediyor ve ekranda silinmiş görünmesine rağmen malzeme
     listesine geçiyordu. Silmenin de bir YAZMA olduğu unutulmuştu. */
  clearStore();
  HLibrary.setStockNo('d38999-3-plug', 'EH-2');
  HLibrary.setStockNo('d38999-3-plug', '');
  eq(HLibrary.findById('d38999-3-plug').ehsimStockNo, null, 'bellekte eski değer kalmış');
  const map = JSON.parse(store['harness_stockno_v1'] || '{}');
  ok(!('d38999-3-plug' in map), 'diskte üstyazım kalmış');
});

t('numara konektöre UYGULANINCA taşınıyor (BOM zinciri)', () => {
  clearStore();
  HLibrary.setStockNo('d38999-3-plug', 'EH-BOM');
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 6 });
  HLibrary.applyToConnector(c, HLibrary.findById('d38999-3-plug'));
  eq(c.ehsimStockNo, 'EH-BOM', 'stok numarası konektöre geçmedi — BOM zinciri kopuk');
});

t('kullanıcı kaydında da çalışıyor ve kendi deposuna yazılıyor', () => {
  clearStore();
  const e = HLibrary.addCustom({ name: 'Stok Testi', symbol: 'dsub', gender: 'pin' });
  HLibrary.setStockNo(e.id, 'EH-K1');
  eq(HLibrary.findById(e.id).ehsimStockNo, 'EH-K1');
  ok(String(store['harness_connector_library_v2']).indexOf('EH-K1') >= 0,
    'kullanıcı kaydının numarası kendi deposuna yazılmamış');
});

t('bozuk / eksik üstyazım deposu çökertmiyor', () => {
  clearStore();
  store['harness_stockno_v1'] = '{bozuk json';
  ok(HLibrary.all().length > 0, 'bozuk depo listeyi öldürdü');
  store['harness_stockno_v1'] = '["dizi","olmaz"]';
  ok(HLibrary.all().length > 0, 'dizi depo listeyi öldürdü');
  eq(HLibrary.setStockNo('', 'X'), false, 'kimliksiz yazma kabul edildi');
});

t('arayüz stok kutusunu YERLEŞİK kayıtta da çiziyor', () => {
  /* Asıl kusur "alan var ama yalnız kullanıcı kaydında" idi; sınama bu yüzden
     kaynak metninde değil, koşulun kendisinde. */
  const src = fs.readFileSync(path.join(R, 'ui', 'library.js'), 'utf8');
  ok(src.indexOf('HLibrary.setStockNo') >= 0, 'arayüz setStockNo çağırmıyor');
  ok(!/if \(r\.custom\)[\s\S]{0,200}lib-stock-box/.test(src),
    'stok kutusu yalnızca kullanıcı kaydında çiziliyor');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);
