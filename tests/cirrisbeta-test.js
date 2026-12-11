/* Cirris BETA işaretlemesi ve indirme sırası testleri
 *
 * Bu paketin konusu HESAP DEĞİL, UYARIDIR. Cirris sayfasının ürettiği çıktı
 * bir test programıdır: hatalı bir test programı, hatalı kablajı "GEÇTİ" diye
 * onaylar ve demet doğrulanmış sayılarak sahaya çıkar. Uyarının sessizce
 * kaybolması, bu projede kırılabilecek en pahalı şeylerden biridir — ve
 * hiçbir hesap testi onu yakalamaz, çünkü sayılar uyarı olmadan da doğrudur.
 *
 * Bekçilenen beş şey:
 *
 *   1. UYARI ÜÇ YOLDA DA VAR. Sayfa afişi, indirme onayı ve CSV başlığı —
 *      üçü de aynı tek kaynaktan (HCirrisUi.BETA) beslenmeli. Yollardan biri
 *      kendi metnini yazmaya başlarsa metinler ayrışır ve dosyadaki uyarı
 *      ekrandakinden zayıf kalabilir.
 *   2. UYARI DOSYAYLA BİRLİKTE SEYAHAT EDİYOR. Asıl mesele budur: dosya
 *      USB'ye kopyalanıp tezgâha götürüldüğünde ekrandaki afiş onunla gelmez.
 *      Hem CSV'nin İÇİ hem DOSYA ADI sınanır.
 *   3. ONAY ALINMADAN DOSYA ÜRETİLMİYOR — ve onay mekanizması yoksa dosya
 *      yine üretilmiyor (fail closed).
 *   4. HESAPLAR DEĞİŞMEDİ. İşaretleme turunun tek yasak sonucu, sayıların
 *      kaymasıdır. Burada hem HCirris.analyze çıktısı hem CSV'nin uyarıdan
 *      SONRAKİ kısmı, işaretleme öncesiyle bire bir aynı olmalı diye sınanır.
 *   5. KAPI, BETA ONAYINDAN ÖNCE GELİR. Denetim kapısının KENDİ mantığı
 *      tests/exportgate-test.js'te sınanır; burada sınanan yalnızca ARAYÜZ
 *      SIRASIDIR — bozuk bir tasarım için beta onayı sormanın anlamı yoktur.
 *      Sıra ters çevrilirse hiçbir kapı testi bunu görmez.
 *
 * Kalıp `tests/exportgate-test.js` ile aynıdır (node vm sandbox + renderer
 * dosyalarının window.H* üzerinden yüklenmesi). Sahte DOM `tests/cirris-test.js`
 * içindeki kalıbın aynısıdır; oradan kopyalanmıştır çünkü test dosyaları
 * birbirini içe aktarmaz (her paket tek başına çalışabilmelidir).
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
  parseInt, parseFloat, isNaN, isFinite, Infinity
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'data/cables.js', 'core/migrate.js', 'data/teststd.js', 'core/derive.js',
  'core/demo.js', 'core/drc.js', 'core/exportgate.js', 'core/cirris.js',
  'ui/cirris.js'].forEach(load);

const { HSchema, HCirris, HDemo, HCirrisUi } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ================= Sahte DOM ================= */

function makeNode(tag) {
  const node = {
    tagName: tag, children: [], attrs: {}, style: {}, classes: {},
    className: '', textContent: '', value: '', placeholder: '', title: '', type: '',
    handlers: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    addEventListener(type, fn) { (this.handlers[type] = this.handlers[type] || []).push(fn); },
    removeEventListener() { },
    remove() {
      if (!this.parentNode) return;
      const i = this.parentNode.children.indexOf(this);
      if (i >= 0) this.parentNode.children.splice(i, 1);
      this.parentNode = null;
    },
    click() { this.dispatch('click'); },
    dispatch(type) { (this.handlers[type] || []).forEach((fn) => fn({})); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    focus() { },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; }
  };
  let html = '';
  Object.defineProperty(node, 'innerHTML', {
    get() { return html; },
    set(v) { html = String(v); if (html === '') node.children.length = 0; }
  });
  node.classList = {
    add(c) { node.classes[c] = true; },
    remove(c) { delete node.classes[c]; },
    contains(c) { return !!node.classes[c]; }
  };
  return node;
}

sandbox.document = {
  createElement: (tag) => makeNode(tag),
  createElementNS: (ns, tag) => makeNode(tag),
  getElementById: () => null,
  querySelectorAll: () => [],
  querySelector: () => null,
  addEventListener: () => { },
  body: makeNode('body')
};

/* İndirme yolunu izlemek için: gerçek bir dosya inmez, üretilen <a> düğümünün
 * download / href alanları yakalanır. Blob ve URL da sahtedir — asıl sorulan
 * "dosya üretildi mi", "hangi adla" ve "içeriği ne". */
let downloads = [];
sandbox.Blob = function (parts) { this.parts = parts; this.text = parts.join(''); };
sandbox.URL = { createObjectURL: (b) => { downloads.push({ blob: b }); return 'blob:sahte'; } };

function allText(node) {
  if (!node) return '';
  return String(node.textContent || '') + node.children.map(allText).join(' ');
}
function findAll(node, pred, out) {
  out = out || [];
  if (!node) return out;
  if (pred(node)) out.push(node);
  node.children.forEach((c) => findAll(c, pred, out));
  return out;
}
function renderPage(state) {
  const box = makeNode('div');
  HCirrisUi.init({ container: box, getState: () => state, onEdit: () => { } });
  HCirrisUi.render();
  return box;
}
function csvOf(s) {
  HCirrisUi.init({ container: null, getState: () => s });
  return HCirrisUi.toCsv(s);
}

/* CSV düğmesine basıp ne olduğunu döndürür.
 *
 * `answer`  : BETA onay kutusuna verilecek cevap. null ise confirm HİÇ TANIMLI
 *             DEĞİLDİR (fail closed denemesi).
 * `opts.proceed` : kapı kipi açıldığında "Devam Et" düğmesine basılsın mı
 *             (varsayılan: evet). Kip engelliyse zaten böyle bir düğme olmaz.
 *
 * Döner: { asked, anchors, downloads, gate } — `gate` kip açıldıysa o düğüm.
 */
function clickCsv(state, answer, opts) {
  opts = opts || {};
  downloads = [];
  sandbox.document.body.children.length = 0;
  const asked = [];
  const saved = sandbox.confirm;
  if (answer === null) delete sandbox.confirm;
  else sandbox.confirm = (msg) => { asked.push(msg); return answer; };

  const anchors = [];
  const realCreate = sandbox.document.createElement;
  sandbox.document.createElement = (tag) => {
    const n = makeNode(tag);
    if (tag === 'a') { n.click = () => { anchors.push(n); }; }
    return n;
  };
  try {
    const box = renderPage(state);
    const btn = findAll(box, (n) => n.tagName === 'button' &&
      String(n.textContent).indexOf('CSV') >= 0)[0];
    ok(btn, 'CSV düğmesi bulunmalı');
    btn.dispatch('click');

    /* Kapı kipi açıldıysa kullanıcı gibi davran. */
    const gate = sandbox.document.body.children.filter((n) =>
      String(n.className).indexOf('modal-overlay') >= 0)[0] || null;
    const proceedBtn = gate ? findAll(gate, (n) => n.tagName === 'button' &&
      String(n.textContent) === 'Devam Et')[0] : null;
    if (gate && proceedBtn && opts.proceed !== false) proceedBtn.dispatch('click');

    return { asked, anchors, downloads: downloads.slice(), gate, proceedBtn };
  } finally {
    sandbox.document.createElement = realCreate;
    if (saved === undefined) delete sandbox.confirm; else sandbox.confirm = saved;
  }
}

/* Kapıdan ENGELSİZ geçen proje: demo + izlenebilirlik alanları dolu.
 * Her testte taze üretilir ki testler birbirini kirletmesin. */
function gatePassing() {
  const s = HDemo.build();
  s.meta.drawingNumber = 'HW-1042-01WW';
  s.meta.revision = '-';
  return s;
}

const BETA = HCirrisUi.BETA;

/* ================= 1) Tek kaynak ================= */

console.log('\n=== 1. Uyarı metni tek kaynaktan gelir ===');

t('HCirrisUi.BETA dört parçayı da taşır', () => {
  ok(BETA, 'BETA dışarı verilmemiş');
  ['title', 'why', 'risk', 'rule'].forEach((k) => {
    ok(typeof BETA[k] === 'string' && BETA[k].length > 15, k + ' parçası yok ya da çok kısa');
  });
});

t('Metin BETA olduğunu ve doğrulanmadığını açıkça söyler', () => {
  const all = BETA.title + ' ' + BETA.why + ' ' + BETA.risk + ' ' + BETA.rule;
  ok(all.indexOf('BETA') >= 0, '"BETA" sözcüğü geçmiyor');
  ok(/DOĞRULANMAMIŞ/.test(all), 'çıktının doğrulanmadığı yazmıyor');
  ok(/ÜRETİM TESTİNDE KULLANMAYIN/.test(all), 'üretimde kullanılmama talimatı yok');
});

t('Metinde çift tırnak yok — üç yolda da AYNI görünsün', () => {
  /* CSV alanları çift tırnakla sarılır, içerideki tırnak ikizlenir ("" olur).
   * Metinde tırnak olsaydı dosyadaki uyarı ekrandakinden farklı görünür ve
   * "üç yol aynı metni taşıyor mu" sorusu sınanamaz hale gelirdi. */
  ['title', 'why', 'risk', 'rule'].forEach((k) => {
    ok(BETA[k].indexOf('"') < 0, k + ' parçasında çift tırnak var');
  });
});

t('Uyarı KISA tutulmuş — okunmayacak kadar uzun değil', () => {
  /* Uzun uyarı okunmaz; okunmayan uyarı yoktur. Üst sınır keyfi değil:
   * afiş tek paragraf olarak ~4 satıra sığmalı. */
  const all = BETA.title + BETA.why + BETA.risk + BETA.rule;
  ok(all.length < 460, 'uyarı metni ' + all.length + ' karakter — kısaltılmalı');
});

/* ================= 2) Sayfa afişi ================= */

console.log('\n=== 2. Sayfa afişi ===');

t('Afiş sayfanın İLK düğümüdür (başlığın bile üstünde)', () => {
  const box = renderPage(HDemo.build());
  const first = box.children[0];
  ok(first, 'sayfa boş');
  ok(String(first.className).indexOf('cirris-beta-banner') >= 0,
    'ilk düğüm afiş değil: ' + first.className);
});

t('Afiş warn-banner sınıfını kullanır (kendi kutusu icat edilmemiş)', () => {
  const first = renderPage(HDemo.build()).children[0];
  ok(String(first.className).indexOf('warn-banner') >= 0, 'warn-banner yok');
});

t('Afiş metni BETA sabitinin dört parçasını da taşır', () => {
  const txt = allText(renderPage(HDemo.build()));
  ['title', 'why', 'risk', 'rule'].forEach((k) => {
    ok(txt.indexOf(BETA[k]) >= 0, k + ' parçası afişte yok');
  });
});

t('Afiş BOŞ projede de görünür (duruma bağlı değildir)', () => {
  const txt = allText(renderPage(HSchema.createEmpty()));
  ok(txt.indexOf(BETA.title) >= 0, 'boş projede afiş kayboluyor');
});

t('Afiş her yeniden çizimde yeniden kurulur, ikizlenmez', () => {
  const s = HDemo.build();
  const box = makeNode('div');
  HCirrisUi.init({ container: box, getState: () => s, onEdit: () => { } });
  HCirrisUi.render();
  HCirrisUi.render();
  const banners = findAll(box, (n) => String(n.className).indexOf('cirris-beta-banner') >= 0);
  eq(banners.length, 1, 'afiş birikiyor ya da kayboluyor');
});

t('Afiş, kontak payı uyarısıyla AYNI renkte değil', () => {
  /* İkisi de warn-banner'dır. Kontak payı uyarısı alan doldurulunca kaybolur,
   * BETA uyarısı özelliğin durumudur. Aynı görünürlerse kullanıcı ikincisini
   * de "düzeltilebilir bir eksiklik" sanır. Ayrım CSS sınıfıyla yapılır. */
  const box = renderPage(HDemo.build());
  const warns = findAll(box, (n) => String(n.className).indexOf('warn-banner') >= 0);
  ok(warns.length >= 2, 'karşılaştırma için iki afiş gerekli (kontak payı uyarısı da çıkmalı)');
  const beta = warns.filter((n) => String(n.className).indexOf('cirris-beta-banner') >= 0);
  eq(beta.length, 1, 'BETA afişi ayırt edici sınıf taşımıyor');
});

t('Sekme rozeti stili (.beta-badge) app.css içinde hazır', () => {
  /* index.html başka bir ajanın dosyası; sekme satırını o ekleyecek. Stil
   * burada hazır durmalı, yoksa rozet eklendiği gün biçimsiz görünür. */
  const css = fs.readFileSync(path.join(R, 'styles', 'app.css'), 'utf8');
  ok(css.indexOf('.beta-badge') >= 0, 'rozet stili yok');
});

t('cirris-beta-banner stili app.css içinde gerçekten tanımlı', () => {
  /* Sınıf adı yazılıp stil yazılmazsa afiş sıradan bir warn-banner gibi görünür
   * ve ayrımın kendisi sessizce kaybolur. */
  const css = fs.readFileSync(path.join(R, 'styles', 'app.css'), 'utf8');
  ok(css.indexOf('.cirris-beta-banner') >= 0, 'stil tanımı yok');
  const block = css.slice(css.indexOf('.cirris-beta-banner'));
  ok(block.slice(0, block.indexOf('}')).indexOf('--danger') >= 0,
    'afiş danger rengine çekilmemiş');
});

/* ================= 3) CSV'nin İÇİ ================= */

console.log('\n=== 3. Uyarı dosyanın İÇİNDE ===');

t('CSV, BETA sabitinin dört parçasını da taşır', () => {
  const csv = csvOf(HDemo.build());
  ['title', 'why', 'risk', 'rule'].forEach((k) => {
    ok(csv.indexOf(BETA[k]) >= 0, k + ' parçası CSV\'de yok');
  });
});

t('Uyarı dosyanın MUTLAK BAŞINDA — parametrelerin bile üstünde', () => {
  const csv = csvOf(HDemo.build());
  const lines = csv.split('\r\n');
  /* İlk satırdaki BOM ayıklanır. */
  const head = lines.slice(0, 8).join('\n').replace(/^﻿/, '');
  ok(head.indexOf(BETA.title) >= 0, 'uyarı ilk satırlarda değil');
  ok(csv.indexOf(BETA.title) < csv.indexOf('Cirris süreklilik testi — önerilen üst limitler'),
    'uyarı parametre başlığının altında kalmış');
  ok(csv.indexOf(BETA.title) < csv.indexOf('1) AĞ TABLOSU'), 'uyarı tablonun altında kalmış');
});

t('Uyarı satırları biçimin YORUM kalıbına uyar (tek sütun, # ile başlar)', () => {
  /* Bu CSV bir cihaz girdi dosyası değil, Türkçe Excel için insan raporudur ve
   * '#' ile başlayan yorum satırları biçimin var olan parçasıdır (parametre
   * başlığı zaten öyle yazılır). Uyarı satırları da AYNI kalıpta olmalı;
   * kalıp dışına çıkılırsa Excel sütunları kayar.
   *
   * Her satırın TEK BİR alan olduğu, satırın tırnaklanmış biçimle bire bir
   * eşitlenerek sınanır. Ayraç (';') tırnak İÇİNDE serbesttir — mevcut
   * '# Bu dosya cihaz programı DEĞİLDİR; ...' satırı da öyle yazılmıştır —
   * ama alan tırnak dışına taşarsa sütunlar kayar; eşitlik bunu yakalar. */
  const csv = csvOf(HDemo.build()).replace(/^﻿/, '');
  const lines = csv.split('\r\n');
  ['title', 'why', 'risk', 'rule'].forEach((k) => {
    const want = '"' + ('# ' + BETA[k]).replace(/"/g, '""') + '"';
    ok(lines.indexOf(want) >= 0, k + ' satırı tek sütunluk yorum kalıbında değil');
  });
});

t('BOM ve CRLF korunuyor — Excel biçimi bozulmadı', () => {
  const csv = csvOf(HDemo.build());
  eq(csv.charCodeAt(0), 0xFEFF, 'BOM kaybolmuş');
  ok(csv.indexOf('\r\n') > 0, 'CRLF kaybolmuş');
  ok(!/[^\r]\n/.test(csv.replace(/\r\n/g, '')), 'yalın LF satır sonu sızmış');
});

t('CSV boş projede de uyarı taşır ve çökmez', () => {
  const csv = csvOf(HSchema.createEmpty());
  ok(csv.indexOf(BETA.title) >= 0, 'boş projede uyarı yok');
  ok(csv.indexOf(BETA.rule) >= 0);
});

t('Cihaz programı olmadığı notu KORUNUYOR (BETA onun yerine geçmez)', () => {
  /* İki ayrı şey söylerler: biri "bu dosya cihaza yüklenmez", diğeri "bu
   * çıktı doğrulanmadı". Biri diğerinin yerine geçemez. */
  const csv = csvOf(HDemo.build());
  ok(csv.indexOf('cihaz programı DEĞİLDİR') >= 0, 'v2.11.x notu silinmiş');
});

/* ================= 4) Dosya adı ================= */

console.log('\n=== 4. Uyarı dosya ADINDA ===');

t('Dosya adı BETA ve DOGRULANMAMIS taşır', () => {
  const s = HDemo.build();
  s.meta.drawingNumber = 'HW-1042-01WW';
  const name = HCirrisUi.csvFileName(s);
  ok(name.indexOf('BETA') >= 0, 'ad BETA taşımıyor: ' + name);
  ok(name.indexOf('DOGRULANMAMIS') >= 0, 'ad uyarı taşımıyor: ' + name);
});

t('Dosya adı Türkçe karakter ve boşluk içermez (FAT32 / USB yolu)', () => {
  const s = HDemo.build();
  s.meta.drawingNumber = 'HW 1042/01 ÇİZİM';
  const name = HCirrisUi.csvFileName(s);
  ok(/^[A-Za-z0-9_\-.]+$/.test(name), 'ada güvensiz karakter sızmış: ' + name);
});

t('Resim numarası adın BAŞINDA kalır (sıralama bozulmasın)', () => {
  const s = HDemo.build();
  s.meta.drawingNumber = 'HW-1042-01WW';
  eq(HCirrisUi.csvFileName(s).indexOf('HW-1042-01WW'), 0, 'resim numarası başta değil');
});

t('Uzantı hâlâ .csv (Excel ilişkilendirmesi bozulmadı)', () => {
  const name = HCirrisUi.csvFileName(HDemo.build());
  eq(name.slice(-4), '.csv');
});

t('Resim numarası yokken bile ad uyarı taşır', () => {
  const name = HCirrisUi.csvFileName(HSchema.createEmpty());
  ok(name.indexOf('BETA_DOGRULANMAMIS.csv') >= 0, name);
});

t('csvFileName bozuk durumda çökmez', () => {
  ok(HCirrisUi.csvFileName(null).indexOf('BETA') >= 0);
  ok(HCirrisUi.csvFileName({}).indexOf('BETA') >= 0);
});

/* ================= 5) İndirme onayı ================= */

console.log('\n=== 5. İndirmeden önce onay ===');

t('Düğmeye basınca ONAY SORULUR', () => {
  const r = clickCsv(gatePassing(), true);
  eq(r.asked.length, 1, 'onay sorulmamış');
});

t('Onay metni ne kabul edildiğini söyler — boş bir "emin misiniz" değil', () => {
  const msg = clickCsv(gatePassing(), true).asked[0];
  ['title', 'why', 'risk', 'rule'].forEach((k) => {
    ok(msg.indexOf(BETA[k]) >= 0, k + ' parçası onay metninde yok');
  });
  ok(msg.length > 200, 'onay metni fazla kısa — ne onaylandığı belirsiz');
});

t('ONAYLANIRSA dosya üretilir ve doğru adla iner', () => {
  const r = clickCsv(gatePassing(), true);
  eq(r.anchors.length, 1, 'dosya üretilmemiş');
  ok(r.anchors[0].download.indexOf('BETA_DOGRULANMAMIS.csv') >= 0, r.anchors[0].download);
  eq(r.downloads.length, 1, 'blob kurulmamış');
  ok(r.downloads[0].blob.text.indexOf(BETA.title) >= 0, 'inen dosyada uyarı yok');
});

t('VAZGEÇİLİRSE dosya HİÇ üretilmez', () => {
  const r = clickCsv(gatePassing(), false);
  eq(r.asked.length, 1, 'onay sorulmalıydı');
  eq(r.anchors.length, 0, 'vazgeçilmesine rağmen dosya indi');
  eq(r.downloads.length, 0, 'vazgeçilmesine rağmen blob kuruldu');
});

t('confirm YOKSA dosya üretilmez (fail closed)', () => {
  /* core/exportgate.js ile aynı ilke: onay alınamayan bir ortamda dosyayı yine
   * de vermek, kapıyı hiç koymamakla aynı şeydir. */
  const r = clickCsv(gatePassing(), null);
  eq(r.anchors.length, 0, 'onaysız ortamda dosya indi');
  eq(r.downloads.length, 0);
});

t('Düğmenin kendisi de BETA diyor', () => {
  const box = renderPage(HDemo.build());
  const btn = findAll(box, (n) => n.tagName === 'button' &&
    String(n.textContent).indexOf('CSV') >= 0)[0];
  ok(String(btn.textContent).indexOf('BETA') >= 0, 'düğme etiketi: ' + btn.textContent);
  ok(String(btn.title).indexOf('BETA') >= 0, 'düğme ipucu BETA demiyor');
});

/* ================= 6) HESAPLAR DEĞİŞMEDİ ================= */

console.log('\n=== 6. Hesaplar değişmedi (regresyon) ===');

/* Bu bölümün ölçütü: işaretleme turu SAYILARA dokunmamalıdır. Değerler
 * tests/cirris-test.js'te elle doğrulanmış olanlarla aynı kaynaktan gelir;
 * burada tekrar hesaplanmaz, yalnızca uyarı eklemesinin onları KAYDIRMADIĞI
 * sınanır. */

t('analyze() aynı özeti üretir', () => {
  const res = HCirris.analyze(HDemo.build(), HCirris.DEFAULTS);
  ok(res.nets.length > 0, 'ağ üretilmiyor');
  eq(res.summary.netCount, res.nets.length);
  /* Kontak payı boşken üst limit ÜRETİLMEZ — bu kural yerinde mi? */
  eq(res.summary.withLimit, 0, 'kontak payı boşken limit hesaplanmış');
});

t('Direnç hesabı elle doğrulanan değeri veriyor (AWG 22, 1 m)', () => {
  /* 52.96 Ω/km × 1000 mm / 1e6 = 0.05296 Ω — tabloya karşı sabitlenmiş. */
  const r = HCirris.wireOhm(22, 1000);
  ok(Math.abs(r - 0.05296) < 1e-6, 'beklenen≈0.05296 gelen=' + r);
});

t('Varsayılan parametreler kaymadı', () => {
  const d = HCirris.normalizeParams({});
  eq(d.strandFactor, 1.08);
  eq(d.tolerancePct, 10);
  eq(d.contactMilliOhm, null);
  eq(d.tempC, null);
  eq(d.adapterPoints, null);
});

t('Nokta haritası aynı numaraları üretiyor (deterministik)', () => {
  const r = HCirris.adapterMap(HDemo.build(), {});
  const row = (label) => r.rows.filter((x) => x.label === label)[0];
  eq(row('J1-A').adapterId, 'ADP-1');
  eq(row('J1-A').point, 1);
  eq(row('J2-A').adapterId, 'ADP-2');
  eq(row('J2-A').point, 1);
});

t('CSV\'nin uyarıdan SONRAKİ kısmı bire bir aynı kaldı', () => {
  /* Asıl regresyon bekçisi budur: uyarı bloğu kesilip atıldığında geriye
   * kalan dosya, işaretleme öncesiyle aynı olmalı. Bloğun sınırı ilk boş
   * satırdır (uyarı bir '' satırıyla biter). */
  const csv = csvOf(HDemo.build()).replace(/^﻿/, '');
  const lines = csv.split('\r\n');
  const firstBlank = lines.indexOf('');
  ok(firstBlank > 0 && firstBlank < 10, 'uyarı bloğu beklenen yerde bitmiyor');
  const rest = lines.slice(firstBlank + 1);
  eq(rest[0], '"# Cirris süreklilik testi — önerilen üst limitler"',
    'uyarıdan sonraki ilk satır eski başlık değil');
  /* Uyarı bloğunda BAŞKA hiçbir şey yok: kesilen kısım yalnız yorum satırı. */
  lines.slice(0, firstBlank).forEach((l) => {
    ok(l.indexOf('"# ') === 0, 'uyarı bloğuna veri satırı karışmış: ' + l.slice(0, 40));
  });
});

t('cirris-test.js\'in bekçilediği CSV çıpaları yerinde', () => {
  /* Mevcut 138 testin CSV'ye dair beklentileri: biri düşerse o paket kırılır. */
  const csv = csvOf(HDemo.build());
  ['1) AĞ TABLOSU', '2) ADAPTÖR / TEST NOKTASI HARİTASI',
    '3) GÖMÜLÜ BİLEŞEN TEST PARAMETRELERİ', '4) BULGULAR',
    'Tasarım Tahmini (Ω)', 'Ölçüm Paylarıyla Tahmin (Ω)', 'Ağ Toplam İletken Direnci (Ω)', 'Kontak Sayısı',
    'Erişim Noktaları (adaptör:nokta)', 'Ölçüm Yolu (adaptör:nokta)',
    'ADP-1:1 · yerel öneri ↔ ADP-2:1 · yerel öneri', '# Adaptör nokta sayısı',
    'Test bilgisi veya erişim eksik'].forEach((anchor) => {
    ok(csv.indexOf(anchor) >= 0, 'çıpa kaybolmuş: ' + anchor);
  });
});

t('Sayfanın mevcut bölümleri duruyor', () => {
  const txt = allText(renderPage(HDemo.build()));
  ['Adaptör / Test Noktası Haritası', 'Gömülü Bileşen Test Parametreleri',
    'Hesap Parametreleri', 'Test Edilebilirlik Denetimi',
    'Cirris tezgâhında hazırlanır', 'Fikstürü eşleştir'].forEach((s) => {
    ok(txt.indexOf(s) >= 0, s + ' kaybolmuş');
  });
});

t('Sayfa hâlâ tam üç tablo üretiyor', () => {
  /* Afiş bir <div>'dir; tablo sayısını değiştirmemeli. cirris-test.js bu
   * sayıyı 3 diye bekçiliyor. */
  const box = renderPage(HDemo.build());
  eq(findAll(box, (n) => n.tagName === 'table').length, 3);
});

t('toCsv proje durumunu DEĞİŞTİRMEZ', () => {
  const s = HDemo.build();
  const before = JSON.stringify(s);
  csvOf(s);
  eq(JSON.stringify(s), before, 'CSV üretimi projeyi değiştirdi');
});

/* ================= 7) Uyarı sessizce kaybolamaz ================= */

console.log('\n=== 7. Uyarı sessizce kaybolamaz ===');

t('Üç yolun metni de AYNI kaynaktan geliyor', () => {
  /* Yollardan biri kendi metnini yazmaya başlarsa metinler ayrışır ve bir gün
   * dosyadaki uyarı ekrandakinden zayıf kalır. Sabiti bozup üç yolun da
   * bozulduğunu görerek sınanır. */
  const saved = BETA.risk;
  BETA.risk = 'ÖZEL-İZ-' + Date.now();
  try {
    const csv = csvOf(HDemo.build());
    const txt = allText(renderPage(HDemo.build()));
    const msg = clickCsv(gatePassing(), true).asked[0];
    ok(csv.indexOf(BETA.risk) >= 0, 'CSV kendi metnini yazıyor');
    ok(txt.indexOf(BETA.risk) >= 0, 'afiş kendi metnini yazıyor');
    ok(msg.indexOf(BETA.risk) >= 0, 'onay kutusu kendi metnini yazıyor');
  } finally { BETA.risk = saved; }
});

t('core/cirris.js başlığı da BETA diyor', () => {
  /* Sayıları üreten modül. Uyarı yalnız arayüzde dursaydı, HCirris.analyze()
   * başka bir yerden çağrıldığında sessizce düşerdi. */
  const src = fs.readFileSync(path.join(R, 'core', 'cirris.js'), 'utf8');
  ok(src.indexOf('BETA') >= 0, 'çekirdek modülde BETA notu yok');
  ok(src.indexOf('ÜRETİM TESTİNDE KULLANILMAMALIDIR') >= 0, 'kullanım yasağı yazılmamış');
});

t('ui/cirris.js\'te uyarıyı atlayan ikinci bir indirme yolu yok', () => {
  /* Onay kapısı ancak TEK indirme yolu varsa işe yarar. İkinci bir
   * a.download / createObjectURL çağrısı eklenirse kapı atlanabilir hale
   * gelir; bu sessiz bir kırılmadır (exportgate-test.js'teki buildPdfHtml
   * sayımıyla aynı kalıp). Yorumlar sayıma girmesin diye önce ayıklanır. */
  const src = fs.readFileSync(path.join(R, 'ui', 'cirris.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  eq(src.split('createObjectURL').length - 1, 1, 'birden fazla indirme yolu var');
  eq(src.split('a.download').length - 1, 1, 'birden fazla dosya adı ataması var');
  eq(src.split('confirmBeta').length - 1, 2, 'onay kapısı tanım + tek çağrı olmalı');
});

/* ================= 8) Kapı, BETA onayından ÖNCE gelir =================
 *
 * Kapı mantığının kendisi tests/exportgate-test.js'te sınanır. Burada sınanan
 * şey ARAYÜZ SIRASIDIR: bozuk bir tasarım için "beta olduğunu kabul ediyorum"
 * diye sormanın anlamı yoktur — kullanıcı onaylasa bile ortada indirilmeye
 * değer bir dosya yoktur. Sıra ters çevrilirse hiçbir kapı testi bunu görmez.
 */

console.log('\n=== 8. Kapı, BETA onayından ÖNCE gelir ===');

/* Kapının ENGELLEDİĞİ proje: tek erişim noktalı ağ (Cirris'te ölçülemez). */
function blockedState() {
  const s = gatePassing();
  const j = HSchema.addConnector(s, { refDes: 'J9', name: 'Tek Uç', gender: 'pin', x: 0, y: 0, pinCount: 1 });
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP9' });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j.id, pinId: HSchema.signalPins(j)[0].id },
    endB: { kind: 'node', refId: sp.id },
    lengthMm: 200, awg: '22'
  });
  return s;
}

t('ENGEL varken BETA onayı HİÇ sorulmaz', () => {
  const r = clickCsv(blockedState(), true);
  eq(r.asked.length, 0, 'bozuk tasarım için beta onayı sorulmuş');
  eq(r.anchors.length, 0, 'engelli projede dosya inmiş');
});

t('ENGEL varken kip açılır ve "Devam Et" düğmesi YOKTUR', () => {
  const r = clickCsv(blockedState(), true);
  ok(r.gate, 'kapı kipi açılmamış');
  ok(!r.proceedBtn, 'engelliyken devam düğmesi var — kapı atlanabilir');
  const txt = allText(r.gate);
  ok(txt.indexOf('üretilemez') >= 0, 'kip başlığı engellediğini söylemiyor');
});

t('Kip çalışma taslağının neden durduğunu gösterir', () => {
  const txt = allText(clickCsv(blockedState(), true).gate);
  ok(txt.indexOf('Çalışma taslağını indirebilmek için') >= 0, 'taslak açıklaması kayıp');
  ok(txt.indexOf('Ölçülemez') >= 0, 'test edilebilirlik gerekçesi yok');
});

t('CSV kimliği, revizyonu ve fiziksel doğrulama durumunu taşır', () => {
  const s = gatePassing();
  s.meta.drawingNumber = 'TEST-001';
  s.meta.revision = 'F';
  const csv = csvOf(s);
  ok(csv.includes('"# Doküman No";"TEST-001"'));
  ok(csv.includes('"# Revizyon No";"F"'));
  ok(csv.includes('"# Cihaz / yazılım / fikstür doğrulaması";"Yapılmadı"'));
  ok(HCirrisUi.csvFileName(s).includes('TEST-001_Rev-F'));
  s.meta.revision = 'G';
  ok(HCirrisUi.csvFileName(s).includes('TEST-001_Rev-G'));
});

t('CSV kullanıcı metnindeki elektronik tablo ifadesini metne dönüştürür', () => {
  const s = HDemo.build();
  s.connectors[0].name = ' =1+1';
  const csv = csvOf(s);
  ok(csv.includes('"\' =1+1"'));
  ok(!csv.includes('" =1+1"'));
});

t('Ölçülemezlik engelleri kipte AYRI ve ÖNCE gösterilir', () => {
  const gate = clickCsv(blockedState(), true).gate;
  const titles = findAll(gate, (n) => String(n.className).indexOf('modal-section-title') >= 0)
    .map((n) => String(n.textContent));
  ok(titles.length > 0, 'bölüm başlığı yok');
  ok(titles[0].indexOf('Ölçülemez') >= 0, 'ilk bölüm test edilebilirlik değil: ' + titles.join(' | '));
});

t('Engelli kip DRC sekmesine gitme yolu sunar', () => {
  const gate = clickCsv(blockedState(), true).gate;
  const go = findAll(gate, (n) => n.tagName === 'button' &&
    String(n.textContent) === 'Denetime git');
  ok(go.length > 0, 'düzeltme yolu gösterilmiyor');
});

t('UYARI varken kip açılır, devam edilince BETA onayı sorulur', () => {
  const r = clickCsv(gatePassing(), true);
  ok(r.gate, 'uyarılı projede kip açılmamış');
  ok(r.proceedBtn, 'devam düğmesi yok');
  eq(r.asked.length, 1, 'devam edilince beta onayı sorulmamış');
  eq(r.anchors.length, 1, 'dosya inmemiş');
});

t('Kipte VAZGEÇİLİRSE beta onayı sorulmaz, dosya inmez', () => {
  const r = clickCsv(gatePassing(), true, { proceed: false });
  ok(r.gate, 'kip açılmamış');
  eq(r.asked.length, 0, 'kipten çıkılmasına rağmen onay sorulmuş');
  eq(r.anchors.length, 0, 'kipten çıkılmasına rağmen dosya inmiş');
});

t('Kapı geçilip BETA onayı reddedilirse yine de inmez', () => {
  /* İki kapı da AYRI AYRI durdurabilmeli; biri geçildi diye diğeri düşmemeli. */
  const r = clickCsv(gatePassing(), false);
  eq(r.asked.length, 1, 'onay sorulmalıydı');
  eq(r.anchors.length, 0, 'beta onayı reddedilmesine rağmen dosya indi');
});

t('Kapı modülü YOKSA dosya üretilmez (fail closed)', () => {
  const saved = sandbox.HExportGate;
  sandbox.HExportGate = null;
  try {
    const r = clickCsv(gatePassing(), true);
    eq(r.anchors.length, 0, 'kapısız ortamda dosya indi');
    eq(r.asked.length, 0, 'kapısız ortamda beta onayı sorulmuş');
  } finally { sandbox.HExportGate = saved; }
});

t('checkCirris eksikse de dosya üretilmez', () => {
  /* Modül var ama kapı işlevi yoksa — kısmi yükleme durumu. */
  const saved = sandbox.HExportGate;
  sandbox.HExportGate = { check: saved.check };
  try { eq(clickCsv(gatePassing(), true).anchors.length, 0, 'kapısız geçti'); }
  finally { sandbox.HExportGate = saved; }
});

t('Kapı, sıcaklık bilgisini arayüzden GERÇEKTEN geçiriyor', () => {
  /* Varsayılan parametrelerde tempC boştur → düzeltme uygulanmaz → kip bu
   * uyarıyı göstermeli. Bağlantı kopsa kapı yine çalışır ama uyarı sessizce
   * kaybolur; bu testin yakaladığı şey odur. */
  const txt = allText(clickCsv(gatePassing(), true).gate);
  ok(txt.indexOf('Sıcaklık düzeltmesi uygulanmadı') >= 0,
    'sıcaklık uyarısı kipte yok — opts bağlantısı kopmuş');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);
