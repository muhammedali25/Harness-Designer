/* Revizyon karşılaştırmasının arayüze BAĞLI olduğunun testi
 * (ui/diffui.js × core/diffproject.js)
 *
 * Bu paket neden var: core/diffproject.js tam yazılmış, 30 testle doğrulanmış
 * ve index.html'de yüklü hâlde durdu — ama hiçbir arayüz dosyası onu ÇAĞIRMADI.
 * Modül yetim kaldığı için kullanıcı iki revizyonun farkını hiç göremedi. Böyle
 * bir kopukluk ne çekirdek testinden ne de tarayıcı hatasından belli olur: her
 * şey "geçer", ekranda hiçbir şey yoktur. Aynı hata bu depoda daha önce
 * core/mass.js ve core/pinpropagate.js'te de yaşandı (bkz. massui-test.js,
 * pinprop-test.js) — bu, üçüncüsünün bekçisidir.
 *
 * Paketin ASIL işi farkın DOĞRULUĞUNU değil (o diffproject-test.js'in işi)
 * BAĞIN VARLIĞINI bekçilemektir:
 *
 *   1. ui/diffui.js gerçekten HDiffProject.diff()'i çağırıyor.
 *   2. Kullanılan her HDiffProject adı modülün dışa açtığı listede var —
 *      yazım hatası istisna fırlatmaz, sessizce boş panel üretir.
 *   3. İki farklı projede fark üretiliyor, aynı projede ÜRETİLMİYOR.
 *   4. "Ne'den ne'ye" ekranda gerçekten yazıyor — eski ve yeni değer yan yana.
 *      Revizyon farkının bütün değeri budur; "değişti" demek yetmez.
 *   5. Bozuk / yabancı / boş dosya kipi çökertmiyor, anlaşılır hata veriyor.
 *   6. Çok büyük fark kırpılıyor ve KIRPILDIĞI SÖYLENİYOR.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const UI_SRC = fs.readFileSync(path.join(R, 'ui', 'diffui.js'), 'utf8');
/* Yorum satırlarında geçen ad ÇAĞRI DEĞİLDİR; kaynak taramaları hep bu
   ayıklanmış metin üzerinde yapılır. */
const UI_CODE = UI_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ================= Sahte DOM =================
 * ui/diffui.js kendi kip kabuğunu JS ile kurar (index.html'e dokunmadan).
 * Kipi GERÇEKTEN çizdirmek, kaynak metnine bakmakla yakalanamayan çalışma anı
 * hatalarını ortaya çıkarır. Aşağısı yalnızca diffui.js'in kullandığı yüzey
 * kadardır — genel amaçlı bir DOM değildir. */

function makeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    attrs: {},
    style: {},
    type: '',
    accept: '',
    files: null,
    textContent: '',
    parentNode: null,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    addEventListener() { },
    removeEventListener() { },
    click() { },
    focus() { },
    all() {
      const out = [];
      this.children.forEach((c) => { out.push(c); c.all().forEach((x) => out.push(x)); });
      return out;
    },
    /* Desteklenen biçimler: 'tag', '.cls', 'tag.cls' */
    querySelectorAll(sel) {
      const m = /^([a-zA-Z0-9#]*)(?:\.([\w-]+))?$/.exec(String(sel).trim());
      if (!m) return [];
      const tag2 = m[1], cls = m[2];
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
  /* diffui.js kapları yalnız innerHTML = '' ile temizler; ayrıştırıcıya gerek yok. */
  Object.defineProperty(node, 'innerHTML', {
    get() { return ''; },
    set(v) { if (String(v) === '') this.children = []; }
  });
  return node;
}

function makeText(t) {
  const n = makeNode('#text');
  n.textContent = String(t == null ? '' : t);
  return n;
}

/* Alt ağacın tüm yazısı — "şu satır ekranda yazıyor mu" sorusunun cevabı. */
function deepText(node) {
  let s = node.textContent || '';
  node.children.forEach((c) => { s += ' ' + deepText(c); });
  return s;
}

const alerts = [];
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
    createTextNode: (t) => makeText(t),
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => { },
    body: makeNode('body')
  },
  alert: (m) => { alerts.push(String(m)); },
  addEventListener: () => { },
  setTimeout, clearTimeout,
  Promise,
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

/* index.html'deki sırayla — ui/diffui.js en sonda, çünkü tükettiği modüller
   (HDiffProject, HMigrate, HSchema) önce window'a yazılmalı. */
['core/version.js', 'core/project-file.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'data/cables.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js',
  'core/demo.js', 'core/diffproject.js', 'ui/diffui.js'].forEach(load);

const { HSchema, HDemo, HDiffProject, HDiffUi } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const clone = (s) => JSON.parse(JSON.stringify(s));
const base = HDemo.build();

/* Kipi belirli bir "açık proje" ile kurup açar; kabuğu döndürür. */
function openWith(state) {
  HDiffUi.init({ getState: () => state });
  ok(HDiffUi.open(), 'kip açılmadı');
  return sandbox.document.body.children[sandbox.document.body.children.length - 1];
}

/* Açık proje = mine, karşılaştırılan dosya = other (JSON metni olarak verilir,
   gerçek kod yolundan geçsin diye). */
function renderDiff(mine, other) {
  const shell = openWith(mine);
  ok(HDiffUi.applyProjectText(JSON.stringify(other), 'rev-a.hwproj.json'), 'karşılaştırma çizilmedi');
  return shell;
}

/* ==================================================================== */
console.log('\n=== 1. Yetim modül bekçisi: bağ gerçekten kurulu ===');

t('ui/diffui.js HDiffProject\'i ÇAĞIRIYOR', () => {
  ok(/HDiffProject\.diff\s*\(/.test(UI_CODE),
    'HDiffProject.diff çağrılmıyor — modül yine yetim');
  ok(UI_CODE.indexOf('window.HDiffProject') >= 0, 'modül varlığı denetlenmiyor');
});

t('modül yokken kip HİÇ AÇILMIYOR, sessizce boş pencere çıkmıyor', () => {
  const saved = sandbox.HDiffProject;
  const before = alerts.length;
  sandbox.HDiffProject = null;
  try {
    HDiffUi.init({ getState: () => base });
    eq(HDiffUi.open(), false, 'modülsüz kip açıldı');
    ok(alerts.length > before, 'kullanıcıya sebep söylenmedi');
    ok(/diffproject\.js/.test(alerts[alerts.length - 1]), 'uyarı sebebi yazmıyor: ' + alerts[alerts.length - 1]);
  } finally { sandbox.HDiffProject = saved; }
});

t('modül çökerse rapor hata döndürür, istisna fırlatmaz', () => {
  const saved = sandbox.HDiffProject;
  sandbox.HDiffProject = { diff: () => { throw new Error('bilerek'); } };
  try {
    const rep = HDiffUi.buildReport(base, base);
    eq(rep.ok, false, 'çökmüş modülle rapor üretildi');
    ok(/bilerek/.test(rep.error), 'hata sebebi taşınmamış: ' + rep.error);
  } finally { sandbox.HDiffProject = saved; }
});

t('ui/diffui.js karşılaştırma MANTIĞI barındırmıyor', () => {
  /* Alan listeleri / eşleştirme ölçütü çekirdekte kalmalı; burada
     kopyalanırsa biri değiştiğinde öteki bayat kalır. */
  ok(UI_CODE.indexOf('CONNECTOR_FIELDS') < 0 && UI_CODE.indexOf('WIRE_FIELDS') < 0,
    'alan listesi arayüze kopyalanmış');
  ok(UI_CODE.indexOf('matchLists') < 0, 'eşleştirme mantığı arayüze kopyalanmış');
});

t('index.html yükleme sırası (core/diffproject.js -> ui/diffui.js)', () => {
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  const iCore = html.indexOf('src="core/diffproject.js"');
  ok(iCore >= 0, 'core/diffproject.js yüklenmiyor');
  const iUi = html.indexOf('src="ui/diffui.js"');
  if (iUi < 0) {
    /* index.html bu görevde BAŞKA bir ajanda; script etiketi rapordaki
       entegrasyon listesiyle elle ekleniyor. Eklenene kadar sıra denetimi
       yapılamaz — ama sessiz kalmaz, her koşuda göze çarpar. */
    console.log('      ⚠ BEKLEMEDE: index.html\'e <script src="ui/diffui.js"> henüz eklenmemiş.');
    console.log('        Eklendiği anda bu test sıra denetimine döner (core/diffproject.js\'ten SONRA).');
    return;
  }
  ok(iCore < iUi, 'ui/diffui.js, core/diffproject.js\'ten ÖNCE geliyor — HDiffProject henüz yok');
});

/* ==================================================================== */
console.log('\n=== 2. Kullanılan HDiffProject adları gerçekten dışa açık ===');

t('diffui.js\'in kullandığı her HDiffProject adı modülde tanımlı', () => {
  /* Yazım hatası istisna fırlatmaz: undefined bir alan sessizce boş panel
     üretir. Bu yüzden adlar metinden çıkarılıp listeyle karşılaştırılır. */
  const used = new Set();
  let m;
  const re = /HDiffProject\.([A-Za-z_$][\w$]*)/g;
  while ((m = re.exec(UI_CODE))) used.add(m[1]);
  ok(used.size >= 2, 'HDiffProject neredeyse hiç kullanılmıyor: ' + [...used].join(', '));
  const exported = Object.keys(HDiffProject);
  [...used].forEach((name) => {
    ok(exported.indexOf(name) >= 0, 'HDiffProject.' + name + ' dışa açık değil (yazım hatası?)');
  });
  console.log('      kullanılan: ' + [...used].sort().join(', '));
});

t('tür sırası ve Türkçe adlar çekirdekten okunuyor (ikinci liste yok)', () => {
  ok(UI_CODE.indexOf('HDiffProject.KINDS') >= 0, 'KINDS kullanılmıyor — tür listesi kopyalanmış olabilir');
  ok(Array.isArray(HDiffProject.KINDS) && HDiffProject.KINDS.length > 0, 'KINDS boş');
  HDiffProject.KINDS.forEach((k) => ok(k.kind && k.tr, 'eksik tür tanımı: ' + JSON.stringify(k)));
});

t('antet etiketleri HDiffProject\'in karşılaştırdığı alanları kapsıyor', () => {
  /* metaDiff sabit bir alan listesi kullanıyor; etiket sözlüğü eksik kalırsa
     ekranda ham İngilizce anahtar adı görünür. */
  const b = clone(base);
  b.meta.projectName = 'X'; b.meta.partNumber = 'Y'; b.meta.ehsimPartNumber = 'Z';
  b.meta.drawingNumber = 'D'; b.meta.revision = 'B'; b.meta.description = 'A';
  b.meta.classification = 'GİZLİ'; b.meta.configuration = 'K'; b.meta.lengthTolerance = '±5';
  const d = HDiffProject.diff(base, b);
  ok(d.meta.length >= 8, 'antet farkı üretilmedi: ' + d.meta.length);
  d.meta.forEach((f) => {
    ok(HDiffUi.META_TR[f.field], 'antet alanı Türkçeleştirilmemiş: ' + f.field);
  });
});

/* ==================================================================== */
console.log('\n=== 3. Fark üretiliyor / üretilmiyor ===');

t('aynı projede fark ÜRETİLMİYOR', () => {
  const rep = HDiffUi.buildReport(base, clone(base));
  ok(rep.ok, rep.error);
  eq(rep.nothingAtAll, true, 'aynı projede fark bulunmuş');
  eq(rep.counts.added, 0); eq(rep.counts.removed, 0); eq(rep.counts.changed, 0);
  eq(rep.counts.meta, 0);
});

t('değiştirilmiş kopyada fark üretiliyor', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  b.connectors[0].partNumber = 'D38999/26WB35SN';
  const rep = HDiffUi.buildReport(base, b);
  ok(rep.ok, rep.error);
  eq(rep.nothingAtAll, false, 'fark görülmedi');
  ok(rep.counts.changed >= 2, 'değişen sayısı: ' + rep.counts.changed);
  ok(rep.sections.changed.length >= 1, 'değişen bölümü boş');
});

t('bölümler türe göre gruplanıyor, gruplar KINDS sırasında', () => {
  const b = clone(base);
  HSchema.addConnector(b, { refDes: 'J91', pinCount: 2 });
  HSchema.addTerminal(b, { refDes: 'E91', type: 'ring' });
  const rep = HDiffUi.buildReport(base, b);
  const kinds = rep.sections.added.map((g) => g.kind);
  ok(kinds.indexOf('connector') >= 0 && kinds.indexOf('terminal') >= 0, 'türler: ' + kinds.join(','));
  const order = HDiffProject.KINDS.map((k) => k.kind);
  const idx = kinds.map((k) => order.indexOf(k));
  for (let i = 1; i < idx.length; i++) ok(idx[i] > idx[i - 1], 'gruplar KINDS sırasında değil');
  rep.sections.added.forEach((g) => ok(g.kindTr && g.rows.length, 'grup eksik: ' + g.kind));
});

t('tasarım aynı ama antet farklıysa "hiç fark yok" DENMİYOR', () => {
  /* HDiffProject.identical yalnız tasarımı ölçer; kullanıcıya "fark yok" demek
     ekranda antet satırı dururken çelişki olurdu. */
  const b = clone(base);
  b.meta.revision = 'B';
  const rep = HDiffUi.buildReport(base, b);
  eq(rep.designIdentical, true, 'tasarım farkı uydurulmuş');
  eq(rep.nothingAtAll, false, 'antet farkı yokmuş gibi davranıldı');
  eq(rep.counts.meta, 1, 'antet farkı sayısı');
});

t('sectionOf her bölüm için tanımlı sonuç veriyor', () => {
  const rep = HDiffUi.buildReport(base, clone(base));
  HDiffUi.SECTIONS.forEach((s) => {
    ok(HDiffUi.sectionOf(rep, s.id) != null, s.id + ' bölümü yok');
  });
  eq(HDiffUi.sectionOf(rep, 'boyle-bir-bolum-yok'), null, 'olmayan bölüm null dönmeli');
  eq(HDiffUi.sectionOf(null, 'added'), null);
});

/* ==================================================================== */
console.log('\n=== 4. "Ne\'den ne\'ye" ekranda görünüyor ===');

t('kip kabuğu JS ile kuruluyor ve document.body\'ye ekleniyor', () => {
  ok(/document\.body\.appendChild/.test(UI_CODE), 'kabuk body\'ye eklenmiyor');
  ok(UI_CODE.indexOf('getElementById') < 0,
    'kabuk index.html\'den okunuyor — modül kendi kendine yetmiyor');
  const shell = openWith(base);
  eq(shell.className.indexOf('modal-overlay'), 0, 'kabuk sınıfı: ' + shell.className);
  ok(shell.querySelector('.modal-box-wide'), 'geniş kip kutusu yok');
  eq(HDiffUi.isOpen(), true, 'kip açık sayılmadı');
  HDiffUi.close();
  eq(HDiffUi.isOpen(), false, 'kip kapanmadı');
});

t('kabuk BİR KEZ kurulup saklanıyor (her açılışta çoğalmıyor)', () => {
  const n0 = sandbox.document.body.children.length;
  openWith(base); HDiffUi.close();
  openWith(base); HDiffUi.close();
  eq(sandbox.document.body.children.length, n0, 'her açılışta yeni kabuk eklenmiş');
});

t('değişen alanın ESKİ ve YENİ değeri yan yana yazılıyor', () => {
  const b = clone(base);
  const eski = String(base.wires[2].lengthMm);
  b.wires[2].lengthMm = 999;
  /* Açık proje = yeni durum, dosya = eski durum (varsayılan yön). */
  const shell = renderDiff(b, base);
  const olds = shell.querySelectorAll('.diff-old');
  const news = shell.querySelectorAll('.diff-new');
  ok(olds.length >= 1, 'eski değer sütunu hiç çizilmemiş');
  ok(news.length >= 1, 'yeni değer sütunu hiç çizilmemiş');
  const txt = deepText(shell);
  ok(txt.indexOf(eski) >= 0, 'eski değer (' + eski + ') ekranda yok');
  ok(txt.indexOf('999') >= 0, 'yeni değer (999) ekranda yok');
  ok(txt.indexOf('Boy (mm)') >= 0, 'değişen alanın adı yazılmamış');
});

t('yön (hangi taraf eski / yeni) METİN olarak yazılıyor', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  const txt = deepText(renderDiff(b, base));
  ok(/ESKİ:/.test(txt), 'eski taraf yazılmamış');
  ok(/YENİ:/.test(txt), 'yeni taraf yazılmamış');
  ok(txt.indexOf('rev-a.hwproj.json') >= 0, 'karşılaştırılan dosya adı yazılmamış');
});

t('sayı özeti ve kategori süzgeci çiziliyor', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  const shell = renderDiff(b, base);
  ok(shell.querySelectorAll('.drc-sum-card').length >= 5, 'özet kartları eksik');
  const btns = shell.querySelectorAll('.diff-filter').length
    ? shell.querySelector('.diff-filter').querySelectorAll('button') : [];
  eq(btns.length, HDiffUi.SECTIONS.length + 1, 'süzgeç düğmesi sayısı (Tümü + bölümler)');
  const btxt = btns.map((x) => x.textContent).join(' | ');
  ok(/Tümü/.test(btxt), 'Tümü düğmesi yok: ' + btxt);
  HDiffUi.SECTIONS.forEach((s) => ok(btxt.indexOf(s.tr) >= 0, s.tr + ' süzgeci yok'));
});

t('fiziksel (tezgâh) değişiklik belge değişikliğinden ayırt ediliyor', () => {
  const b = clone(base);
  b.connectors[0].partNumber = 'D38999/26WB35SN';   /* fiziksel */
  b.connectors[0].name = 'ADC Ünitesi (rev B)';     /* belge */
  const shell = renderDiff(b, base);
  ok(shell.querySelectorAll('.diff-phys').length >= 1, 'fiziksel alan rozeti yok');
  const rep = HDiffUi.buildReport(base, b);
  const conn = rep.sections.changed.filter((g) => g.kind === 'connector')[0];
  ok(conn, 'konektör grubu yok');
  const flags = conn.rows[0].changes.map((c) => c.phys);
  ok(flags.indexOf(true) >= 0 && flags.indexOf(false) >= 0,
    'iki tür alan da bekleniyordu: ' + JSON.stringify(conn.rows[0].changes));
});

t('pin (pin) farkı ait olduğu öğenin altında görünüyor', () => {
  const b = clone(base);
  b.connectors[0].pins[0].contactPN = 'M39029/58-360';
  b.connectors[1].pins.splice(0, 1);
  const shell = renderDiff(b, base);
  ok(shell.querySelectorAll('.diff-pin').length >= 1, 'pin satırı çizilmemiş');
  const txt = deepText(shell);
  ok(/Pin /.test(txt), 'pin numarası yazılmamış');
  ok(txt.indexOf('M39029/58-360') >= 0, 'yeni kontak parça no ekranda yok');
});

t('üretim etkisi bölümü çiziliyor (açılacak konektör / kıvrılacak kontak)', () => {
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  const txt = deepText(renderDiff(b, base));
  ok(/Üretim etkisi/.test(txt), 'üretim bölümü yok');
  ok(/Açılacak konektör/.test(txt), 'açılacak konektör satırı yok');
  ok(/kıvrılacak kontak/i.test(txt), 'yeniden kıvrılacak kontak satırı yok');
});

t('fark yoksa AÇIKÇA söyleniyor', () => {
  const txt = deepText(renderDiff(base, clone(base)));
  ok(/karşılaştırılan proje alanlarında fark bulunmadı/i.test(txt), 'fark yok mesajı verilmemiş: ' + txt.slice(0, 300));
});

t('revizyon geçmişinin karşılaştırmaya girmediği YAZILI', () => {
  /* Sessizce atlamak, kullanıcının "çizelgem aynı" sanmasına yol açar. */
  const b = clone(base);
  b.wires[2].lengthMm = 999;
  ok(/Revizyon geçmişi/.test(deepText(renderDiff(b, base))), 'kapsam notu yok');
});

/* ==================================================================== */
console.log('\n=== 5. Bozuk girdi çökertmiyor ===');

t('geçersiz metinler anlaşılır hata veriyor, istisna fırlatmıyor', () => {
  const kotu = [
    [undefined, 'tanımsız'], [null, 'null'], [42, 'sayı'], [{}, 'nesne'],
    ['', 'boş metin'], ['   ', 'boşluk'], ['{ bozuk json', 'yarım json'],
    ['[]', 'dizi'], ['null', 'json null'], ['"metin"', 'json metin'],
    ['{"a":1}', 'yabancı nesne'], ['{"schemaVersion":2}', 'listesiz v2']
  ];
  kotu.forEach(([girdi, ad]) => {
    const r = HDiffUi.parseProject(girdi);
    eq(r.ok, false, ad + ' kabul edildi');
    ok(r.error && r.error.length > 8, ad + ': anlaşılır hata yok');
  });
});

t('yabancı JSON sessizce "boş proje"ye dönüşmüyor', () => {
  /* HMigrate.migrate() tanımadığı nesneye createEmpty() döndürür; doğrudan
     verilseydi rastgele bir dosya "her şey silinmiş" farkı üretirdi. */
  const r = HDiffUi.parseProject(JSON.stringify({ hello: 'world', items: [1, 2, 3] }));
  eq(r.ok, false, 'yabancı dosya proje sayıldı');
  ok(/Harness Designer projesi/.test(r.error), 'hata metni: ' + r.error);
});

t('karşılaştırma normal açma gibi UTF-8 BOM kabul eder ve yalnız künyeyi reddeder', () => {
  eq(HDiffUi.parseProject('\uFEFF' + JSON.stringify(base)).ok, true);
  eq(HDiffUi.parseProject('{"schemaVersion":2,"meta":{}}').ok, false);
});

t('geçerli proje dosyası kabul ediliyor', () => {
  const r = HDiffUi.parseProject(JSON.stringify(base));
  eq(r.ok, true, r.error);
  ok(r.state && Array.isArray(r.state.connectors), 'durum üretilmedi');
  eq(r.migrated, false, 'güncel dosya taşınmış sayıldı');
});

t('eski şema (v1) dosyası kabul edilip taşınıyor', () => {
  const v1 = {
    connectors: [{ refDes: 'J1', name: 'Test', pins: [{ num: '1', signal: 'A' }] }],
    looseEnds: [], wires: []
  };
  const r = HDiffUi.parseProject(JSON.stringify(v1));
  eq(r.ok, true, r.error);
  eq(r.migrated, true, 'taşıma işaretlenmedi');
  eq(r.state.schemaVersion, HSchema.SCHEMA_VERSION, 'şema sürümü yükseltilmemiş');
});

t('bozuk dosya seçilince kip çökmüyor, hata ekranı çiziyor', () => {
  const shell = openWith(base);
  eq(HDiffUi.applyProjectText('{ bu json degil', 'bozuk.json'), false, 'bozuk dosya kabul edildi');
  const txt = deepText(shell);
  ok(/Karşılaştırma yapılamadı/.test(txt), 'hata başlığı yok');
  ok(shell.querySelectorAll('.warn-banner').length >= 1, 'hata bandı yok');
  ok(HDiffUi.isOpen(), 'hata kipi kapatmış');
});

t('boş proje ile dolu proje karşılaştırması çökmüyor', () => {
  const shell = renderDiff(base, HSchema.createEmpty());
  ok(deepText(shell).length > 200, 'ekran boş çizildi');
  const rep = HDiffUi.buildReport(HSchema.createEmpty(), base);
  ok(rep.ok && rep.counts.added > 0, 'boş → dolu farkı üretilmedi');
});

t('eksik / bozuk alanlı projede rapor üretiliyor', () => {
  const s = clone(base);
  s.connectors.push(null);
  s.wires.push({ id: 'w-bozuk', endA: null, endB: null });
  s.terminals = null;
  const rep = HDiffUi.buildReport(base, s);
  ok(rep.ok, 'bozuk alanlı projede rapor üretilmedi: ' + rep.error);
});

/* ==================================================================== */
console.log('\n=== 6. Büyük fark arayüzü kilitlemiyor ===');

t('uzun liste MAX_ROWS satırda kesiliyor ve kesildiği SÖYLENİYOR', () => {
  const cok = HSchema.createEmpty();
  const n = HDiffUi.MAX_ROWS + 40;
  for (let i = 0; i < n; i++) HSchema.addConnector(cok, { refDes: 'J' + (1000 + i), pinCount: 2 });
  const rep = HDiffUi.buildReport(HSchema.createEmpty(), cok);
  const grp = rep.sections.added.filter((g) => g.kind === 'connector')[0];
  eq(grp.rows.length, n, 'rapor katmanı kırpılmamalı (kırpma yalnız çizimde)');

  const shell = renderDiff(cok, HSchema.createEmpty());
  const more = shell.querySelectorAll('.diff-more');
  ok(more.length >= 1, 'kırpma uyarısı yok — eksik liste tam liste diye gösterilmiş');
  ok(/\+40 satır daha/.test(deepText(shell)), 'kaç satırın gizlendiği yazılmamış');
  /* HİÇBİR grup sınırın üstünde satır çizmemeli. Toplamı saymak yanıltır:
     aynı konektör hem "Eklenen" listesinde hem "Açılacak konektör" listesinde
     görünür ve ikisi ayrı ayrı kırpılır. */
  const gruplar = shell.querySelectorAll('.drc-group');
  ok(gruplar.length >= 2, 'grup çizilmemiş');
  gruplar.forEach((g) => {
    const refs = g.querySelectorAll('.drc-ref').filter((x) => /^J1\d{3}$/.test(x.textContent));
    ok(refs.length <= HDiffUi.MAX_ROWS, 'kırpma uygulanmamış: ' + refs.length + ' satır çizildi');
  });
  const dolu = gruplar.filter((g) => g.querySelectorAll('.drc-ref').length >= HDiffUi.MAX_ROWS);
  ok(dolu.length >= 1, 'sınıra dayanan grup yok — sınama anlamsız');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);
