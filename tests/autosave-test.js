/* Otomatik kayıt / kurtarma ve son açılan projeler (core/autosave.js) testleri
 *
 * Bu iki özelliğin ortak yanı, YANLIŞ ÇALIŞTIKLARINDA SESSİZ OLMALARIDIR:
 * kurtarma kaydı yazılmıyorsa kimse fark etmez — çökene kadar. Son açılanlar
 * listesi bozuksa Dosya menüsü açılmaz olur. Bu yüzden paket, özelliğin
 * "çalıştığını" değil, kırıldığında görünmeyecek noktaları bekçiler:
 *
 *   1. Kullanıcı kaydettiğinde kurtarma kaydı SİLİNİR (bayat kayıt = veri kaybı).
 *   2. Bozuk / eksik / yabancı kurtarma kaydı ÇÖKERTMEZ, null döner.
 *   3. Yazma kararı: erken yazmaz, geç kalmaz, gereksiz yazmaz.
 *   4. Son açılanlar: en fazla 10, tekrar yok, en son açılan başta.
 *   5. Kullanılan her element kimliği index.html'de GERÇEKTEN vardır.
 *   6. Mevcut davranış bozulmamıştır (kapanış uyarısı, PDF kapısı, geçmiş).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const R = path.join(ROOT, 'app', 'src', 'renderer');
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
  'core/migrate.js', 'data/teststd.js', 'core/derive.js', 'core/demo.js',
  'core/project-file.js', 'core/autosave.js'].forEach(load);

const { HSchema, HAutosave, HDemo } = sandbox;

const appJs = fs.readFileSync(path.join(R, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const mainJs = fs.readFileSync(path.join(ROOT, 'app', 'src', 'main.js'), 'utf8');
const preloadJs = fs.readFileSync(path.join(ROOT, 'app', 'src', 'preload.js'), 'utf8');

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* Yorum satırları ayıklanmış app.js: bir adın AÇIKLAMADA geçmesi çağrı
 * değildir. exportgate-test.js aynı yöntemi kullanıyor. */
const appCode = appJs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

console.log('\n=== Kurtarma kaydının biçimi ===');
t('makeRecord beklenen alanları üretir', () => {
  const rec = HAutosave.makeRecord(HDemo.build(), { filePath: 'C:\\p\\a.json', appVersion: '9.9.9' });
  eq(rec.format, HAutosave.FORMAT);
  eq(rec.recordVersion, HAutosave.RECORD_VERSION);
  eq(rec.filePath, 'C:\\p\\a.json');
  eq(rec.appVersion, '9.9.9');
  ok(rec.savedAt && !isNaN(new Date(rec.savedAt).getTime()), 'savedAt geçersiz');
  ok(rec.state, 'proje verisi taşınmıyor');
  ok(rec.itemCount > 0, 'demo projede öğe sayılmamış');
});
t('kayıt biçimi proje dosyasından ayırt edilebilir', () => {
  /* Kurtarma dosyası kullanıcının "Aç..." kipinde karşısına çıkabilir; ne
   * olduğu anlaşılmalı. Biçim kimliği bunun için var. */
  const rec = HAutosave.makeRecord(HSchema.createEmpty(), {});
  ok(rec.format && rec.format !== undefined, 'biçim kimliği yok');
  ok(!HSchema.createEmpty().format, 'proje dosyasında da aynı alan var — ayırt edilemez');
});
t('sayım her varlık türünü kapsar', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { refDes: 'J1', name: 'T', gender: 'pin', x: 0, y: 0, pinCount: 2 });
  const rec = HAutosave.makeRecord(s, {});
  HAutosave.ENTITY_KEYS.forEach((k) => ok(typeof rec.counts[k] === 'number', k + ' sayılmamış'));
  eq(rec.counts.connectors, 1);
  eq(rec.itemCount, 1);
});
t('makeRecord proje durumunu değiştirmez', () => {
  const s = HDemo.build();
  const before = JSON.stringify(s);
  HAutosave.makeRecord(s, { filePath: 'x' });
  eq(JSON.stringify(s), before, 'durum değişti');
});
t('kayıt JSON turundan sağ çıkar', () => {
  const rec = HAutosave.makeRecord(HDemo.build(), { filePath: 'C:\\p\\a.json' });
  const back = HAutosave.parseRecord(JSON.stringify(rec));
  ok(back, 'tur sonrası kayıt kayboldu');
  eq(back.filePath, 'C:\\p\\a.json');
  eq(back.itemCount, rec.itemCount);
});

console.log('\n=== Bozuk kurtarma kaydı çökertmez ===');
[
  ['null', null],
  ['undefined', undefined],
  ['boş metin', ''],
  ['yarım JSON', '{"format":"harness-autosave"'],
  ['JSON olmayan metin', 'merhaba dünya'],
  ['dizi', '[]'],
  ['sayı', '42'],
  ['yabancı biçim', JSON.stringify({ format: 'baska-uygulama', state: { meta: {} } })],
  ['biçim alanı yok', JSON.stringify({ state: { meta: {} } })],
  ['proje verisi yok', JSON.stringify({ format: 'harness-autosave', recordVersion: 1 })],
  ['proje verisi null', JSON.stringify({ format: 'harness-autosave', recordVersion: 1, state: null })],
  ['meta yok', JSON.stringify({ format: 'harness-autosave', recordVersion: 1, state: {} })],
  ['sürüm yok', JSON.stringify({ format: 'harness-autosave', state: { meta: {} } })],
  ['ileri sürüm', JSON.stringify({ format: 'harness-autosave', recordVersion: 999, state: { meta: {} } })]
].forEach(([label, raw]) => {
  t('parseRecord: ' + label + ' → null, istisna yok', () => {
    eq(HAutosave.parseRecord(raw), null, label + ' geçerli sayıldı');
  });
});
t('üç okuma yolunda UTF-8 BOM, geçerli eski gövde ve kopuk kurtarma denetimi ortak', () => {
  const state = HDemo.build();
  const rec = HAutosave.makeRecord(state);
  const withBom = value => '\uFEFF' + JSON.stringify(value);
  const read = sandbox.HProjectFile.read(withBom(state),sandbox.HMigrate.migrate);
  eq(read.state.wires.length,state.wires.length);
  ok(HAutosave.parseRecord(withBom(rec)),'UTF-8 BOM kurtarma reddedildi');
  const truncated = JSON.parse(JSON.stringify(rec));
  delete truncated.state.wires;
  eq(HAutosave.parseRecord(withBom(truncated)),null);
  const badLink = JSON.parse(JSON.stringify(rec));
  badLink.state.wires[0].endA.refId = 'MISSING-A';
  eq(HAutosave.parseRecord(withBom(badLink)),null);
  eq(HAutosave.parseRecord(withBom({...rec,state:{meta:{}}})),null);
});
t('validate her rette gerekçe verir', () => {
  [null, {}, { format: 'x' }, { format: HAutosave.FORMAT, recordVersion: 1 }].forEach((v) => {
    const r = HAutosave.validate(v);
    eq(r.ok, false);
    ok(r.reason && r.reason.length > 3, 'gerekçe yok');
  });
});
t('describe bozuk kayıtta da metin üretir', () => {
  /* Kip, kaydı ekrana basmadan önce describe() çağırır; burada atılacak bir
   * istisna açılışta uygulamayı kilitlerdi. */
  [null, {}, { counts: null, savedAt: 'çöp' }].forEach((v) => {
    const d = HAutosave.describe(v, Date.now());
    ok(typeof d.projectName === 'string' && d.projectName.length, 'proje adı yok');
    ok(typeof d.itemsText === 'string' && d.itemsText.length, 'içerik metni yok');
  });
});
t('describe kullanıcının sorduğu üç şeyi verir', () => {
  const rec = HAutosave.makeRecord(HDemo.build(), { filePath: 'C:\\proje\\demo.hwproj.json' });
  const d = HAutosave.describe(rec, Date.now());
  ok(d.projectName.length > 0, 'proje adı');
  ok(d.savedAtText.length > 0, 'zaman damgası');
  ok(/konektör/.test(d.itemsText), 'içerik özeti');
  eq(d.fileLabel, 'demo.hwproj.json');
});
t('boş projenin içeriği açıkça "boş" der', () => {
  const d = HAutosave.describe(HAutosave.makeRecord(HSchema.createEmpty(), {}), Date.now());
  ok(/boş/.test(d.itemsText), 'boş içerik gizlenmiş: ' + d.itemsText);
});

console.log('\n=== Yazma kararı (planWrite) ===');
const T0 = 1000000;
t('temiz belge yazılmaz', () => {
  eq(HAutosave.planWrite({ dirty: false, now: T0, lastEditAt: T0 - 99999 }).write, false);
});
t('düzenleme henüz tazeyken yazılmaz (debounce)', () => {
  const p = HAutosave.planWrite({ dirty: true, now: T0, lastEditAt: T0 - 500, lastWriteAt: null });
  eq(p.write, false, 'her tuş vuruşunda yazıyor');
  eq(p.reason, 'wait');
});
t('düzenleme durunca yazılır (debounce)', () => {
  const p = HAutosave.planWrite({ dirty: true, now: T0, lastEditAt: T0 - HAutosave.DEBOUNCE_MS, lastWriteAt: null });
  eq(p.write, true);
  eq(p.reason, 'debounce');
});
t('durmadan çalışan kullanıcıda aralık devreye girer', () => {
  /* Kullanıcı hiç durmuyor: her saniye düzenliyor, debounce hiç dolmuyor.
   * Aralık olmasaydı kurtarma kaydı HİÇ yazılmazdı — koruma tam da en çok
   * gerektiği durumda çalışmazdı. */
  const p = HAutosave.planWrite({
    dirty: true, now: T0, lastEditAt: T0 - 500, lastWriteAt: T0 - HAutosave.IDLE_INTERVAL_MS
  });
  eq(p.write, true);
  eq(p.reason, 'interval');
});
t('hiç yazılmamışsa aralık ilk düzenlemeden ölçülür', () => {
  const p = HAutosave.planWrite({
    dirty: true, now: T0, lastEditAt: T0 - HAutosave.IDLE_INTERVAL_MS - 1, lastWriteAt: null
  });
  eq(p.write, true, 'ilk yazma hiç yapılmıyor');
});
t('son düzenlemeden sonra zaten yazıldıysa tekrar yazılmaz', () => {
  const p = HAutosave.planWrite({
    dirty: true, now: T0, lastEditAt: T0 - 999999, lastWriteAt: T0 - 999998
  });
  eq(p.write, false, 'değişmemiş projeyi tekrar tekrar diske basıyor');
  eq(p.reason, 'up-to-date');
});
t('kirli ama düzenleme damgası yoksa yazılmaz', () => {
  eq(HAutosave.planWrite({ dirty: true, now: T0, lastEditAt: null, lastWriteAt: null }).write, false);
});
t('planWrite bozuk girdide çökmez', () => {
  [undefined, null, {}, { dirty: true }, { dirty: true, now: 'x', lastEditAt: 'y' }].forEach((c) => {
    const p = HAutosave.planWrite(c);
    ok(typeof p.write === 'boolean', 'write bayrağı yok');
  });
});
t('varsayılan zamanlamalar makul aralıkta', () => {
  /* Değerler ayarlanabilir ama sessizce saçmalaşmamalı: debounce saniyeler,
   * aralık dakikalar mertebesinde olmalı. */
  ok(HAutosave.DEBOUNCE_MS >= 1000 && HAutosave.DEBOUNCE_MS <= 30000, 'debounce: ' + HAutosave.DEBOUNCE_MS);
  ok(HAutosave.IDLE_INTERVAL_MS >= 5000 && HAutosave.IDLE_INTERVAL_MS <= 600000, 'aralık: ' + HAutosave.IDLE_INTERVAL_MS);
  ok(HAutosave.IDLE_INTERVAL_MS > HAutosave.DEBOUNCE_MS, 'aralık debounce\'tan kısa');
});

console.log('\n=== Kaydedince kurtarma kaydı silinir ===');
t('clearDirty() kurtarma kaydını siler', () => {
  /* Bu davranış app.js tarafındadır (DOM ve depolama gerektirir), ama
   * kaybolursa hiçbir test kırılmaz ve kullanıcı bir sonraki açılışta BAYAT
   * bir kopyayı kurtarma diye önerilir. Bu yüzden bağ burada bekçileniyor. */
  const m = appCode.match(/function clearDirty\(\)[\s\S]*?\n  \}/);
  ok(m, 'clearDirty bulunamadı');
  ok(m[0].indexOf('recoveryClear(') >= 0, 'clearDirty kurtarma kaydını silmiyor');
});
t('kaydetme yolu clearDirty üzerinden geçer', () => {
  const m = appCode.match(/async function performSaveProject\([\s\S]*?\n  \}/);
  ok(m, 'saveProject bulunamadı');
  ok(m[0].indexOf('clearDirty()') >= 0, 'kaydetmede clearDirty çağrılmıyor');
});
t('kurtarma kararı verilmeden kayıt silinmez', () => {
  /* Açılış sırası tuzağı: loadState(demo) → clearDirty() → silme. Bayrak
   * olmasaydı, kullanıcıya sorulmadan kurtarılacak iş silinirdi. */
  ok(appCode.indexOf('autosaveArmed') >= 0, 'açılış koruma bayrağı yok');
  const m = appCode.match(/function clearDirty\(\)[\s\S]*?\n  \}/);
  ok(/if \(autosaveArmed\)/.test(m[0]), 'clearDirty bayrağı denetlemiyor');
});
t('kurtarma kaydı ÖNCE okunur, sonra silinir', () => {
  const m = appCode.match(/async function offerRecovery\(manual\)[\s\S]*?\n  \}/);
  ok(m, 'initAutosave bulunamadı');
  ok(m[0].indexOf('recoveryRecords()') < m[0].indexOf('recoveryClear('), 'okumadan önce siliniyor');
});
t('"Yoksay" gerçekten siler', () => {
  const m = appCode.match(/async function offerRecovery\(manual\)[\s\S]*?\n  \}/);
  ok(m[0].indexOf('recoveryClear(') >= 0, 'yoksayınca kayıt yerinde kalıyor');
});
t('kapanışta kurtarma dosyası korunur (main.js)', () => {
  const m = mainJs.match(/mainWindow\.on\('close'[\s\S]*?\n  \}\);/);
  ok(m, 'close işleyicisi bulunamadı');
  ok(m[0].indexOf('clearRecoverySync()') < 0, 'kapanış kurtarma kopyasını siliyor');
});

console.log('\n=== Otomatik kayıt kullanıcının dosyasına yazmaz ===');
t('kurtarma yazma yolu proje kaydetme yolundan ayrıdır', () => {
  ok(mainJs.indexOf("ipcMain.handle('autosave:write'") >= 0, 'autosave:write yok');
  const m = mainJs.match(/ipcMain\.handle\('autosave:write'[\s\S]*?\n\}\);/);
  ok(m, 'autosave:write gövdesi okunamadı');
  ok(m[0].indexOf('recoveryFile()') >= 0, 'kurtarma dosyasına yazmıyor');
  ok(m[0].indexOf('existingPath') < 0, 'kullanıcının dosya yoluna yazıyor');
});
t('kurtarma konumu userData altındadır', () => {
  ok(/function recoveryDir\(\)[\s\S]*?getPath\('userData'\)/.test(mainJs),
    'kurtarma klasörü userData altında değil');
});
t('yazma önce geçici dosyaya yapılır (yarım kayıt olmasın)', () => {
  const m = mainJs.match(/ipcMain\.handle\('autosave:write'[\s\S]*?\n\}\);/);
  ok(m[0].indexOf('renameSync') >= 0, 'doğrudan üzerine yazıyor — kesintide kayıt bozulur');
});
t('preload üç kurtarma metodunu da açar', () => {
  ['autosaveWrite', 'autosaveRead', 'autosaveClear', 'openProjectPath']
    .forEach((k) => ok(preloadJs.indexOf(k) >= 0, k + ' preload\'da yok'));
});
t('main.js üç kurtarma kanalını da karşılar', () => {
  ["autosave:write", "autosave:read", "autosave:clear", "project:open-path"]
    .forEach((c) => ok(mainJs.indexOf("ipcMain.handle('" + c + "'") >= 0, c + ' işleyicisi yok'));
});
t('tarayıcı kipinde IndexedDB ve kota hatasında yedek kullanılır', () => {
  /* Proje JSON'u megabaytlara çıkar; localStorage kotası kullanıcı
   * kütüphanesiyle paylaşılır. Kurtarma kaydı oraya konursa kütüphane
   * yazılamaz hale gelir. */
  ok(appCode.indexOf('indexedDB.open') >= 0, 'IndexedDB kullanılmıyor');
  const m = appCode.match(/function recoveryWrite\([\s\S]*?\n  \}/);
  ok(m, 'recoveryWrite bulunamadı');
  ok(m[0].indexOf('idbRun') >= 0 && m[0].indexOf('if (ok) localStorage.removeItem') >= 0, 'kalıcı kayıt sonrası acil yedek temizlenmiyor');
});

console.log('\n=== Son açılan projeler ===');
t('en fazla 10 kayıt tutulur', () => {
  let list = [];
  for (let i = 1; i <= 25; i++) list = HAutosave.addRecent(list, 'C:\\p\\proje' + i + '.json');
  eq(list.length, HAutosave.RECENT_MAX);
  eq(HAutosave.RECENT_MAX, 10);
});
t('en son açılan başa gelir', () => {
  let list = HAutosave.addRecent([], 'C:\\p\\a.json');
  list = HAutosave.addRecent(list, 'C:\\p\\b.json');
  eq(list[0], 'C:\\p\\b.json');
  eq(list[1], 'C:\\p\\a.json');
});
t('11. kayıt en eskiyi düşürür', () => {
  let list = [];
  for (let i = 1; i <= 11; i++) list = HAutosave.addRecent(list, 'C:\\p\\p' + i + '.json');
  eq(list[0], 'C:\\p\\p11.json');
  ok(list.indexOf('C:\\p\\p1.json') < 0, 'en eski kayıt düşmemiş');
});
t('aynı yol iki kez eklenmez', () => {
  let list = HAutosave.addRecent([], 'C:\\p\\a.json');
  list = HAutosave.addRecent(list, 'C:\\p\\b.json');
  list = HAutosave.addRecent(list, 'C:\\p\\a.json');
  eq(list.length, 2, 'tekrar eklenmiş');
  eq(list[0], 'C:\\p\\a.json', 'tekrar eklenen başa gelmemiş');
});
t('Windows yolu büyük/küçük harf ve ayraç farkına takılmaz', () => {
  let list = HAutosave.addRecent([], 'C:\\Proje\\A.json');
  list = HAutosave.addRecent(list, 'c:/proje/a.json');
  eq(list.length, 1, 'aynı dosya listede iki kez');
});
t('addRecent özgün diziyi değiştirmez', () => {
  const orig = ['C:\\p\\a.json'];
  HAutosave.addRecent(orig, 'C:\\p\\b.json');
  eq(orig.length, 1, 'dizi yerinde değiştirilmiş');
});
t('boş / geçersiz yol eklenmez', () => {
  eq(HAutosave.addRecent([], '').length, 0);
  eq(HAutosave.addRecent([], '   ').length, 0);
  eq(HAutosave.addRecent([], null).length, 0);
  eq(HAutosave.addRecent([], 42).length, 0);
});
t('removeRecent yalnızca hedefi düşürür', () => {
  const list = ['C:\\p\\a.json', 'C:\\p\\b.json', 'C:\\p\\c.json'];
  const out = HAutosave.removeRecent(list, 'c:/p/b.json');
  eq(out.length, 2);
  ok(out.indexOf('C:\\p\\b.json') < 0, 'hedef silinmemiş');
  eq(out[0], 'C:\\p\\a.json');
});
t('bozuk depo içeriği menüyü kilitlemez', () => {
  /* localStorage elle düzenlenmiş / eski biçimden kalmış olabilir. Bozuk bir
   * tercih kaydı yüzünden Dosya menüsü açılmaz olamaz. */
  [null, undefined, '', 'çöp', '{"a":1}', '[1,2,3]', '[null,{},"C:\\\\p\\\\a.json"]']
    .forEach((raw) => {
      const out = HAutosave.normalizeRecent(raw);
      ok(Array.isArray(out), 'dizi dönmedi: ' + raw);
    });
  eq(HAutosave.normalizeRecent('[null,{},"C:\\\\p\\\\a.json"]').length, 1, 'çöp elemanlar temizlenmemiş');
});
t('nesne biçimli eski kayıtlar da okunur', () => {
  const out = HAutosave.normalizeRecent([{ path: 'C:\\p\\a.json' }, 'C:\\p\\b.json']);
  eq(out.length, 2);
  eq(out[0], 'C:\\p\\a.json');
});
t('normalizeRecent uzunluk sınırını da uygular', () => {
  const many = [];
  for (let i = 0; i < 40; i++) many.push('C:\\p\\p' + i + '.json');
  eq(HAutosave.normalizeRecent(many).length, HAutosave.RECENT_MAX);
});
t('fileLabel / fileDir yolu böler', () => {
  eq(HAutosave.fileLabel('C:\\proje\\alt\\a.hwproj.json'), 'a.hwproj.json');
  eq(HAutosave.fileDir('C:\\proje\\alt\\a.hwproj.json'), 'C:\\proje\\alt');
  eq(HAutosave.fileLabel('/home/u/a.json'), 'a.json');
  eq(HAutosave.fileLabel(''), '');
  eq(HAutosave.fileLabel(null), '');
  eq(HAutosave.fileDir('a.json'), '');
});

console.log('\n=== Son açılanlar: arayüz sözleşmesi ===');
t('silinmiş dosya listeden düşürülür, çökmez', () => {
  const m = appCode.match(/async function openRecent\([\s\S]*?\n  \}/);
  ok(m, 'openRecent bulunamadı');
  ok(m[0].indexOf('res.missing') >= 0, 'eksik dosya durumu ele alınmamış');
  ok(m[0].indexOf('dropRecent(filePath)') >= 0, 'eksik dosya listeden düşürülmüyor');
});
t('liste localStorage\'da tutulur', () => {
  ok(appCode.indexOf('HAutosave.RECENT_LS_KEY') >= 0, 'ortak anahtar kullanılmıyor');
  ok(/function writeRecent\([\s\S]*?localStorage\.setItem/.test(appCode), 'localStorage\'a yazılmıyor');
});
t('tarayıcı kipinde sahte liste gösterilmez', () => {
  const m = appCode.match(/function renderRecentMenu\(\)[\s\S]*?\n  \}/);
  ok(m, 'renderRecentMenu bulunamadı');
  ok(m[0].indexOf('!isElectron') >= 0, 'tarayıcı kipi ayrı ele alınmamış');
  ok(m[0].indexOf('readRecent()') > m[0].indexOf('!isElectron'), 'tarayıcı kipinde de liste okunuyor');
});
t('tarayıcı kipinde yol biriktirilmez', () => {
  const m = appCode.match(/function pushRecent\([\s\S]*?\n  \}/);
  ok(m[0].indexOf('!isElectron') >= 0, 'tarayıcı kipinde de yol kaydediliyor');
});
t('açma ve kaydetme listeyi besler', () => {
  ok(appCode.indexOf('pushRecent(res.filePath)') >= 0, 'açılan dosya listeye eklenmiyor');
  ok(appCode.indexOf('pushRecent(currentFilePath)') >= 0, 'kaydedilen dosya listeye eklenmiyor');
});
t('listeyi temizleme seçeneği bağlanmıştır', () => {
  ok(appCode.indexOf('btnClearRecent') >= 0, 'temizleme düğmesi bağlanmamış');
});

console.log('\n=== Arayüz kimlikleri gerçekten var ===');
/* app.js'in getElementById ile aradığı YENİ kimlikler. Biri index.html'de
 * yoksa özellik sessizce çalışmaz: gösterge hiç güncellenmez, menü hiç
 * dolmaz — hata da vermez. Bu tam olarak yakalanması gereken kırılma. */
['autosavePill', 'autosaveDot', 'autosaveText', 'recentList', 'btnClearRecent']
  .forEach((id) => {
    t('#' + id + ' index.html içinde var', () => {
      ok(html.indexOf('id="' + id + '"') >= 0, id + ' index.html\'de yok');
      ok(appCode.indexOf("'" + id + "'") >= 0, id + ' app.js\'te kullanılmıyor — ölü kimlik');
    });
  });
t('durum göstergesi alt bardadır', () => {
  const bar = html.match(/<footer id="statusbar">[\s\S]*?<\/footer>/);
  ok(bar, 'alt bar bulunamadı');
  ok(bar[0].indexOf('id="autosavePill"') >= 0, 'otomatik kayıt göstergesi alt barda değil');
});
t('Son Açılanlar bölümü Dosya menüsündedir', () => {
  const menu = html.match(/<div class="dropdown-menu" id="ddFileMenu"[\s\S]*?<\/div>\s*<\/div>/);
  ok(menu, 'Dosya menüsü bulunamadı');
  ok(menu[0].indexOf('id="recentList"') >= 0, 'liste Dosya menüsünde değil');
  ok(menu[0].indexOf('id="btnClearRecent"') >= 0, 'temizleme satırı Dosya menüsünde değil');
});
t('kurtarma kipi mevcut kip kalıbını kullanır', () => {
  const m = appCode.match(/function showRecoveryPrompt\([\s\S]*?\n  \}/);
  ok(m, 'showRecoveryPrompt bulunamadı');
  ["'modal-overlay'", "'modal-box'", "'modal-actions'"].forEach((c) => {
    ok(m[0].indexOf(c) >= 0, c + ' kullanılmıyor — kip uygulamanın görsel dilinden kopuk');
  });
});
t('kullanılan CSS sınıfları shell.css\'te tanımlı', () => {
  const css = fs.readFileSync(path.join(R, 'styles', 'shell.css'), 'utf8');
  ['.recent-item', '.recent-name', '.recent-dir', '.recent-note', '.recent-clear',
    '.autosave-dot', '.recovery-lead', '.recovery-facts'].forEach((sel) => {
    ok(css.indexOf(sel) >= 0, sel + ' tanımsız');
  });
});

console.log('\n=== Yükleme sırası ===');
t('core/autosave.js index.html\'de app.js\'ten önce yüklenir', () => {
  const iAuto = html.indexOf('core/autosave.js');
  const iApp = html.indexOf('"app.js"');
  ok(iAuto >= 0, 'autosave.js yüklenmiyor');
  ok(iApp >= 0, 'app.js yüklenmiyor');
  ok(iAuto < iApp, 'autosave.js app.js\'ten sonra geliyor');
});
t('autosave.js DOM\'a dokunmaz (saf mantık)', () => {
  const src = fs.readFileSync(path.join(R, 'core', 'autosave.js'), 'utf8');
  ['document.', 'localStorage.', 'indexedDB', 'setTimeout(', 'setInterval(']
    .forEach((bad) => ok(src.indexOf(bad) < 0, bad + ' core/autosave.js içinde — modül saf değil'));
});

console.log('\n=== Mevcut davranış korunmuş ===');
t('kapanıştaki kaydedilmemiş değişiklik uyarısı duruyor', () => {
  ok(mainJs.indexOf('Kaydedilmemiş Değişiklikler') >= 0, 'kapanış uyarısı kaldırılmış');
  ok(mainJs.indexOf('e.preventDefault()') >= 0, 'kapanış engellenmiyor');
});
t('PDF dışa aktarma kapısı bozulmamış', () => {
  ok(appCode.indexOf('HExportGate.check') >= 0, 'kapı çağrılmıyor');
  eq(appCode.split('HPdf.buildPdfHtml').length - 1, 1, 'buildPdfHtml birden fazla yerden çağrılıyor');
});
t('otomatik kayıt geçmişe girmez', () => {
  /* Kullanıcının Ctrl+Z'si otomatik kaydı geri almamalı, otomatik kayıt da
   * geri alma yığınına adım eklememeli. */
  const m = appCode.match(/async function runAutosave\(\)[\s\S]*?\n  \}/);
  ok(m, 'runAutosave bulunamadı');
  ok(m[0].indexOf('HHistory') < 0, 'otomatik kayıt geçmişe dokunuyor');
  ok(m[0].indexOf('onChange') < 0 && m[0].indexOf('onEdit') < 0, 'otomatik kayıt düzenleme akışını tetikliyor');
});
t('otomatik kayıt proje durumunu değiştirmez', () => {
  const m = appCode.match(/async function runAutosave\(\)[\s\S]*?\n  \}/);
  ok(m[0].indexOf('currentState =') < 0, 'runAutosave durumu değiştiriyor');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);
