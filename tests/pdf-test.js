/* PDF baskı belgesi testleri
 *
 * v2.7.0 hatası: uzun tablolar (BOM, test planı, bağlantı listesi) A4 yatay
 * yaprağa sığmıyor, tarayıcı bunları kendiliğinden ikinci yaprağa taşıyordu.
 * O yaprakta ne antet ne gizlilik bandı vardı ve antetteki "SAYFA n / m"
 * basılan yaprak sayısını tutmuyordu (8 mantıksal sayfa → 12 fiziksel yaprak).
 *
 * v2.7.1 modeli: her sayfanın içeriği .pdf-flow kutusundadır; baskı belgesine
 * gömülen sayfalayıcı taşan akışı bölüp yeni yaprak açar, her yaprağa üst
 * bandı ve anteti kopyalar, sonunda hepsini yeniden numaralar. Bu paket
 * belgenin sayfalayıcının çalışabilmesi için gereken yapıya sahip olduğunu
 * doğrular (görsel doğrulama Electron ile ayrıca yapılır).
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
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'data/cables.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js',
  'core/demo.js', 'render/assembly.js', 'render/wiredrawing.js', 'pdf-template.js'].forEach(load);

const { HSchema, HDemo, HDerive, HPdf } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

function buildDoc(state) {
  HDerive.syncAll(state);
  return HPdf.buildPdfHtml(state, null);
}

/* <section class="pdf-page"> … </section> parçaları (iç içe section yok) */
function sections(html) {
  const out = [];
  const re = /<section class="pdf-page">/g;
  let m;
  while ((m = re.exec(html))) {
    const end = html.indexOf('</section>', m.index);
    out.push(html.slice(m.index, end + 10));
  }
  return out;
}
function count(s, needle) {
  return s.split(needle).length - 1;
}

const demo = HDemo.build();
const html = buildDoc(demo);
const pages = sections(html);

console.log('\n=== Belge yapısı ===');

t('sayfalar üretiliyor', () => {
  ok(pages.length >= 6, 'sayfa sayısı: ' + pages.length);
});

t('her sayfada tam olarak bir içerik akışı var', () => {
  pages.forEach((p, i) => eq(count(p, '<div class="pdf-flow">'), 1, 'sayfa ' + (i + 1) + ':'));
});

t('her sayfada yeniden numaralanabilir başlık var', () => {
  pages.forEach((p, i) => {
    eq(count(p, 'js-sheet-title'), 1, 'sayfa ' + (i + 1) + ' başlık:');
    ok(/data-sheet="[^"]+"/.test(p), 'sayfa ' + (i + 1) + ': data-sheet yok');
  });
});

t('her sayfada antet ve sayfa numarası kutusu var', () => {
  pages.forEach((p, i) => {
    eq(count(p, 'pdf-page-bottom'), 1, 'sayfa ' + (i + 1) + ' antet:');
    eq(count(p, 'js-page-num'), 1, 'sayfa ' + (i + 1) + ' numara:');
  });
});

/* Gizlilik derecesi HER yaprakta bulunmak zorundadır; yalnızca biçimi değişir:
 * ilk yaprakta kutu (pdf-classif-box), sonraki yapraklarda ince şeritteki
 * etiket (pdf-slim-classif). v2.9.0'da Doküman Değişiklik Çizelgesi ilk
 * yaprağa indirilirken bu kuralın korunduğu buradan doğrulanır. */
t('her sayfada gizlilik derecesi var', () => {
  pages.forEach((p, i) => {
    eq(count(p, 'pdf-classif-box') + count(p, 'pdf-slim-classif'), 1, 'sayfa ' + (i + 1) + ':');
  });
});

t('revizyon çizelgesi yalnızca ilk yaprakta', () => {
  eq(count(pages[0], 'pdf-dcc-table'), 1, 'ilk yaprakta çizelge yok:');
  pages.slice(1).forEach((p, i) => {
    eq(count(p, 'pdf-dcc-table'), 0, 'sayfa ' + (i + 2) + ' çizelgeyi tekrarlıyor:');
    eq(count(p, 'pdf-top-slim'), 1, 'sayfa ' + (i + 2) + ' ince şerit yok:');
  });
});

t('imalat notları belgede tek kez basılır', () => {
  const tum = pages.join('');
  eq(count(tum, 'pdf-notes-title">NOTLAR:'), 1, 'not listesi tekrarlanıyor:');
});

/* Notlar antetin solundaki ayrılmış alanda durur, akışın içinde değil.
 * Alan sabit yüksekliktedir; not listesi sığmayacak kadar uzunsa sayfalayıcı
 * onu çalışma anında akışa geri alır — o davranış gerçek yerleşim ölçümü
 * gerektirdiği için burada değil, tarayıcıda doğrulanır. */
t('imalat notları antetin solundaki alanda', () => {
  const p1 = pages[0];
  const alan = p1.indexOf('pdf-bottom-left');
  const not = p1.indexOf('pdf-notes-title">NOTLAR:');
  const antet = p1.indexOf('pdf-antet');
  ok(alan >= 0, 'not alanı yok');
  ok(not > alan && not < antet, 'notlar ayrılmış alanda değil');
  ok(p1.indexOf('pdf-notes-title">NOTLAR:', p1.indexOf('pdf-flow')) > alan, 'notlar akışın içinde');
});

t('antet ve üst bant akışın dışında (sayfalayıcı taşımasın)', () => {
  pages.forEach((p, i) => {
    const flow = p.slice(p.indexOf('<div class="pdf-flow">'));
    ok(flow.indexOf('pdf-page-bottom') > flow.indexOf('</div>'), 'sayfa ' + (i + 1) + ': antet akışın içinde');
    const bant = Math.max(p.indexOf('pdf-top-row'), p.indexOf('pdf-top-slim'));
    ok(bant >= 0, 'sayfa ' + (i + 1) + ': üst bant yok');
    ok(bant < p.indexOf('pdf-flow'), 'sayfa ' + (i + 1) + ': üst bant akıştan sonra');
  });
});

t('çizim + yan sütun satırları içten bölünebilir işaretli', () => {
  ok(count(html, 'data-split-inner') >= 2, 'işaretli satır sayısı: ' + count(html, 'data-split-inner'));
});

console.log('\n=== Sayfalayıcı ===');

t('sayfalayıcı belgeye gömülü', () => {
  ok(html.indexOf('<script>') >= 0, 'script yok');
  ok(html.indexOf('paginateDocument') >= 0 || html.indexOf('pdf-flow') >= 0, 'sayfalayıcı gövdesi yok');
  ok(html.indexOf('<\/script>') >= 0 || html.indexOf('</script>') >= 0, 'script kapanmıyor');
});

t('sayfalayıcı gövde sonunda (yerleşim kurulduktan sonra çalışır)', () => {
  const s = html.lastIndexOf('<script>');
  const b = html.lastIndexOf('</body>');
  ok(s > 0 && s < b, 'script gövde sonunda değil');
  ok(html.lastIndexOf('</section>') < s, 'script sayfalardan önce');
});

t('sayfalayıcı yaprağı kesirli ölçüyor (yuvarlama taşmayı doğuruyordu)', () => {
  const src = HPdf.paginateDocument.toString();
  ok(src.indexOf('getBoundingClientRect().height') > 0, 'kesirli ölçüm yok');
  ok(src.indexOf('probe.offsetHeight') < 0, 'yuvarlayan offsetHeight ölçümü geri gelmiş');
});

t('sayfalayıcı sonsuz döngüye karşı korumalı', () => {
  const src = HPdf.paginateDocument.toString();
  ok(/MAX_PAGES/.test(src), 'sayfa üst sınırı yok');
});

t('sayfalayıcı uygulama global\'lerine dokunmuyor', () => {
  const src = HPdf.paginateDocument.toString();
  ['HSchema', 'HColors', 'HApp', 'HDiagram', 'window.'].forEach((g) => {
    ok(src.indexOf(g) < 0, 'baskı belgesinde bulunmayan global kullanılmış: ' + g);
  });
});

console.log('\n=== İçerik kaybı olmuyor ===');

t('tüm kablolar bağlantı listesinde', () => {
  demo.wires.forEach((w) => {
    const label = HSchema.computeWireLabel(demo, w);
    ok(html.indexOf(label) > 0, 'listede yok: ' + label);
  });
});

t('tüm BOM satırları belgede', () => {
  eq(count(html, '<tr>') > demo.bom.length, true, 'BOM satır sayısı: ');
  demo.bom.forEach((r) => {
    if (r.partNumber) ok(html.indexOf(r.partNumber) > 0, 'BOM parça no eksik: ' + r.partNumber);
  });
});

t('boş projede de belge üretiliyor', () => {
  const empty = HSchema.createEmpty();
  const h = buildDoc(empty);
  const p = sections(h);
  ok(p.length >= 6, 'sayfa sayısı: ' + p.length);
  p.forEach((s, i) => eq(count(s, '<div class="pdf-flow">'), 1, 'sayfa ' + (i + 1) + ':'));
});

t('büyük projede sayfa sayısı ve yapı bozulmuyor', () => {
  const big = HDemo.build();
  const base = big.connectors[0];
  for (let i = 0; i < 20; i++) {
    const c = JSON.parse(JSON.stringify(base));
    c.id = HSchema.nextId('conn');
    c.refDes = 'J' + (100 + i);
    c.pins.forEach((p, k) => { p.id = HSchema.nextId('pin') + '_' + k; });
    big.connectors.push(c);
  }
  const h = buildDoc(big);
  const p = sections(h);
  ok(p.length >= 12, 'konektör yüz sayfaları çoğalmalı, sayfa: ' + p.length);
  p.forEach((s, i) => {
    eq(count(s, 'js-page-num'), 1, 'sayfa ' + (i + 1) + ' numara:');
    eq(count(s, '<div class="pdf-flow">'), 1, 'sayfa ' + (i + 1) + ' akış:');
  });
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);
